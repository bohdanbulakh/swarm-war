// The site around the game: home, sign-in, leaderboard and the online mode (queue, rooms, countdown, result).
// The game itself is the Unity build in /game/, shown in an <iframe>. The site keeps the WebSocket to the server
// and passes the battle to the game with postMessage (see Assets/WebGLTemplates/SwarmWar/index.html).

const texts = {
  uk: {
    title: 'Війна роїв',
    tagline: 'Захоплюйте вулики потоками бджіл. Грайте з ботами на 8 рівнях або з живими суперниками онлайн.',
    playBot: 'Гра з ботом', playOnline: 'Онлайн', leaders: 'Таблиця лідерів', back: 'Назад',
    login: 'Вхід', register: 'Реєстрація', name: 'Ім’я', password: 'Пароль',
    nameHint: '3–20 символів: літери, цифри, _ або -. Пароль — від 6 символів.',
    signIn: 'Увійти', signUp: 'Зареєструватися', logout: 'Вийти', signedInAs: 'Ви увійшли як',
    signInToPlay: 'Увійдіть, щоб грати з людьми й потрапити в таблицю лідерів.',
    player: 'Гравець', rating: 'Рейтинг', winsLosses: 'Перемоги / поразки',
    leadersEmpty: 'Поки що ніхто не зіграв рейтингового бою. Будьте першим!',
    random: 'Випадковий суперник', randomHint: 'рейтинговий бій', friend: 'Грати з другом', friendHint: 'за посиланням, без рейтингу',
    codePlaceholder: 'Код кімнати', join: 'Увійти',
    searching: 'Шукаємо суперника…', searchingHint: 'Щойно хтось знайдеться, ви потрапите в кімнату.', cancel: 'Скасувати',
    roomRated: 'Рейтинговий бій', roomRematch: 'Реванш без рейтингу', roomFriend: 'Гра з другом',
    inviteHint: 'Надішліть посилання другові — щойно він зайде, натисніть «Почати».', copy: 'Копіювати', copied: 'Посилання скопійовано', share: 'Поділитися', code: 'Код',
    waitingPlayer: 'чекаємо гравця…', you: 'ви', loading: 'завантажує гру…', ready: 'готовий', notReady: 'не готовий', away: 'зв’язок втрачено…',
    start: 'Почати', cancelStart: 'Я не готовий', leave: 'Вийти',
    statusAlone: 'Чекаємо на другого гравця.', statusLoading: 'Гра завантажується… {0}%', statusPress: 'Натисніть «Почати», коли будете готові.',
    statusWaitOther: 'Чекаємо, поки суперник натисне «Почати».', statusOtherLoading: 'Суперник ще завантажує гру.',
    win: 'Перемога!', loss: 'Поразка', draw: 'Нічия',
    reason_conquest: 'Усі вулики суперника захоплено.', reason_time: 'Час вийшов: перемагає той, у кого більше бджіл.',
    reason_surrender: 'Гравець здався.', reason_left: 'Гравець покинув бій.',
    rematch: 'Реванш', unrated: 'Бій без рейтингу', toSite: 'На головну',
    opponentLeft: 'Суперник вийшов із кімнати.', roomNotFound: 'Кімнату не знайдено. Перевірте код.', roomFull: 'У кімнаті вже двоє гравців.',
    replaced: 'Гру відкрито в іншій вкладці.', offline: 'Немає зв’язку з сервером, пробуємо ще раз…',
    nameTaken: 'Це ім’я вже зайняте.', badName: 'Ім’я: 3–20 символів, літери, цифри, _ або -.', badPassword: 'Пароль має бути від 6 символів.',
    wrongCredentials: 'Неправильне ім’я або пароль.', tooManyAttempts: 'Забагато спроб. Спробуйте за кілька хвилин.', serverError: 'Сервер недоступний. Спробуйте пізніше.',
    gameFailed: 'Гру не вдалося завантажити. Оновіть сторінку.', vs: 'проти', language: 'English',
  },
  en: {
    title: 'Swarm War',
    tagline: 'Capture hives with streams of bees. Play 8 levels against bots, or real opponents online.',
    playBot: 'Play vs bots', playOnline: 'Online', leaders: 'Leaderboard', back: 'Back',
    login: 'Sign in', register: 'Sign up', name: 'Name', password: 'Password',
    nameHint: '3–20 characters: letters, digits, _ or -. Password: 6 characters or more.',
    signIn: 'Sign in', signUp: 'Create account', logout: 'Sign out', signedInAs: 'Signed in as',
    signInToPlay: 'Sign in to play people and get on the leaderboard.',
    player: 'Player', rating: 'Rating', winsLosses: 'Wins / losses',
    leadersEmpty: 'Nobody has played a rated battle yet. Be the first!',
    random: 'Random opponent', randomHint: 'rated battle', friend: 'Play a friend', friendHint: 'by link, unrated',
    codePlaceholder: 'Room code', join: 'Join',
    searching: 'Looking for an opponent…', searchingHint: 'As soon as someone turns up, you go to the room.', cancel: 'Cancel',
    roomRated: 'Rated battle', roomRematch: 'Unrated rematch', roomFriend: 'Game with a friend',
    inviteHint: 'Send the link to a friend; once they are in, press “Start”.', copy: 'Copy', copied: 'Link copied', share: 'Share', code: 'Code',
    waitingPlayer: 'waiting for a player…', you: 'you', loading: 'loading the game…', ready: 'ready', notReady: 'not ready', away: 'connection lost…',
    start: 'Start', cancelStart: 'Not ready', leave: 'Leave',
    statusAlone: 'Waiting for the second player.', statusLoading: 'The game is loading… {0}%', statusPress: 'Press “Start” when you are ready.',
    statusWaitOther: 'Waiting for the opponent to press “Start”.', statusOtherLoading: 'The opponent is still loading the game.',
    win: 'Victory!', loss: 'Defeat', draw: 'Draw',
    reason_conquest: 'Every enemy hive is captured.', reason_time: 'Time is up: the side with more bees wins.',
    reason_surrender: 'A player surrendered.', reason_left: 'A player left the battle.',
    rematch: 'Rematch', unrated: 'Unrated battle', toSite: 'Home',
    opponentLeft: 'The opponent left the room.', roomNotFound: 'Room not found. Check the code.', roomFull: 'The room already has two players.',
    replaced: 'The game is open in another tab.', offline: 'No connection to the server, retrying…',
    nameTaken: 'This name is taken.', badName: 'Name: 3–20 characters, letters, digits, _ or -.', badPassword: 'The password needs 6 characters or more.',
    wrongCredentials: 'Wrong name or password.', tooManyAttempts: 'Too many attempts. Try again in a few minutes.', serverError: 'The server is unavailable. Try again later.',
    gameFailed: 'The game could not load. Reload the page.', vs: 'vs', language: 'Українська',
  },
};

