let onlineState = {
  ws: null,
  status: 'disconnected',
  url: '',
  room: null,
  question: null,
  result: null,
  leaderboard: null,
  progress: { answered: 0, total: 0 },
  session: null,
  pendingAction: null,
  error: ''
};

const ONLINE_SESSION_KEY = 'kronikiPolkiOnlineSession';
const ONLINE_ACCOUNT_KEY = 'kronikiPolkiAccount';
const onlineWorldListeners = new Set();
function onlineWorldEmit(message) {
  for (const listener of onlineWorldListeners) {
    try { listener(message); } catch (error) { console.error('World listener failed', error); }
  }
}
window.KronikiOnlineWorld = {
  enter(x = 0, z = 0, yaw = 0) {
    if (!onlineState.room || !onlineState.ws || onlineState.ws.readyState !== WebSocket.OPEN) return false;
    return onlineSend({ type: 'world.enter', x, z, yaw });
  },
  move(x, z, yaw) {
    if (!onlineState.room || !onlineState.ws || onlineState.ws.readyState !== WebSocket.OPEN) return false;
    return onlineSend({ type: 'world.move', x, z, yaw });
  },
  leave() {
    if (!onlineState.room || !onlineState.ws || onlineState.ws.readyState !== WebSocket.OPEN) return false;
    return onlineSend({ type: 'world.leave' });
  },
  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    onlineWorldListeners.add(listener);
    return () => onlineWorldListeners.delete(listener);
  }
};

function onlineDefaultUrl() {
  if (location.protocol === 'https:') return 'wss://' + (location.hostname || 'localhost') + '/ws';
  return 'ws://' + (location.hostname || 'localhost') + ':8787/ws';
}

