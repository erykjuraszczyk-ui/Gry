'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const WebSocket = require('ws');
const { createGameServer, QUESTIONS } = require('../server');

class Peer {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.messages = [];
    this.waiters = [];
    this.opened = new Promise((resolve, reject) => {
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
    this.ws.on('message', raw => {
      const message = JSON.parse(raw.toString('utf8'));
      const index = this.waiters.findIndex(waiter =>
        waiter.type === message.type && waiter.predicate(message)
      );
      if (index >= 0) {
        const waiter = this.waiters.splice(index, 1)[0];
        clearTimeout(waiter.timer);
        waiter.resolve(message);
      } else {
        this.messages.push(message);
      }
    });
  }

  static async connect(url) {
    const peer = new Peer(url);
    await peer.opened;
    return peer;
  }

  send(message) {
    this.ws.send(JSON.stringify(message));
  }

  next(type, predicate = () => true, timeoutMs = 4000) {
    const index = this.messages.findIndex(message =>
      message.type === type && predicate(message)
    );
    if (index >= 0) return Promise.resolve(this.messages.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = {
        type,
        predicate,
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index >= 0) this.waiters.splice(index, 1);
          reject(new Error('Timeout waiting for ' + type));
        }, timeoutMs)
      };
      this.waiters.push(waiter);
    });
  }

  close() {
    return new Promise(resolve => {
      if (this.ws.readyState === WebSocket.CLOSED) return resolve();
      this.ws.once('close', resolve);
      this.ws.close();
    });
  }
}

test('online room supports join, reconnect, ready state and authoritative scoring', async t => {
  const app = createGameServer({
    host: '127.0.0.1',
    roundDurationMs: 1800,
    intermissionMs: 5,
    cleanupIntervalMs: 0,
    allowedOrigins: []
  });
  await app.listen(0, '127.0.0.1');
  const port = app.server.address().port;
  const url = 'ws://127.0.0.1:' + port + '/ws';
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.map(peer => peer.close().catch(() => {})));
    await app.close();
  });

  const host = await Peer.connect(url);
  peers.push(host);
  host.send({ type: 'room.create', name: 'Ala' });
  const hostSession = await host.next('session');
  await host.next('room.state', state => state.players.length === 1);

  const guest = await Peer.connect(url);
  peers.push(guest);
  guest.send({ type: 'room.join', roomCode: hostSession.roomCode, name: 'Bartek' });
  const guestSession = await guest.next('session');
  await guest.next('room.state', state => state.players.length === 2);

  await guest.close();
  await host.next('room.state', state =>
    state.players.length === 2 && state.players.some(player => player.id === guestSession.playerId && !player.connected)
  );

  const resumed = await Peer.connect(url);
  peers.push(resumed);
  resumed.send({
    type: 'room.resume',
    roomCode: guestSession.roomCode,
    token: guestSession.token
  });
  await resumed.next('session');
  await resumed.next('room.state', state =>
    state.players.some(player => player.id === guestSession.playerId && player.connected)
  );

  resumed.send({ type: 'player.ready', ready: true });
  await host.next('room.state', state =>
    state.players.length === 2 && state.players.every(player => player.ready && player.connected)
  );

  host.send({ type: 'match.start' });
  let hostQuestion = await host.next('round.question');
  let guestQuestion = await resumed.next('round.question');

  for (let round = 0; round < QUESTIONS.length; round += 1) {
    assert.equal(hostQuestion.index, round);
    assert.equal(guestQuestion.roundId, hostQuestion.roundId);
    host.send({
      type: 'answer.submit',
      roundId: hostQuestion.roundId,
      choiceIndex: QUESTIONS[round].correctChoice
    });
    resumed.send({
      type: 'answer.submit',
      roundId: guestQuestion.roundId,
      choiceIndex: QUESTIONS[round].correctChoice
    });
    const hostResult = await host.next('round.result');
    const guestResult = await resumed.next('round.result');
    assert.equal(hostResult.correctChoice, QUESTIONS[round].correctChoice);
    assert.equal(guestResult.leaderboard.length, 2);

    if (round < QUESTIONS.length - 1) {
      hostQuestion = await host.next('round.question');
      guestQuestion = await resumed.next('round.question');
    }
  }

  const hostFinal = await host.next('match.finished');
  const guestFinal = await resumed.next('match.finished');
  assert.equal(hostFinal.leaderboard[0].score, 50);
  assert.equal(hostFinal.leaderboard[1].score, 50);
  assert.deepEqual(
    hostFinal.leaderboard.map(player => player.score),
    guestFinal.leaderboard.map(player => player.score)
  );
});