let lang = localStorage.getItem('lang') ?? (/^uk\b/i.test(navigator.language) ? 'uk' : 'en');
const t = (key, ...args) => (texts[lang][key] ?? key).replace(/\{(\d)\}/g, (_, i) => args[i]);
const $ = (selector) => document.querySelector(selector);

// ---------- account ----------
const auth = {
  token: localStorage.getItem('token'),
  user: null,
  save(session) {
    this.token = session.token;
    this.user = session.user;
    localStorage.setItem('token', session.token);
  },
  clear() {
    this.token = null;
    this.user = null;
    localStorage.removeItem('token');
    online.close();
  },
};

async function api(path, options = {}) {
  const headers = { 'content-type': 'application/json' };
  if (auth.token) headers.authorization = `Bearer ${auth.token}`;
  let response;
  try {
    response = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error('serverError');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.code ?? (response.status >= 500 ? 'serverError' : 'unknown'));
  return body;
}

async function loadUser() {
  if (!auth.token) return;
  try {
    auth.user = await api('/me');
  } catch (error) {
    if (error.message !== 'serverError') auth.clear();
  }
}

// ---------- the game frame ----------
const game = {
  frame: $('#game'),
  mode: null, // 'bot' | 'online'
  loaded: false,
  progress: 0,
  failed: false,
  open(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.loaded = false;
    this.progress = 0;
    this.failed = false;
    const params = new URLSearchParams({ embed: '1', lang });
    if (mode === 'online') params.set('online', '1');
    this.frame.src = `/game/?${params}`;
    this.frame.hidden = false;
  },
  close() {
    this.mode = null;
    this.loaded = false;
    this.frame.hidden = true;
    this.frame.src = 'about:blank';
  },
  post(type, data = {}) {
    if (this.loaded) this.frame.contentWindow.postMessage({ target: 'swarm-game', type, ...data }, location.origin);
  },
};

