'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { WebSocket, WebSocketServer } = require('ws');
const { createAuthService } = require('./auth');

const QUESTIONS = Object.freeze([
  { id: 'shape-1', prompt: 'Który kształt ma cztery równe boki?', choices: ['Kwadrat', 'Trójkąt', 'Pięciokąt', 'Koło'], correctChoice: 0, explanation: 'Kwadrat ma cztery boki tej samej długości.' },
  { id: 'space-1', prompt: 'Która planeta znajduje się najbliżej Słońca?', choices: ['Wenus', 'Merkury', 'Mars', 'Ziemia'], correctChoice: 1, explanation: 'Merkury jest pierwszą planetą od Słońca.' },
  { id: 'math-1', prompt: 'Ile wynosi 7 × 6?', choices: ['36', '40', '42', '48'], correctChoice: 2, explanation: '7 pomnożone przez 6 daje 42.' },
  { id: 'nature-1', prompt: 'Co roślina pobiera z powietrza podczas fotosyntezy?', choices: ['Tlen', 'Dwutlenek węgla', 'Hel', 'Azot w stanie wolnym'], correctChoice: 1, explanation: 'Do fotosyntezy rośliny wykorzystują między innymi dwutlenek węgla.' },
  { id: 'time-1', prompt: 'Ile minut ma półtorej godziny?', choices: ['60', '75', '90', '120'], correctChoice: 2, explanation: 'Półtorej godziny to 90 minut.' }
]);

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS = 6;
const MAX_ROOMS = 200;
const MAX_MESSAGE_BYTES = 8192;

function digest(value) {
  return crypto.createHash('sha256').update(value).digest();
}

function safeEqual(a, b) {
  const left = Buffer.isBuffer(a) ? a : Buffer.from(a);
  const right = Buffer.isBuffer(b) ? b : Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
}

function makeCode(rooms) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (const byte of bytes) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
    if (!rooms.has(code)) return code;
  }
  throw new Error('Nie można wygenerować wolnego kodu pokoju.');
}

function json(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(JSON.stringify(body));
}