test('server rejects unknown rooms and refuses non-host match starts', async t => {
  const app = createGameServer({ host: '127.0.0.1', cleanupIntervalMs: 0, allowedOrigins: [] });
  await app.listen(0, '127.0.0.1');
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/ws';
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.map(peer => peer.close().catch(() => {})));
    await app.close();
  });

  const guest = await Peer.connect(url);
  peers.push(guest);
  guest.send({ type: 'room.join', roomCode: 'ABC234', name: 'Gość' });
  const notFound = await guest.next('server.error');
  assert.equal(notFound.code, 'room_not_found');

  const host = await Peer.connect(url);
  peers.push(host);
  host.send({ type: 'room.create', name: 'Gospodarz' });
  const session = await host.next('session');
  await host.next('room.state');

  guest.send({ type: 'room.join', roomCode: session.roomCode, name: 'Gość' });
  await guest.next('session');
  await guest.next('room.state');
  guest.send({ type: 'match.start' });
  const denied = await guest.next('server.error');
  assert.equal(denied.code, 'host_only');
});


test('3D world positions synchronize only inside a room and reject invalid movement', async t => {
  const app = createGameServer({ host: '127.0.0.1', cleanupIntervalMs: 0, allowedOrigins: [] });
  await app.listen(0, '127.0.0.1');
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/ws';
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.map(peer => peer.close().catch(() => {})));
    await app.close();
  });

  const host = await Peer.connect(url);
  peers.push(host);
  host.send({ type: 'room.create', name: 'Odkrywca' });
  const hostSession = await host.next('session');
  await host.next('room.state');

  const guest = await Peer.connect(url);
  peers.push(guest);
  guest.send({ type: 'room.join', roomCode: hostSession.roomCode, name: 'Towarzysz' });
  const guestSession = await guest.next('session');
  await guest.next('room.state');
  await host.next('room.state', state => state.players.length === 2);

  host.send({ type: 'world.enter', x: 0, z: 0, yaw: 0 });
  await host.next('world.snapshot');
  guest.send({ type: 'world.enter', x: 1, z: 0, yaw: 0 });
  const guestSnapshot = await guest.next('world.snapshot');
  assert.equal(guestSnapshot.players.length, 1);
  assert.equal(guestSnapshot.players[0].id, hostSession.playerId);
  await host.next('world.player.join', message => message.player.id === guestSession.playerId);

  await new Promise(resolve => setTimeout(resolve, 90));
  guest.send({ type: 'world.move', x: 1.4, z: 0, yaw: 0.2 });
  const moved = await host.next('world.player.move', message => message.player.id === guestSession.playerId);
  assert.equal(moved.player.x, 1.4);
  assert.equal(moved.player.yaw, 0.2);

  await new Promise(resolve => setTimeout(resolve, 90));
  guest.send({ type: 'world.move', x: 18, z: 18, yaw: 0 });
  const rejected = await guest.next('server.error', message => message.code === 'world_speed_limit');
  assert.equal(rejected.code, 'world_speed_limit');

  const outsider = await Peer.connect(url);
  peers.push(outsider);
  outsider.send({ type: 'room.create', name: 'Inny pokój' });
  await outsider.next('session');
  await outsider.next('room.state');
  outsider.send({ type: 'world.enter', x: 0, z: 0, yaw: 0 });
  await outsider.next('world.snapshot');

  await new Promise(resolve => setTimeout(resolve, 90));
  guest.send({ type: 'world.move', x: 1.8, z: 0, yaw: 0.3 });
  await host.next('world.player.move', message => message.player.id === guestSession.playerId);
  await assert.rejects(outsider.next('world.player.move', () => true, 250));
});


