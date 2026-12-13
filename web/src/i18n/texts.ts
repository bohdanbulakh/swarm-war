// The site's texts in both languages; {0} is replaced by the first argument of t().

const uk = {
  title: 'Swarm War', // the name is not translated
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
  opponentLeft: 'Суперник вийшов із кімнати.', startTimeout: 'Бій не почався за хвилину, тож кімнату закрито. Станьте в чергу ще раз.', roomNotFound: 'Кімнату не знайдено. Перевірте код.', roomFull: 'У кімнаті вже двоє гравців.',
  replaced: 'Гру відкрито в іншій вкладці.', offline: 'Немає зв’язку з сервером, пробуємо ще раз…',
  nameTaken: 'Це ім’я вже зайняте.', badName: 'Ім’я: 3–20 символів, літери, цифри, _ або -.', badPassword: 'Пароль має бути від 6 символів.',
  wrongCredentials: 'Неправильне ім’я або пароль.', tooManyAttempts: 'Забагато спроб. Спробуйте за кілька хвилин.', serverError: 'Сервер недоступний. Спробуйте пізніше.',
  gameFailed: 'Гру не вдалося завантажити. Оновіть сторінку.', vs: 'проти', language: 'English',
};

const en: Record<TextKey, string> = {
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
  opponentLeft: 'The opponent left the room.', startTimeout: 'The battle did not start within a minute, so the room was closed. Join the queue again.', roomNotFound: 'Room not found. Check the code.', roomFull: 'The room already has two players.',
  replaced: 'The game is open in another tab.', offline: 'No connection to the server, retrying…',
  nameTaken: 'This name is taken.', badName: 'Name: 3–20 characters, letters, digits, _ or -.', badPassword: 'The password needs 6 characters or more.',
  wrongCredentials: 'Wrong name or password.', tooManyAttempts: 'Too many attempts. Try again in a few minutes.', serverError: 'The server is unavailable. Try again later.',
  gameFailed: 'The game could not load. Reload the page.', vs: 'vs', language: 'Українська',
};

export type TextKey = keyof typeof uk;
export enum Lang {
  UK = 'uk',
  EN = 'en',
}

export const texts: Record<Lang, Record<TextKey, string>> = { [Lang.UK]: uk, [Lang.EN]: en };