function onlineStoredSession() {
  try {
    return JSON.parse(localStorage.getItem(ONLINE_SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function onlineUrlValue() {
  const input = document.getElementById('onlineUrl');
  return (input && input.value.trim()) || onlineState.url || (onlineStoredSession() || {}).url || onlineDefaultUrl();
}

function onlineNameValue() {
  const input = document.getElementById('onlineName');
  return ((input && input.value.trim()) || profile.name || 'Gracz').slice(0, 24);
}

function onlineStoredAccount() {
  try {
    return JSON.parse(localStorage.getItem(ONLINE_ACCOUNT_KEY) || 'null');
  } catch {
    return null;
  }
}

function onlineApiBase() {
  try {
    const url = new URL(onlineUrlValue());
    url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:';
    url.pathname = '/';
    url.search = '';
    url.hash = '';
    return url.origin;
  } catch {
    return '';
  }
}

function onlineAccountToken() {
  const account = onlineStoredAccount();
  return account && account.baseUrl === onlineApiBase() && typeof account.token === 'string'
    ? account.token
    : '';
}

async function onlineAccountSubmit(mode) {
  const email = document.getElementById('accountEmail');
  const password = document.getElementById('accountPassword');
  const displayName = document.getElementById('accountDisplayName');
  const body = {
    email: email ? email.value.trim() : '',
    password: password ? password.value : ''
  };
  if (mode === 'register') body.displayName = displayName ? displayName.value.trim() : '';
  try {
    const baseUrl = onlineApiBase();
    if (!baseUrl) throw new Error('Najpierw podaj prawidłowy adres serwera WebSocket.');
    const response = await fetch(baseUrl + '/api/auth/' + mode, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || 'Nie udało się wykonać operacji konta.');
    localStorage.setItem(ONLINE_ACCOUNT_KEY, JSON.stringify({
      token: data.token,
      user: data.user,
      baseUrl,
      expiresAt: data.expiresAt
    }));
    onlineState.error = '';
    notify(mode === 'register' ? 'Konto utworzone' : 'Zalogowano');
  } catch (error) {
    onlineState.error = error.message || 'Nie udało się połączyć z usługą kont.';
  }
  render();
}

async function onlineAccountLogout() {
  const account = onlineStoredAccount();
  try {
    if (account && account.token && account.baseUrl === onlineApiBase()) {
      const response = await fetch(account.baseUrl + '/api/auth/logout', {
        method: 'POST',
        headers: { authorization: 'Bearer ' + account.token }
      });
      if (!response.ok && response.status !== 401) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Nie udało się wylogować.');
      }
    }
    localStorage.removeItem(ONLINE_ACCOUNT_KEY);
    onlineState.error = '';
  } catch (error) {
    onlineState.error = error.message || 'Nie udało się wylogować.';
  }
  render();
}

function onlineAccountView() {
  const account = onlineStoredAccount();
  if (account && account.user && account.baseUrl === onlineApiBase()) {
    return '<section class="panel"><div class="eyebrow">TOŻSAMOŚĆ GRACZA</div><h3>' +
      esc(account.user.name) + '</h3><p class="note">' + esc(account.user.email) +
      '</p><p class="note">Twoje konto będzie przypisywane do nowych pokoi multiplayer.</p>' +
      '<button class="btn alt" onclick="onlineAccountLogout()">Wyloguj konto</button></section>';
  }
  const mismatch = account && account.user && account.baseUrl !== onlineApiBase();
  return '<section class="panel"><div class="eyebrow">TOŻSAMOŚĆ GRACZA</div><h3>Konto gracza</h3>' +
    (mismatch ? '<p class="note">Zapisane konto należy do innego serwera. Ustaw właściwy adres serwera, aby go użyć.</p>' : '') +
    '<label class="note" for="accountEmail">E-mail</label><input class="field" id="accountEmail" type="email" autocomplete="email" maxlength="254" placeholder="gracz@example.com">' +
    (mismatch ? '' : '<label class="note" for="accountDisplayName">Nazwa gracza (rejestracja)</label><input class="field" id="accountDisplayName" maxlength="24" autocomplete="nickname" placeholder="Twoja nazwa">') +
    '<label class="note" for="accountPassword">Hasło</label><input class="field" id="accountPassword" type="password" maxlength="128" autocomplete="current-password" placeholder="Minimum 10 znaków">' +
    '<div class="row"><button class="btn" onclick="onlineAccountSubmit(\'login\')">Zaloguj</button>' +
    (mismatch ? '' : '<button class="btn alt" onclick="onlineAccountSubmit(\'register\')">Utwórz konto</button>') +
    '</div><p class="note">Możesz nadal grać jako gość. Konto jest przechowywane na serwerze; przeglądarka zapisuje token sesji i podstawowe dane wyświetlane konta.</p></section>';
}

function onlineSend(message) {
  if (!onlineState.ws || onlineState.ws.readyState !== WebSocket.OPEN) {
    onlineState.error = 'Brak połączenia z serwerem.';
    render();
    return false;
  }
  onlineState.ws.send(JSON.stringify(message));
  return true;
}

function onlineConnect(action) {
  const url = onlineUrlValue();
  if (!/^wss?:\/\/[^ ]+$/i.test(url)) {
    onlineState.error = 'Adres serwera musi zaczynać się od ws:// lub wss://.';
    render();
    return;
  }
  onlineState.url = url;
  onlineState.error = '';
  onlineState.pendingAction = action;
  if (onlineState.ws && onlineState.ws.readyState === WebSocket.OPEN) {
    onlineSend(action);
    return;
  }
  if (onlineState.ws && onlineState.ws.readyState === WebSocket.CONNECTING) {
    onlineState.ws.close();
  }
  onlineState.status = 'connecting';
  render();
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    onlineState.status = 'disconnected';
    onlineState.error = 'Niepoprawny adres serwera WebSocket.';
    render();
    return;
  }
  onlineState.ws = ws;
  ws.onopen = () => {
    if (onlineState.ws !== ws) return;
    onlineState.status = 'connected';
    const pending = onlineState.pendingAction;
    onlineState.pendingAction = null;
    if (pending) ws.send(JSON.stringify(pending));
    render();
  };
  ws.onmessage = event => {
    if (onlineState.ws !== ws) return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      onlineState.error = 'Serwer wysłał nieczytelną wiadomość.';
      render();
      return;
    }
    onlineHandleMessage(message);
  };
  ws.onerror = () => {
    if (onlineState.ws === ws) {
      onlineState.error = 'Nie udało się połączyć. Sprawdź adres i dostępność serwera.';
      render();
    }
  };
  ws.onclose = () => {
    if (onlineState.ws !== ws) return;
    onlineWorldEmit({ type: 'world.reset' });
    onlineState.ws = null;
    onlineState.status = 'disconnected';
    if (!onlineState.error) onlineState.error = 'Połączenie zostało zamknięte. Możesz spróbować ponownie.';
    render();
  };
}

function onlineHandleMessage(message) {
  switch (message.type) {
    case 'session': {
      const previous = onlineStoredSession() || {};
      onlineState.session = {
        roomCode: message.roomCode,
        playerId: message.playerId,
        token: message.token || previous.token,
        url: onlineState.url,
        name: onlineNameValue()
      };
      try {
        localStorage.setItem(ONLINE_SESSION_KEY, JSON.stringify(onlineState.session));
      } catch {
        onlineState.error = 'Przeglądarka nie pozwoliła zapisać tokenu wznowienia.';
      }
      break;
    }
    case 'room.state':
      onlineState.room = message;
      onlineState.status = 'connected';
      onlineState.error = '';
      if (window.KronikiWorld3D && typeof window.KronikiWorld3D.joinOnline === 'function') window.KronikiWorld3D.joinOnline();
      break;
    case 'world.snapshot':
    case 'world.player.join':
    case 'world.player.move':
    case 'world.player.left':
      onlineWorldEmit(message);
      return;
    case 'round.question':
      onlineState.question = message;
      onlineState.result = null;
      onlineState.progress = { answered: 0, total: message.total || 0 };
      break;
    case 'answer.receipt':
      if (onlineState.question) onlineState.question.answered = Boolean(message.accepted);
      break;
    case 'answer.progress':
      onlineState.progress = { answered: message.answered || 0, total: message.total || 0 };
      break;
    case 'round.result':
      onlineState.question = null;
      onlineState.result = message;
      onlineState.leaderboard = message.leaderboard || null;
      break;
    case 'match.finished':
      onlineState.question = null;
      onlineState.result = null;
      onlineState.leaderboard = message.leaderboard || [];
      if (onlineState.room) onlineState.room.status = 'finished';
      break;
    case 'identity.linked':
      onlineState.error = '';
      notify('Profil gracza połączony z kontem');
      break;
    case 'server.error':
      onlineState.error = message.message || 'Błąd serwera.';
      break;
    case 'pong':
      break;
    default:
      onlineState.error = 'Otrzymano nieznany komunikat z serwera.';
  }
  if (screen !== 'online') screen = 'online';
  render();
}

function onlineHost() {
  onlineConnect({ type: 'room.create', name: onlineNameValue(), accountToken: onlineAccountToken() || undefined });
}

function onlineJoin() {
  const input = document.getElementById('onlineCode');
  const roomCode = input ? input.value.trim().toUpperCase() : '';
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(roomCode)) {
    onlineState.error = 'Wpisz sześci znakowy kod pokoju.';
    render();
    return;
  }
  onlineConnect({ type: 'room.join', roomCode, name: onlineNameValue(), accountToken: onlineAccountToken() || undefined });
}