window.addEventListener('message', (event) => {
  if (event.origin !== location.origin || event.source !== game.frame.contentWindow || event.data?.source !== 'swarm-game') return;
  const message = event.data;
  switch (message.type) {
    case 'progress':
      game.progress = message.value;
      if (route.name === 'room') renderRoom();
      break;
    case 'loaded':
      game.loaded = true;
      game.progress = 1;
      if (game.mode === 'online') {
        online.sendLoaded();
        online.resumeInGame();
      }
      if (route.name === 'room') renderRoom();
      break;
    case 'failed':
      game.failed = true;
      showToast(t('gameFailed'));
      break;
    case 'action':
      online.send('action', message.action);
      break;
    case 'surrender':
      online.send('surrender');
      break;
    case 'exit':
      location.hash = '#/';
      break;
  }
});

// ---------- the connection to the server ----------
const online = {
  socket: null,
  authed: false,
  wanted: false, // keep the connection (and reconnect) while the player is in the online part
  retry: 0,
  queue: [], // messages waiting for the connection
  room: null,
  battle: null, // { map, you } while a countdown or a battle goes on
  result: null,
  snapshot: null, // the latest battle state
  loadedSent: false,

  connect() {
    this.wanted = true;
    if (this.socket || !auth.token) return;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.socket = socket;
    socket.onopen = () => socket.send(JSON.stringify({ event: 'auth', data: { token: auth.token } }));
    socket.onmessage = (event) => {
      const { event: name, data } = JSON.parse(event.data);
      this.handle(name, data);
    };
    socket.onclose = (event) => {
      this.socket = null;
      this.authed = false;
      this.loadedSent = false;
      if (event.code === 4002) return; // another tab took over
      if (event.code === 4001) {
        auth.clear();
        return go('#/login');
      }
      if (!this.wanted) return;
      showToast(t('offline'));
      setTimeout(() => this.connect(), Math.min(10000, 1000 * 2 ** this.retry++));
    };
  },

  close() {
    this.wanted = false;
    this.queue = [];
    this.room = null;
    this.battle = null;
    this.socket?.close();
  },

  send(event, data = {}) {
    if (this.authed) this.socket.send(JSON.stringify({ event, data }));
    else {
      this.queue.push({ event, data });
      this.connect();
    }
  },

  /** The game frame (re)loaded while a battle is on, e.g. after a page reload: it catches up from the last state. */
  resumeInGame() {
    if (!this.battle || !this.snapshot) return;
    game.post('start', { map: this.battle.map, you: this.battle.you, snapshot: this.snapshot });
    if (this.result) game.post('end', { snapshot: this.result.snapshot, winner: this.result.winner, you: this.result.you });
  },

  sendLoaded() {
    if (this.room && game.loaded && !this.loadedSent) {
      this.loadedSent = true;
      this.send('loaded');
    }
  },

  handle(event, data) {
    switch (event) {
      case 'authed':
        this.authed = true;
        this.retry = 0;
        if (auth.user) Object.assign(auth.user, data);
        for (const message of this.queue.splice(0)) this.send(message.event, message.data);
        break;
      case 'queued':
        break;
      case 'room': {
        const first = this.room?.code !== data.code;
        this.room = data;
        if (first) this.loadedSent = false;
        const me = data.players[data.you - 1];
        if (me) auth.user.rating = me.rating;
        if (data.state === 'lobby' && this.battle && !this.result) this.battle = null;
        if (route.name !== 'room' || route.param !== data.code) go(`#/room/${data.code}`, true);
        else render();
        game.open('online');
        this.sendLoaded();
        break;
      }
      case 'countdown':
        this.result = null;
        this.battle = { map: data.map, you: data.you };
        game.post('prepare', { map: data.map, you: data.you });
        startCountdown(data.seconds);
        render();
        break;
      case 'countdownCancelled':
        this.battle = null;
        stopCountdown();
        game.post('reset');
        render();
        break;
      case 'start':
        stopCountdown();
        this.result = null;
        this.battle = { map: data.map, you: data.you };
        this.snapshot = data.snapshot;
        game.post('start', { map: data.map, you: data.you, snapshot: data.snapshot });
        render();
        break;
      case 'snapshot':
        this.snapshot = data;
        game.post('snapshot', { snapshot: data });
        break;
      case 'end':
        this.result = data;
        game.post('end', { snapshot: data.snapshot, winner: data.winner, you: data.you });
        render();
        break;
      case 'roomClosed':
        this.room = null;
        this.battle = null;
        this.result = null;
        showToast(t(data.reason));
        go('#/online', true);
        break;
      case 'error':
        if (data.code === 'replaced') {
          this.wanted = false;
          showToast(t('replaced'));
          go('#/', true);
        } else if (data.code === 'roomNotFound' || data.code === 'roomFull') {
          go('#/online', true);
          $('#online-error').textContent = t(data.code);
        }
        break;
    }
  },
};