test('persistent world restores room identity, resume tokens and avatar positions after restart', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kroniki-world-'));
  const storePath = path.join(directory, 'state.json');
  const app = createGameServer({ host: '127.0.0.1', cleanupIntervalMs: 0, allowedOrigins: [], storePath });
  await app.listen(0, '127.0.0.1');
  const url = 'ws://127.0.0.1:' + app.server.address().port + '/ws';
  const peers = [];
  let restored;
  t.after(async () => {
    await Promise.all(peers.map(peer => peer.close().catch(() => {})));
    if (restored) await restored.close();
    try { fs.rmSync(directory, { recursive: true, force: true }); } catch {}
  });

  const host = await Peer.connect(url);
  peers.push(host);
  host.send({ type: 'room.create', name: 'Strażnik' });
  const hostSession = await host.next('session');
  await host.next('room.state');

  const guest = await Peer.connect(url);
  peers.push(guest);
  guest.send({ type: 'room.join', roomCode: hostSession.roomCode, name: 'Odkrywca' });
  const guestSession = await guest.next('session');
  await guest.next('room.state');
  await host.next('room.state', state => state.players.length === 2);

  host.send({ type: 'world.enter', x: -3.5, z: 2.25, yaw: 0.4 });
  await host.next('world.snapshot');
  guest.send({ type: 'world.enter', x: 4.25, z: -1.5, yaw: -0.3 });
  await guest.next('world.snapshot');
  await host.next('world.player.join', message => message.player.id === guestSession.playerId);

  await app.close();
  restored = createGameServer({ host: '127.0.0.1', cleanupIntervalMs: 0, allowedOrigins: [], storePath });
  await restored.listen(0, '127.0.0.1');
  assert.equal(fs.existsSync(storePath), true, 'store file must exist after shutdown');
  const saved = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  assert.equal(saved.rooms.length, 1);
  assert.equal(saved.rooms[0].players.length, 2);
  assert.equal(saved.rooms[0].players.find(player => player.id === guestSession.playerId).tokenHash.length, 64);
  assert.equal(restored.rooms.has(hostSession.roomCode), true, 'room must be restored in memory');

  const restoredUrl = 'ws://127.0.0.1:' + restored.server.address().port + '/ws';
  const resumedHost = await Peer.connect(restoredUrl);
  peers.push(resumedHost);
  resumedHost.send({ type: 'room.resume', roomCode: hostSession.roomCode, token: hostSession.token });
  const resumedHostSession = await resumedHost.next('session');
  assert.equal(resumedHostSession.playerId, hostSession.playerId);
  await resumedHost.next('room.state');
  await resumedHost.next('world.snapshot');

  const resumed = await Peer.connect(restoredUrl);
  peers.push(resumed);
  resumed.send({ type: 'room.resume', roomCode: guestSession.roomCode, token: guestSession.token });
  const resumedSession = await resumed.next('session');
  assert.equal(resumedSession.playerId, guestSession.playerId);
  await resumed.next('room.state');
  const snapshot = await resumed.next('world.snapshot');
  assert.equal(snapshot.players.length, 1);
  assert.equal(snapshot.players[0].id, hostSession.playerId);
  assert.equal(snapshot.players[0].x, -3.5);
  assert.equal(snapshot.players[0].z, 2.25);

  const health = await fetch('http://127.0.0.1:' + restored.server.address().port + '/health').then(response => response.json());
  assert.equal(health.persistence, 'enabled');
});