function onlineResume() {
  const saved = onlineStoredSession();
  if (!saved || !saved.roomCode || !saved.token) {
    onlineState.error = 'Nie ma zapisanego pokoju do wznowienia.';
    render();
    return;
  }
  onlineState.session = saved;
  onlineState.url = saved.url || onlineDefaultUrl();
  onlineConnect({ type: 'room.resume', roomCode: saved.roomCode, token: saved.token });
}

function onlineLinkAccount() {
  const accountToken = onlineAccountToken();
  if (!accountToken) {
    onlineState.error = 'Najpierw zaloguj konto na tym samym serwerze.';
    render();
    return;
  }
  onlineSend({ type: 'player.account.link', accountToken });
}

function onlineToggleReady() {
  const room = onlineState.room;
  if (!room) return;
  const self = room.players.find(player => player.id === room.selfId);
  onlineSend({ type: 'player.ready', ready: !(self && self.ready) });
}

function onlineStartMatch() {
  onlineSend({ type: 'match.start' });
}

function onlineSubmitAnswer(choiceIndex) {
  if (!onlineState.question || onlineState.question.answered) return;
  onlineSend({
    type: 'answer.submit',
    roundId: onlineState.question.roundId,
    choiceIndex
  });
  onlineState.question.answered = true;
  render();
}