// ---------- countdown and toasts ----------
let countdownTimer = null;
function startCountdown(seconds) {
  stopCountdown();
  const overlay = $('#countdown');
  const count = $('#count');
  const room = online.room;
  const names = room?.players.filter(Boolean).map((player) => player.name) ?? [];
  $('#countdown-names').textContent = names.join(` ${t('vs')} `);
  overlay.hidden = false;
  let left = seconds;
  const tick = () => {
    count.textContent = left;
    count.classList.remove('tick');
    void count.offsetWidth; // restart the animation
    count.classList.add('tick');
    if (--left > 0) countdownTimer = setTimeout(tick, 1000);
  };
  tick();
}

function stopCountdown() {
  clearTimeout(countdownTimer);
  $('#countdown').hidden = true;
}

let toastTimer = null;
function showToast(text) {
  const toast = $('#toast');
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3500);
}

// ---------- screens ----------
const route = { name: 'home', param: null };

function go(hash, replace = false) {
  if (replace) {
    history.replaceState(null, '', hash);
    onRoute();
  } else if (location.hash !== hash) location.hash = hash; // onRoute runs on hashchange
  else onRoute();
}

function parseRoute() {
  const [, name = '', param = null] = location.hash.match(/^#\/([a-z]*)\/?([^/]*)?/) ?? [];
  return { name: name || 'home', param: param ? decodeURIComponent(param) : null };
}

function onRoute() {
  const previous = route.name;
  Object.assign(route, parseRoute());
  const needsAccount = ['online', 'queue', 'room'];
  if (needsAccount.includes(route.name) && !auth.user) {
    sessionStorage.setItem('afterLogin', location.hash);
    return go('#/login', true);
  }

  // Leaving the online part ends the room and the queue
  if (!['online', 'queue', 'room'].includes(route.name) && online.wanted) {
    if (online.room || previous === 'queue') online.send('leave');
    online.close();
    if (game.mode === 'online') game.close();
  }
  if (route.name === 'bot') game.open('bot');
  else if (game.mode === 'bot') game.close();

  if (route.name === 'room' && route.param && online.room?.code !== route.param) online.send('joinRoom', { code: route.param });
  if (['online', 'queue', 'room'].includes(route.name)) online.connect();
  render();
}

function render() {
  const inBattle = route.name === 'room' && (online.battle || online.result);
  const inGame = route.name === 'bot' || inBattle;
  document.body.classList.toggle('in-game', Boolean(inGame));
  document.body.classList.toggle('game-behind', route.name === 'room' && !inBattle);
  $('#game-home').hidden = route.name !== 'bot';
  $('#result').hidden = !(route.name === 'room' && online.result);
  if (route.name !== 'room') stopCountdown();

  const screenName = { login: 'auth', register: 'auth' }[route.name] ?? route.name;
  for (const screen of document.querySelectorAll('.screen')) screen.classList.toggle('active', screen.dataset.screen === screenName);

  if (screenName === 'home') renderHome();
  if (screenName === 'auth') renderAuth();
  if (screenName === 'leaders') renderLeaders();
  if (screenName === 'online') renderOnline();
  if (screenName === 'room') renderRoom();
  if (online.result) renderResult();
}

function applyTexts() {
  document.documentElement.lang = lang;
  document.title = t('title');
  for (const element of document.querySelectorAll('[data-t]')) element.textContent = t(element.dataset.t);
  for (const element of document.querySelectorAll('[data-t-placeholder]')) element.placeholder = t(element.dataset.tPlaceholder);
  for (const element of document.querySelectorAll('[data-t-title]')) element.title = t(element.dataset.tTitle);
  $('#lang-button').textContent = t('language');
}

function renderHome() {
  const account = $('#account');
  account.replaceChildren();
  if (auth.user) {
    account.append(whoCard(auth.user));
    const out = el('button', t('logout'), 'linklike');
    out.onclick = () => {
      auth.clear();
      render();
    };
    account.append(out);
  } else {
    const link = el('a', t('signIn'), 'linklike');
    link.href = '#/login';
    account.append(link);
  }
}

function renderAuth() {
  const mode = route.name;
  for (const tab of document.querySelectorAll('.tabs button')) {
    tab.setAttribute('aria-selected', String(tab.dataset.mode === mode));
  }
  $('#auth-submit').textContent = t(mode === 'login' ? 'signIn' : 'signUp');
  $('#auth-hint').textContent = mode === 'register' ? t('nameHint') : sessionStorage.getItem('afterLogin') ? t('signInToPlay') : '';
  $('#auth-form').password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
}

async function renderLeaders() {
  const body = $('#leaders-body');
  try {
    const rows = await api('/leaderboard?limit=50');
    body.replaceChildren(
      ...rows.map((row, index) => {
        const tr = el('tr');
        if (row.id === auth.user?.id) tr.className = 'me';
        tr.append(el('td', String(index + 1)), el('td', row.name), el('td', String(row.rating)), el('td', `${row.wins} / ${row.losses}`));
        return tr;
      }),
    );
    $('#leaders-empty').hidden = rows.length > 0;
  } catch {
    body.replaceChildren();
    $('#leaders-empty').hidden = false;
    $('#leaders-empty').textContent = t('serverError');
  }
}

function renderOnline() {
  $('#online-who').replaceChildren(...(auth.user ? [whoCard(auth.user)] : []));
}

/** The signed-in player: name on the left, rating on the right. */
function whoCard(user) {
  const who = el('div', '', 'who');
  const name = el('div', '', 'who-name');
  name.append(el('small', t('signedInAs')), el('b', user.name));
  const rating = el('div', '', 'who-rating');
  rating.append(el('small', t('rating')), el('b', String(user.rating)));
  who.append(name, rating);
  return who;
}

function renderRoom() {
  const room = online.room;
  if (!room) {
    $('#room-title').textContent = '…';
    $('#players').replaceChildren();
    $('#invite').hidden = true;
    $('#ready-button').hidden = true;
    $('#room-status').textContent = '';
    return;
  }
  const me = room.players[room.you - 1];
  const other = room.players[2 - room.you];
  $('#room-title').textContent = t(room.rated ? 'roomRated' : room.fromQueue ? 'roomRematch' : 'roomFriend');

  const invite = !room.fromQueue && !other;
  $('#invite').hidden = !invite;
  if (invite) {
    $('#invite-link').value = `${location.origin}/#/room/${room.code}`;
    $('#room-code').textContent = room.code;
    $('#share-link').textContent = navigator.share && matchMedia('(pointer: coarse)').matches ? t('share') : t('copy');
  }

  const colors = ['', 'var(--player1)', 'var(--player2)'];
  $('#players').replaceChildren(
    ...room.players.map((player, index) => {
      const li = el('li');
      if (!player) {
        li.className = 'empty';
        li.append(el('span'), el('span', t('waitingPlayer')), el('span'));
        return li;
      }
      const dot = el('span', '', 'dot');
      dot.style.background = colors[index + 1];
      const name = el('span', player.name, 'name');
      name.append(el('small', String(player.rating)));
      if (index + 1 === room.you) name.append(el('span', t('you'), 'you-tag'));
      const state = !player.connected ? t('away') : !player.loaded ? t('loading') : player.ready ? t('ready') : t('notReady');
      li.append(dot, name, el('span', state, `state${player.ready && player.connected ? ' ok' : ''}`));
      return li;
    }),
  );

  const button = $('#ready-button');
  button.hidden = false;
  button.disabled = !other || !game.loaded || room.state === 'playing';
  button.textContent = me?.ready ? t('cancelStart') : t('start');
  button.classList.toggle('ready', Boolean(me?.ready));

  let status = t('statusPress');
  if (!other) status = t('statusAlone');
  else if (!game.loaded) status = t('statusLoading', Math.round(game.progress * 100));
  else if (!other.loaded) status = t('statusOtherLoading');
  else if (me?.ready) status = t('statusWaitOther');
  $('#room-status').textContent = status;
}

function renderResult() {
  const result = online.result;
  const outcome = result.winner === 0 ? 'draw' : result.winner === result.you ? 'win' : 'loss';
  $('#result-title').textContent = t(outcome);
  $('#result-reason').textContent = t(`reason_${result.reason}`);
  const rating = $('#result-rating');
  if (result.rated) {
    const mine = result.ratings.find((entry) => entry.side === result.you);
    const change = mine.after - mine.before;
    rating.textContent = `${mine.after} (${change >= 0 ? '+' : ''}${change})`;
    rating.className = `rating-change ${change > 0 ? 'up' : change < 0 ? 'down' : ''}`;
  } else {
    rating.textContent = t('unrated');
    rating.className = 'rating-change muted';
  }
  $('#rematch').hidden = !online.room?.players[2 - online.room.you];
}

function el(tag, text = '', className = '') {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// ---------- controls ----------
function bindControls() {
  const languageBox = el('div', '', 'lang');
  const languageButton = el('button', '', 'button');
  languageButton.id = 'lang-button';
  languageButton.onclick = () => {
    lang = lang === 'uk' ? 'en' : 'uk';
    localStorage.setItem('lang', lang);
    applyTexts();
    render();
  };
  languageBox.append(languageButton);
  document.body.append(languageBox);

  for (const tab of document.querySelectorAll('.tabs button')) tab.onclick = () => go(`#/${tab.dataset.mode}`, true);

  $('#auth-form').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.target;
    const submit = $('#auth-submit');
    $('#auth-error').textContent = '';
    submit.disabled = true;
    try {
      const session = await api(`/auth/${route.name}`, {
        method: 'POST',
        body: JSON.stringify({ name: form.name.value.trim(), password: form.password.value }),
      });
      auth.save(session);
      form.reset();
      const next = sessionStorage.getItem('afterLogin') ?? '#/';
      sessionStorage.removeItem('afterLogin');
      go(next, true);
    } catch (error) {
      $('#auth-error').textContent = t(texts[lang][error.message] ? error.message : 'serverError');
    } finally {
      submit.disabled = false;
    }
  };

  $('#find-random').onclick = () => {
    $('#online-error').textContent = '';
    online.send('queue');
    go('#/queue');
  };
  $('#cancel-queue').onclick = () => {
    online.send('leave');
    go('#/online', true);
  };
  $('#create-room').onclick = () => {
    $('#online-error').textContent = '';
    online.send('createRoom');
  };
  $('#join-form').onsubmit = (event) => {
    event.preventDefault();
    const code = event.target.code.value.trim().toUpperCase();
    $('#online-error').textContent = '';
    if (!/^[A-Z0-9]{6}$/.test(code)) return ($('#online-error').textContent = t('roomNotFound'));
    online.send('joinRoom', { code });
  };

  $('#share-link').onclick = async () => {
    const link = $('#invite-link').value;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ title: t('title'), url: link });
      } catch {
        /* the share sheet was closed: copy instead */
      }
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      $('#invite-link').select();
      document.execCommand('copy');
    }
    showToast(t('copied'));
  };
  $('#invite-link').onfocus = (event) => event.target.select();

  $('#ready-button').onclick = () => {
    const room = online.room;
    if (room) online.send('ready', { ready: !room.players[room.you - 1]?.ready });
  };
  const leave = () => {
    online.send('leave');
    online.room = null;
    online.battle = null;
    online.result = null;
    game.post('reset');
    go('#/online', true);
  };
  $('#leave-room').onclick = leave;
  $('#result-leave').onclick = leave;
  $('#rematch').onclick = () => {
    online.result = null;
    online.battle = null;
    game.post('reset');
    online.send('ready', { ready: true });
    render();
  };
  $('#game-home').onclick = () => go('#/');
}

window.addEventListener('hashchange', onRoute);

bindControls();
applyTexts();
await loadUser();
onRoute();