test('account identity registers, authenticates, survives restart and links multiplayer players', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kroniki-account-'));
  const authStorePath = path.join(directory, 'accounts.json');
  let app = createGameServer({
    host: '127.0.0.1',
    cleanupIntervalMs: 0,
    allowedOrigins: [],
    storePath: null,
    authStorePath
  });
  const peers = [];
  let restarted;
  t.after(async () => {
    await Promise.all(peers.map(peer => peer.close().catch(() => {})));
    if (app) await app.close().catch(() => {});
    if (restarted) await restarted.close().catch(() => {});
    try { fs.rmSync(directory, { recursive: true, force: true }); } catch {}
  });

  await app.listen(0, '127.0.0.1');
  const baseUrl = 'http://127.0.0.1:' + app.server.address().port;
  const registerResponse = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email: '  Explorer@Example.com ',
      password: 'a-strong-test-password',
      displayName: 'Odkrywca Konto'
    })
  });
  assert.equal(registerResponse.status, 201);
  const registered = await registerResponse.json();
  assert.equal(registered.user.email, 'explorer@example.com');
  assert.equal(registered.user.name, 'Odkrywca Konto');
  assert.equal(typeof registered.token, 'string');
  assert.ok(registered.token.length >= 40);

  const saved = fs.readFileSync(authStorePath, 'utf8');
  const snapshot = JSON.parse(saved);
  assert.equal(snapshot.accounts.length, 1);
  assert.equal(snapshot.sessions.length, 1);
  assert.equal(snapshot.accounts[0].passwordHash.length, 128);
  assert.equal(snapshot.accounts[0].passwordSalt.length, 32);
  assert.equal(snapshot.sessions[0].tokenHash.length, 64);
  assert.equal(saved.includes(registered.token), false);
  assert.equal(saved.includes('a-strong-test-password'), false);

  const me = await fetch(baseUrl + '/api/auth/me', {
    headers: { authorization: 'Bearer ' + registered.token }
  });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.id, registered.user.id);

  const duplicate = await fetch(baseUrl + '/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email: 'explorer@example.com',
      password: 'a-strong-test-password',
      displayName: 'Drugi Profil'
    })
  });
  assert.equal(duplicate.status, 409);

  const url = 'ws://127.0.0.1:' + app.server.address().port + '/ws';
  const player = await Peer.connect(url);
  peers.push(player);
  player.send({
    type: 'room.create',
    name: 'Nazwa nieautorytatywna',
    accountToken: registered.token
  });
  const playerSession = await player.next('session');
  const roomState = await player.next('room.state');
  assert.equal(roomState.players[0].name, 'Odkrywca Konto');
  assert.equal(roomState.players[0].registered, true);

  const duplicateJoin = await Peer.connect(url);
  peers.push(duplicateJoin);
  duplicateJoin.send({ type: 'room.join', roomCode: playerSession.roomCode, name: 'Druga kopia', accountToken: registered.token });
  const duplicateAccount = await duplicateJoin.next('server.error');
  assert.equal(duplicateAccount.code, 'account_already_in_room');

  const invalidPeer = await Peer.connect(url);
  peers.push(invalidPeer);
  invalidPeer.send({ type: 'room.create', name: 'Oszust', accountToken: 'invalid-account-token' });
  const invalidSession = await invalidPeer.next('server.error');
  assert.equal(invalidSession.code, 'account_session_invalid');

  const guestProfile = await Peer.connect(url);
  peers.push(guestProfile);
  guestProfile.send({ type: 'room.create', name: 'Gość przed logowaniem' });
  await guestProfile.next('session');
  const guestRoom = await guestProfile.next('room.state');
  assert.equal(guestRoom.players[0].registered, false);
  guestProfile.send({ type: 'player.account.link', accountToken: registered.token });
  const linkedState = await guestProfile.next('room.state', state => state.players[0].registered === true);
  assert.equal(linkedState.players[0].name, 'Odkrywca Konto');
  const linkedEvent = await guestProfile.next('identity.linked');
  assert.equal(linkedEvent.user.id, registered.user.id);

  await app.close();
  app = null;
  restarted = createGameServer({
    host: '127.0.0.1',
    cleanupIntervalMs: 0,
    allowedOrigins: [],
    storePath: null,
    authStorePath
  });
  await restarted.listen(0, '127.0.0.1');
  const restoredBase = 'http://127.0.0.1:' + restarted.server.address().port;
  const restoredMe = await fetch(restoredBase + '/api/auth/me', {
    headers: { authorization: 'Bearer ' + registered.token }
  });
  assert.equal(restoredMe.status, 200);
  assert.equal((await restoredMe.json()).user.id, registered.user.id);

  const badLogin = await fetch(restoredBase + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'explorer@example.com', password: 'wrong-password' })
  });
  assert.equal(badLogin.status, 401);

  const login = await fetch(restoredBase + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'EXPLORER@example.com', password: 'a-strong-test-password' })
  });
  assert.equal(login.status, 200);
  const loggedIn = await login.json();
  assert.equal(loggedIn.user.id, registered.user.id);

  const logout = await fetch(restoredBase + '/api/auth/logout', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + loggedIn.token }
  });
  assert.equal(logout.status, 200);
  const afterLogout = await fetch(restoredBase + '/api/auth/me', {
    headers: { authorization: 'Bearer ' + loggedIn.token }
  });
  assert.equal(afterLogout.status, 401);
});