function onlineLeave() {
  if (onlineState.ws && onlineState.ws.readyState === WebSocket.OPEN) {
    onlineSend({ type: 'room.leave' });
    onlineState.ws.close();
  }
  try {
    localStorage.removeItem(ONLINE_SESSION_KEY);
  } catch {
    // Storage is optional; the live room is still left on the server.
  }
  onlineState = {
    ws: null, status: 'disconnected', url: onlineState.url, room: null,
    question: null, result: null, leaderboard: null,
    progress: { answered: 0, total: 0 }, session: null,
    pendingAction: null, error: ''
  };
  render();
}

function onlineRoomPlayers(room) {
  return '<div class="online-players">' + room.players.map(player =>
    '<div class="online-player"><span>' + (player.id === room.hostId ? '👑 ' : '') +
    esc(player.name) + (player.id === room.selfId ? ' (Ty)' : '') +
    '</span><span class="' + (player.connected ? 'online' : 'offline') + '">' +
    (player.connected ? '● online' : '○ offline') + ' · ' +
    (player.ready ? 'gotowy' : 'niegotowy') + (player.registered ? ' · konto' : '') + (player.score ? ' · ' + player.score + ' pkt' : '') +
    '</span></div>'
  ).join('') + '</div>';
}

function onlineLobbyView(room) {
  const self = room.players.find(player => player.id === room.selfId);
  const ready = Boolean(self && self.ready);
  const linkAccount = self && !self.registered && onlineAccountToken()
    ? '<button class="btn alt" onclick="onlineLinkAccount()">Połącz profil z kontem</button>'
    : '';
  return '<section class="panel"><div class="online-room-code"><div><div class="eyebrow">KOD ZAPROSZENIA</div><strong>' +
    esc(room.roomCode) + '</strong></div><button class="btn alt" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'' +
    esc(room.roomCode) + '\').then(()=>notify(\'Kod skopiowany\')).catch(()=>notify(\'Nie udało się skopiować kodu\'))">Kopiuj kod</button></div>' +
    '<p class="note">Przekaż kod pozostałym graczom. Maksymalnie 6 osób.</p><h3>Gracze</h3>' +
    onlineRoomPlayers(room) +
    '<div class="row"><button class="btn alt" onclick="onlineToggleReady()">' + (ready ? '✓ Gotowy — zmień status' : 'Oznacz jako gotowy') + '</button>' +
    linkAccount +
    (room.isHost ? '<button class="btn" ' + (room.canStart ? '' : 'disabled') + ' onclick="onlineStartMatch()">Rozpocznij grę</button>' : '') +
    '<button class="btn alt" onclick="onlineLeave()">Opuść pokój</button></div>' +
    (room.isHost && !room.canStart ? '<p class="note">Start będzie dostępny, gdy co najmniej dwie osoby będą połączone i gotowe.</p>' : '') +
    '</section>';
}