function createGameServer(options = {}) {
  const rooms = new Map();
  const storePath = options.storePath === null ? null : (options.storePath || process.env.GAME_DATA_FILE || path.join(process.cwd(), '.data', 'kroniki-polki.json'));
  const authService = createAuthService({
    storePath: options.authStorePath !== undefined
      ? options.authStorePath
      : (options.storePath === null ? null : undefined)
  });
  let storeError = null;
  const allowedOrigins = new Set(
    (options.allowedOrigins ?? (process.env.ALLOWED_ORIGINS || '').split(','))
      .map(value => String(value).trim())
      .filter(Boolean)
  );
  const roomTtlMs = options.roomTtlMs ?? 2 * 60 * 60 * 1000;
  const roundDurationMs = options.roundDurationMs ?? 30_000;
  const intermissionMs = options.intermissionMs ?? 4_000;
  const maxConnectionsPerMinute = options.maxConnectionsPerMinute ?? 30;
  const connectionAttempts = new Map();

  function persistRooms() {
    if (!storePath) return true;
    try {
      const snapshot = {
        version: 1,
        savedAt: Date.now(),
        rooms: [...rooms.values()].map(room => ({
          code: room.code,
          hostId: room.hostId,
          createdAt: room.createdAt,
          lastActivity: room.lastActivity,
          players: [...room.players.values()].map(player => ({
            id: player.id,
            name: player.name,
            accountId: player.accountId || null,
            tokenHash: player.tokenHash.toString('hex'),
            score: player.score,
            world: player.world ? { x: player.world.x, z: player.world.z, yaw: player.world.yaw } : null
          }))
        }))
      };
      fs.mkdirSync(path.dirname(storePath), { recursive: true });
      const temporaryPath = storePath + '.' + process.pid + '.tmp';
      fs.writeFileSync(temporaryPath, JSON.stringify(snapshot), { mode: 0o600 });
      fs.renameSync(temporaryPath, storePath);
      try { fs.chmodSync(storePath, 0o600); } catch {}
      storeError = null;
      return true;
    } catch (error) {
      storeError = error.message;
      process.stderr.write('Persistent store write failed: ' + error.message + '\\n');
      return false;
    }
  }

  function restoreRooms() {
    if (!storePath || !fs.existsSync(storePath)) return;
    const stat = fs.statSync(storePath);
    if (!stat.isFile() || stat.size > 10 * 1024 * 1024) throw new Error('Plik magazynu gry ma nieprawidłowy rozmiar.');
    let parsed;
    try { parsed = JSON.parse(fs.readFileSync(storePath, 'utf8')); }
    catch { throw new Error('Nie można odczytać magazynu gry; plik nie został nadpisany.'); }
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.rooms) || parsed.rooms.length > MAX_ROOMS) {
      throw new Error('Nieobsługiwana lub nieprawidłowa struktura magazynu gry.');
    }
    const now = Date.now();
    for (const saved of parsed.rooms) {
      if (!saved || typeof saved.code !== 'string' || !/^[A-HJ-NP-Z2-9]{6}$/.test(saved.code) ||
          !Array.isArray(saved.players) || saved.players.length < 1 || saved.players.length > MAX_PLAYERS) continue;
      const players = new Map();
      for (const item of saved.players) {
        if (!item || typeof item.id !== 'string' || item.id.length > 80 ||
            typeof item.name !== 'string' || typeof item.tokenHash !== 'string' ||
            !/^[a-f0-9]{64}$/i.test(item.tokenHash) || !Number.isFinite(item.score)) continue;
        let world = null;
        if (item.world && Number.isFinite(item.world.x) && Number.isFinite(item.world.z) &&
            Number.isFinite(item.world.yaw) && Math.abs(item.world.x) <= 20 &&
            Math.abs(item.world.z) <= 20 && Math.abs(item.world.yaw) <= Math.PI * 4) {
          world = { x: item.world.x, z: item.world.z, yaw: item.world.yaw, updatedAt: now };
        }
        players.set(item.id, {
          id: item.id, name: cleanName(item.name) || 'Gracz',
          accountId: typeof item.accountId === 'string' ? item.accountId : null,
          tokenHash: Buffer.from(item.tokenHash, 'hex'),
          ready: false, score: Math.max(0, Math.min(1_000_000, Math.floor(item.score))),
          ws: null, world
        });
      }
      if (!players.size || !players.has(saved.hostId)) continue;
      const lastActivity = Number.isFinite(saved.lastActivity) ? saved.lastActivity : now;
      if (now - lastActivity > roomTtlMs) continue;
      rooms.set(saved.code, {
        code: saved.code, hostId: saved.hostId, players, status: 'lobby',
        roundIndex: 0, currentRound: null, timer: null,
        createdAt: Number.isFinite(saved.createdAt) ? saved.createdAt : now,
        lastActivity, finishedAt: null, lastPersistAt: now
      });
    }
  }

  restoreRooms();

  async function readJsonBody(req) {
    const contentType = String(req.headers['content-type'] || '');
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      const error = new Error('Wymagany jest Content-Type: application/json.');
      error.status = 415;
      error.code = 'unsupported_media_type';
      throw error;
    }
    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
      total += chunk.length;
      if (total > 4096) {
        const error = new Error('Żądanie przekracza limit 4 KB.');
        error.status = 413;
        error.code = 'payload_too_large';
        throw error;
      }
      chunks.push(chunk);
    }
    try {
      const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid');
      return parsed;
    } catch {
      const error = new Error('Treść żądania musi być poprawnym obiektem JSON.');
      error.status = 400;
      error.code = 'invalid_json';
      throw error;
    }
  }

  function bearerToken(req) {
    const value = String(req.headers.authorization || '');
    const match = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(value);
    return match ? match[1] : '';
  }

  async function handleHttp(req, res) {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    const origin = req.headers.origin;
    if (origin && !originAllowed(origin)) return json(res, 403, { error: 'origin_forbidden' });
    if (origin) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
      res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
      res.setHeader('access-control-allow-headers', 'Authorization, Content-Type');
      res.setHeader('access-control-max-age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'cache-control': 'no-store' });
      res.end();
      return;
    }
    if (req.method === 'GET' && pathname === '/health') {
      return json(res, 200, {
        ok: true,
        service: 'kroniki-polki-online',
        rooms: rooms.size,
        activeRooms: [...rooms.values()].filter(room => room.status === 'playing').length,
        persistence: storePath ? (storeError ? 'degraded' : 'enabled') : 'disabled',
        identity: authService.storageStatus,
        accounts: authService.accountCount
      });
    }
    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const user = authService.authenticate(bearerToken(req));
      if (!user) return json(res, 401, { error: 'unauthorized', message: 'Sesja konta jest nieaktywna.' });
      return json(res, 200, { user });
    }
    if (req.method === 'POST' && (pathname === '/api/auth/register' || pathname === '/api/auth/login')) {
      const body = await readJsonBody(req);
      const ip = req.socket.remoteAddress || 'unknown';
      const result = pathname.endsWith('/register')
        ? await authService.register(body, ip)
        : await authService.login(body, ip);
      return json(res, pathname.endsWith('/register') ? 201 : 200, result);
    }
    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      const token = bearerToken(req);
      if (!token || !authService.authenticate(token)) {
        return json(res, 401, { error: 'unauthorized', message: 'Sesja konta jest nieaktywna.' });
      }
      authService.logout(token);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && pathname === '/') {
      return json(res, 200, {
        service: 'kroniki-polki-online',
        health: '/health',
        websocket: '/ws',
        identity: ['/api/auth/register', '/api/auth/login', '/api/auth/me', '/api/auth/logout']
      });
    }
    return json(res, 404, { error: 'not_found' });
  }

  const server = http.createServer((req, res) => {
    handleHttp(req, res).catch(error => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      const status = Number.isInteger(error.status) ? error.status : 500;
      if (status >= 500) process.stderr.write('HTTP handler failed: ' + error.message + '\\n');
      json(res, status, {
        error: error.code || 'internal_error',
        message: status >= 500 ? 'Wystąpił błąd serwera.' : error.message
      });
    });
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_MESSAGE_BYTES,
    perMessageDeflate: false
  });

  function originAllowed(origin) {
    if (!origin) return true;
    if (allowedOrigins.size > 0) return allowedOrigins.has(origin);
    return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin);
  }

  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    if (!originAllowed(req.headers.origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const ip = req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const previous = connectionAttempts.get(ip);
    if (previous && now - previous.start < 60_000 && previous.count >= maxConnectionsPerMinute) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    if (!previous || now - previous.start >= 60_000) {
      connectionAttempts.set(ip, { start: now, count: 1 });
    } else {
      previous.count += 1;
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  });

  function send(ws, payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function fail(ws, code, message) {
    send(ws, { type: 'server.error', code, message });
  }

  function playerFor(ws) {
    const auth = ws.auth;
    if (!auth) return null;
    const room = rooms.get(auth.roomCode);
    const player = room && room.players.get(auth.playerId);
    if (!player || player.ws !== ws) return null;
    return { room, player };
  }

  function leaderboard(room) {
    return [...room.players.values()]
      .map(player => ({ id: player.id, name: player.name, score: player.score }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pl'));
  }

  function sendRoomState(room) {
    const players = [...room.players.values()].map(player => ({
      id: player.id,
      name: player.name,
      ready: player.ready,
      connected: Boolean(player.ws && player.ws.readyState === WebSocket.OPEN),
      score: player.score,
      registered: Boolean(player.accountId)
    }));
    const canStart = room.status === 'lobby' &&
      players.length >= 2 &&
      players.length <= MAX_PLAYERS &&
      players.every(player => player.ready && player.connected);
    for (const player of room.players.values()) {
      send(player.ws, {
        type: 'room.state',
        roomCode: room.code,
        status: room.status,
        hostId: room.hostId,
        selfId: player.id,
        isHost: player.id === room.hostId,
        canStart: player.id === room.hostId && canStart,
        roundIndex: room.roundIndex,
        totalRounds: QUESTIONS.length,
        players
      });
    }
  }

  function sendQuestion(room, player) {
    if (!room.currentRound) return;
    const question = room.currentRound.question;
    send(player.ws, {
      type: 'round.question',
      roundId: room.currentRound.id,
      index: room.roundIndex,
      total: QUESTIONS.length,
      prompt: question.prompt,
      choices: question.choices,
      endsAt: room.currentRound.endsAt,
      alreadyAnswered: room.currentRound.answers.has(player.id)
    });
  }

  function sendProgress(room) {
    const total = room.players.size;
    const answered = room.currentRound ? room.currentRound.answers.size : 0;
    for (const player of room.players.values()) {
      send(player.ws, { type: 'answer.progress', answered, total });
    }
  }

  function clearRoomTimer(room) {
    if (room.timer) {
      clearTimeout(room.timer);
      room.timer = null;
    }
  }

  function finishMatch(room) {
    clearRoomTimer(room);
    room.status = 'finished';
    room.finishedAt = Date.now();
    room.currentRound = null;
    persistRooms();
    const board = leaderboard(room);
    for (const player of room.players.values()) {
      send(player.ws, { type: 'match.finished', leaderboard: board });
    }
    sendRoomState(room);
  }

  function startRound(room) {
    if (room.status !== 'playing') return;
    if (room.roundIndex >= QUESTIONS.length) {
      finishMatch(room);
      return;
    }
    const question = QUESTIONS[room.roundIndex];
    room.lastActivity = Date.now();
    room.currentRound = {
      id: crypto.randomUUID(),
      question,
      answers: new Map(),
      endsAt: Date.now() + roundDurationMs
    };
    for (const player of room.players.values()) sendQuestion(room, player);
    room.timer = setTimeout(() => finishRound(room), roundDurationMs);
    if (typeof room.timer.unref === 'function') room.timer.unref();
  }

  function finishRound(room) {
    if (room.status !== 'playing' || !room.currentRound) return;
    clearRoomTimer(room);
    const current = room.currentRound;
    const correctChoice = current.question.correctChoice;
    for (const [playerId, answer] of current.answers) {
      if (answer.choiceIndex === correctChoice) {
        const player = room.players.get(playerId);
        if (player) player.score += 10;
      }
    }
    const board = leaderboard(room);
    for (const player of room.players.values()) {
      send(player.ws, {
        type: 'round.result',
        roundId: current.id,
        index: room.roundIndex,
        correctChoice,
        correctAnswer: current.question.choices[correctChoice],
        explanation: current.question.explanation,
        answers: [...current.answers.entries()].map(([playerId, answer]) => ({
          playerId,
          choiceIndex: answer.choiceIndex
        })),
        leaderboard: board
      });
    }
    room.currentRound = null;
    persistRooms();
    room.timer = setTimeout(() => {
      room.roundIndex += 1;
      startRound(room);
    }, intermissionMs);
    if (typeof room.timer.unref === 'function') room.timer.unref();
  }

  function createPlayer(room, name, isHost, account = null) {
    const token = crypto.randomBytes(32).toString('base64url');
    const player = {
      id: crypto.randomUUID(),
      name: (account && account.name) || name || 'Gracz',
      accountId: account ? account.id : null,
      tokenHash: digest(token),
      ready: Boolean(isHost),
      score: 0,
      ws: null,
      world: null
    };
    room.players.set(player.id, player);
    return { player, token };
  }

  function bindPlayer(ws, room, player, token) {
    if (player.ws && player.ws !== ws && player.ws.readyState === WebSocket.OPEN) {
      player.ws.close(4001, 'Session resumed elsewhere');
    }
    player.ws = ws;
    ws.auth = { roomCode: room.code, playerId: player.id };
    send(ws, {
      type: 'session',
      roomCode: room.code,
      playerId: player.id,
      token: token || null
    });
    sendRoomState(room);
    if (player.world) send(ws, { type: 'world.snapshot', players: worldSnapshot(room).filter(item => item.id !== player.id) });
    if (room.status === 'playing' && room.currentRound) sendQuestion(room, player);
    if (room.status === 'finished') {
      send(ws, { type: 'match.finished', leaderboard: leaderboard(room) });
    }
  }

  function handleCreate(ws, message) {
    if (ws.auth) return fail(ws, 'already_in_room', 'To połączenie jest już przypisane do pokoju.');
    if (rooms.size >= MAX_ROOMS) return fail(ws, 'rooms_full', 'Serwer ma obecnie zbyt wiele aktywnych pokoi.');
    const account = message.accountToken ? authService.authenticate(message.accountToken) : null;
    if (message.accountToken && !account) return fail(ws, 'account_session_invalid', 'Zaloguj się ponownie, aby użyć konta.');
    const code = makeCode(rooms);
    const room = {
      code,
      hostId: null,
      players: new Map(),
      status: 'lobby',
      roundIndex: 0,
      currentRound: null,
      timer: null,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      finishedAt: null
    };
    const { player, token } = createPlayer(room, cleanName(message.name), true, account);
    room.hostId = player.id;
    rooms.set(code, room);
    persistRooms();
    bindPlayer(ws, room, player, token);
  }

  function handleJoin(ws, message) {
    if (ws.auth) return fail(ws, 'already_in_room', 'To połączenie jest już przypisane do pokoju.');
    const code = typeof message.roomCode === 'string' ? message.roomCode.trim().toUpperCase() : '';
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return fail(ws, 'invalid_code', 'Kod pokoju musi mieć sześć znaków.');
    const room = rooms.get(code);
    if (!room) return fail(ws, 'room_not_found', 'Nie znaleziono pokoju o tym kodzie.');
    const account = message.accountToken ? authService.authenticate(message.accountToken) : null;
    if (message.accountToken && !account) return fail(ws, 'account_session_invalid', 'Zaloguj się ponownie, aby użyć konta.');
    if (account && [...room.players.values()].some(item => item.accountId === account.id)) {
      return fail(ws, 'account_already_in_room', 'To konto jest już używane w tym pokoju.');
    }
    if (room.status !== 'lobby') return fail(ws, 'match_started', 'Ta rozgrywka już trwa.');
    if (room.players.size >= MAX_PLAYERS) return fail(ws, 'room_full', 'Pokój może pomieścić maksymalnie sześć osób.');
    const { player, token } = createPlayer(room, cleanName(message.name), false, account);
    persistRooms();
    bindPlayer(ws, room, player, token);
  }

  function handleResume(ws, message) {
    if (ws.auth) return fail(ws, 'already_in_room', 'To połączenie jest już przypisane do pokoju.');
    const code = typeof message.roomCode === 'string' ? message.roomCode.trim().toUpperCase() : '';
    const token = typeof message.token === 'string' ? message.token : '';
    const room = rooms.get(code);
    if (!room || token.length < 32) return fail(ws, 'resume_failed', 'Nie można wznowić tej sesji.');
    const player = [...room.players.values()].find(item => safeEqual(item.tokenHash, digest(token)));
    if (!player) return fail(ws, 'resume_failed', 'Nie można wznowić tej sesji.');
    bindPlayer(ws, room, player, null);
  }

  function handleAccountLink(ws, message) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    if (typeof message.accountToken !== 'string' || !message.accountToken) {
      return fail(ws, 'account_session_invalid', 'Zaloguj się, aby połączyć konto.');
    }
    const account = authService.authenticate(message.accountToken);
    if (!account) return fail(ws, 'account_session_invalid', 'Sesja konta wygasła. Zaloguj się ponownie.');
    if (player.accountId && player.accountId !== account.id) {
      return fail(ws, 'account_already_linked', 'Ten profil jest już połączony z innym kontem.');
    }
    if ([...room.players.values()].some(item => item.id !== player.id && item.accountId === account.id)) {
      return fail(ws, 'account_already_in_room', 'To konto jest już używane w tym pokoju.');
    }
    player.accountId = account.id;
    player.name = account.name;
    room.lastActivity = Date.now();
    persistRooms();
    sendRoomState(room);
    send(ws, { type: 'identity.linked', user: account });
  }

  function handleReady(ws, message) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    room.lastActivity = Date.now();
    if (room.status !== 'lobby') return fail(ws, 'match_started', 'Nie można zmienić gotowości podczas rozgrywki.');
    if (typeof message.ready !== 'boolean') return fail(ws, 'invalid_ready', 'Pole ready musi być wartością logiczną.');
    player.ready = message.ready;
    persistRooms();
    sendRoomState(room);
  }

  function handleStart(ws) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    room.lastActivity = Date.now();
    if (player.id !== room.hostId) return fail(ws, 'host_only', 'Tylko gospodarz może rozpocząć grę.');
    if (room.status !== 'lobby') return fail(ws, 'match_started', 'Rozgrywka została już uruchomiona.');
    if (room.players.size < 2) return fail(ws, 'need_players', 'Do rozpoczęcia potrzebnych jest co najmniej dwóch graczy.');
    const allReady = [...room.players.values()].every(item =>
      item.ready && item.ws && item.ws.readyState === WebSocket.OPEN
    );
    if (!allReady) return fail(ws, 'players_not_ready', 'Wszyscy gracze muszą być połączeni i gotowi.');
    room.status = 'playing';
    room.roundIndex = 0;
    for (const item of room.players.values()) item.score = 0;
    persistRooms();
    sendRoomState(room);
    startRound(room);
  }

  function handleAnswer(ws, message) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    room.lastActivity = Date.now();
    const current = room.currentRound;
    if (room.status !== 'playing' || !current) return fail(ws, 'no_active_round', 'Nie ma aktywnej rundy.');
    if (message.roundId !== current.id) return fail(ws, 'stale_round', 'To pytanie jest już nieaktualne.');
    if (!Number.isInteger(message.choiceIndex) ||
        message.choiceIndex < 0 ||
        message.choiceIndex >= current.question.choices.length) {
      return fail(ws, 'invalid_answer', 'Wybierz jedną z dostępnych odpowiedzi.');
    }
    if (current.answers.has(player.id)) return fail(ws, 'already_answered', 'Odpowiedź została już zapisana.');
    if (Date.now() > current.endsAt) return fail(ws, 'answer_expired', 'Czas na odpowiedź minął.');
    current.answers.set(player.id, { choiceIndex: message.choiceIndex, submittedAt: Date.now() });
    persistRooms();
    send(ws, { type: 'answer.receipt', accepted: true });
    sendProgress(room);
    if (current.answers.size === room.players.size) finishRound(room);
  }

  function worldSnapshot(room) {
    return [...room.players.values()]
      .filter(player => player.world && player.ws && player.ws.readyState === WebSocket.OPEN)
      .map(player => ({ id: player.id, name: player.name, x: player.world.x, z: player.world.z, yaw: player.world.yaw }));
  }

  function broadcastWorld(room, payload, exceptId = null) {
    for (const player of room.players.values()) {
      if (player.id !== exceptId && player.ws && player.ws.readyState === WebSocket.OPEN) send(player.ws, payload);
    }
  }

  function validWorldPosition(message) {
    return Number.isFinite(message.x) && Number.isFinite(message.z) && Number.isFinite(message.yaw) &&
      Math.abs(message.x) <= 20 && Math.abs(message.z) <= 20 && Math.abs(message.yaw) <= Math.PI * 4;
  }

  function handleWorldEnter(ws, message) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    if (room.status === 'finished') return fail(ws, 'room_finished', 'Ta sesja jest już zakończona.');
    if (!validWorldPosition(message)) return fail(ws, 'invalid_world_position', 'Pozycja gracza jest nieprawidłowa.');
    player.world = { x: message.x, z: message.z, yaw: message.yaw, updatedAt: Date.now() };
    room.lastActivity = Date.now();
    persistRooms();
    send(ws, { type: 'world.snapshot', players: worldSnapshot(room).filter(item => item.id !== player.id) });
    broadcastWorld(room, { type: 'world.player.join', player: { id: player.id, name: player.name, x: player.world.x, z: player.world.z, yaw: player.world.yaw } }, player.id);
  }

  function handleWorldMove(ws, message) {
    const found = playerFor(ws);
    if (!found) return fail(ws, 'not_in_room', 'Najpierw dołącz do pokoju.');
    const { room, player } = found;
    if (!player.world) return fail(ws, 'world_not_entered', 'Najpierw wejdź do świata 3D.');
    if (!validWorldPosition(message)) return fail(ws, 'invalid_world_position', 'Pozycja gracza jest nieprawidłowa.');
    const now = Date.now();
    const elapsed = Math.max(0.08, (now - player.world.updatedAt) / 1000);
    const distance = Math.hypot(message.x - player.world.x, message.z - player.world.z);
    if (now - player.world.updatedAt < 65) return;
    if (distance > Math.max(1.35, elapsed * 9 + 0.4)) return fail(ws, 'world_speed_limit', 'Ruch przekracza dozwoloną prędkość.');
    player.world = { x: message.x, z: message.z, yaw: message.yaw, updatedAt: now };
    room.lastActivity = now;
    if (now - (room.lastPersistAt || 0) >= 5000) {
      room.lastPersistAt = now;
      persistRooms();
    }
    broadcastWorld(room, { type: 'world.player.move', player: { id: player.id, name: player.name, x: player.world.x, z: player.world.z, yaw: player.world.yaw } }, player.id);
  }

  function handleWorldLeave(ws) {
    const found = playerFor(ws);
    if (!found) return;
    const { room, player } = found;
    if (!player.world) return;
    player.world = null;
    room.lastActivity = Date.now();
    persistRooms();
    broadcastWorld(room, { type: 'world.player.left', playerId: player.id }, player.id);
  }

  function handleLeave(ws) {
    const found = playerFor(ws);
    if (!found) return;
    const { room, player } = found;
    room.lastActivity = Date.now();
    if (player.world) {
      player.world = null;
      broadcastWorld(room, { type: 'world.player.left', playerId: player.id }, player.id);
    }
    player.ws = null;
    ws.auth = null;
    if (room.status === 'lobby') {
      room.players.delete(player.id);
      if (room.players.size === 0) {
        rooms.delete(room.code);
        persistRooms();
        return;
      }
      if (room.hostId === player.id) room.hostId = room.players.keys().next().value;
    }
    persistRooms();
    sendRoomState(room);
  }

  wss.on('connection', ws => {
    ws.messageWindowStart = Date.now();
    ws.messageCount = 0;
    ws.on('message', (raw, isBinary) => {
      if (isBinary || raw.length > MAX_MESSAGE_BYTES) {
        ws.close(1009, 'Message too large');
        return;
      }
      const now = Date.now();
      if (now - ws.messageWindowStart > 10_000) {
        ws.messageWindowStart = now;
        ws.messageCount = 0;
      }
      ws.messageCount += 1;
      if (ws.messageCount > 40) {
        ws.close(1008, 'Rate limit exceeded');
        return;
      }
      let message;
      try {
        message = JSON.parse(raw.toString('utf8'));
      } catch {
        fail(ws, 'invalid_json', 'Wiadomość musi być poprawnym JSON-em.');
        return;
      }
      if (!message || typeof message !== 'object' || Array.isArray(message) || typeof message.type !== 'string') {
        fail(ws, 'invalid_message', 'Wiadomość ma nieprawidłowy format.');
        return;
      }
      switch (message.type) {
        case 'room.create': return handleCreate(ws, message);
        case 'room.join': return handleJoin(ws, message);
        case 'room.resume': return handleResume(ws, message);
        case 'player.account.link': return handleAccountLink(ws, message);
        case 'player.ready': return handleReady(ws, message);
        case 'match.start': return handleStart(ws);
        case 'answer.submit': return handleAnswer(ws, message);
        case 'world.enter': return handleWorldEnter(ws, message);
        case 'world.move': return handleWorldMove(ws, message);
        case 'world.leave': return handleWorldLeave(ws);
        case 'room.leave': return handleLeave(ws);
        case 'ping': return send(ws, { type: 'pong', at: Date.now() });
        default: return fail(ws, 'unknown_message', 'Nieznany typ wiadomości.');
      }
    });

    ws.on('close', () => {
      const found = playerFor(ws);
      if (!found) return;
      const { room, player } = found;
      room.lastActivity = Date.now();
      if (player.world) {
        // Remove the avatar from connected peers, but retain the last coordinates for resume.
        broadcastWorld(room, { type: 'world.player.left', playerId: player.id }, player.id);
      }
      player.ws = null;
      persistRooms();
      sendRoomState(room);
    });
  });

  const cleanupIntervalMs = options.cleanupIntervalMs ?? 60_000;
  const cleanupTimer = cleanupIntervalMs > 0 ? setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      const idleFor = now - (room.lastActivity || room.createdAt);
      if (idleFor > roomTtlMs) {
        clearRoomTimer(room);
        for (const player of room.players.values()) {
          if (player.ws && player.ws.readyState === WebSocket.OPEN) player.ws.close(4002, 'Room expired');
        }
        rooms.delete(room.code);
      }
    }
    persistRooms();
    for (const [ip, record] of connectionAttempts) {
      if (now - record.start > 60_000) connectionAttempts.delete(ip);
    }
  }, cleanupIntervalMs) : null;
  if (cleanupTimer && typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  function listen(port = options.port ?? Number(process.env.PORT || 8787), host = options.host ?? process.env.HOST ?? '0.0.0.0') {
    return new Promise((resolve, reject) => {
      const onError = error => {
        server.off('listening', onListening);
        reject(error);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve(server.address());
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, host);
    });
  }

  function close() {
    if (cleanupTimer) clearInterval(cleanupTimer);
    persistRooms();
    for (const room of rooms.values()) clearRoomTimer(room);
    for (const client of wss.clients) client.close(1001, 'Server shutting down');
    return new Promise(resolve => {
      wss.close(() => {
        if (server.listening) server.close(() => resolve());
        else resolve();
      });
    });
  }

  return { server, wss, rooms, listen, close };
}

if (require.main === module) {
  const app = createGameServer();
  app.listen().then(address => {
    process.stdout.write('Kroniki Półki Online listening on ' + address.address + ':' + address.port + '\n');
  }).catch(error => {
    process.stderr.write('Server startup failed: ' + error.message + '\n');
    process.exitCode = 1;
  });
  const shutdown = () => app.close().finally(() => process.exit(0));
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

module.exports = { createGameServer, QUESTIONS, MAX_PLAYERS };