function onlinePlayingView(room) {
  const q = onlineState.question;
  if (q) {
    return '<section class="panel"><div class="eyebrow">RUNDA ' + (q.index + 1) + ' / ' + q.total + '</div>' +
      '<div class="question">' + esc(q.prompt) + '</div><div class="answers">' +
      q.choices.map((choice, index) => '<button class="answer" ' + (q.answered ? 'disabled' : '') +
        ' onclick="onlineSubmitAnswer(' + index + ')">' + esc(choice) + '</button>').join('') +
      '</div><p class="note">' + (q.answered ? 'Odpowiedź wysłana. Czekamy na pozostałych graczy.' :
        'Wybierz odpowiedź. Punktację oblicza serwer.') + '</p><p class="note">Odpowiedzi: ' +
        onlineState.progress.answered + ' / ' + onlineState.progress.total + '</p></section>';
  }
  if (onlineState.result) {
    const result = onlineState.result;
    return '<section class="panel"><div class="eyebrow">WYNIK RUNDY ' + (result.index + 1) + '</div>' +
      '<h2>Poprawna odpowiedź: ' + esc(result.correctAnswer || '—') + '</h2>' +
      '<p>' + esc(result.explanation) + '</p><p class="note">Za chwilę rozpocznie się kolejna runda.</p>' +
      '<h3>Aktualna tabela</h3>' + onlineLeaderboardView(result.leaderboard || []) + '</section>';
  }
  return '<section class="panel"><h2>Przygotowanie rundy…</h2><p class="note">Serwer synchronizuje pytanie dla wszystkich uczestników.</p></section>';
}

function onlineLeaderboardView(board) {
  return '<div class="online-players">' + board.map((player, index) =>
    '<div class="online-player"><b>' + (index + 1) + '. ' + esc(player.name) +
    '</b><strong>' + player.score + ' pkt</strong></div>'
  ).join('') + '</div>';
}

function onlineFinishedView() {
  return '<section class="panel"><div class="emoji">🏆</div><h2>Turniej zakończony</h2>' +
    '<p class="note">Wyniki zostały obliczone przez serwer.</p>' +
    onlineLeaderboardView(onlineState.leaderboard || []) +
    '<div class="row"><button class="btn" onclick="onlineLeave()">Zamknij pokój</button><button class="btn alt" onclick="go(\'world\')">Wróć do świata</button></div></section>';
}

function onlineView() {
  const saved = onlineStoredSession();
  const statusText = onlineState.status === 'connected' ? 'Połączono' :
    onlineState.status === 'connecting' ? 'Łączenie…' : 'Rozłączono';
  let html = head('Świat Online', 'POKOJE INTERNETOWE • WEBSOCKET');
  html += '<section class="panel"><div class="row" style="justify-content:space-between"><b>Połączenie z serwerem</b><span class="stat">' +
    statusText + '</span></div><label class="note" for="onlineUrl">Adres WebSocket</label><input class="field" id="onlineUrl" value="' +
    esc(onlineState.url || (saved && saved.url) || onlineDefaultUrl()) + '" placeholder="wss://twoj-serwer.example/ws">' +
    '<label class="note" for="onlineName">Nazwa gracza</label><input class="field" id="onlineName" maxlength="24" value="' +
    esc((saved && saved.name) || profile.name || 'Gracz') + '">' + onlineAccountView();
  if (onlineState.error) html += '<p class="online-error" role="alert">' + esc(onlineState.error) + '</p>';
  if (onlineState.room) {
    const room = onlineState.room;
    if (room.status === 'lobby') html += onlineLobbyView(room);
    else if (room.status === 'playing') html += onlinePlayingView(room);
    else if (room.status === 'finished') html += onlineFinishedView();
    if (onlineState.status === 'disconnected' && saved && saved.token) {
      html += '<button class="btn" onclick="onlineResume()">Połącz ponownie</button>';
    }
    if (room.status !== 'finished') html += '<button class="btn alt" onclick="onlineLeave()">Opuść pokój</button>';
  } else {
    html += '<div class="row"><button class="btn" onclick="onlineHost()">Utwórz pokój</button></div>' +
      '<label class="note" for="onlineCode">Kod zaproszenia</label><input class="field" id="onlineCode" maxlength="6" placeholder="ABC234" autocapitalize="characters">' +
      '<button class="btn alt" onclick="onlineJoin()">Dołącz do pokoju</button>';
    if (saved && saved.roomCode && saved.token) {
      html += '<button class="btn alt" onclick="onlineResume()">Wznów ostatni pokój (' + esc(saved.roomCode) + ')</button>';
    }
  }
  html += '<p class="note">Serwer obsługuje konta graczy, profile gości i pokoje multiplayer. Konta wymagają konfiguracji HTTPS/WSS oraz trwałego wolumenu danych serwera.</p></section>';
  return html;
}
