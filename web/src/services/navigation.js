import { auth } from './auth.js';
import { closeGame, game, openGame } from './game.js';
import { close, connect, isConnectionWanted, online, send } from './online.js';
import { go, onRouteChange, route, update } from './router.js';

const ONLINE_ROUTES = ['online', 'queue', 'room'];

/** What a route change starts or ends: the sign-in guard, the connection, the room and the game frame. */
function onRoute(previous) {
  const { name, param } = route.get();
  if (ONLINE_ROUTES.includes(name) && !auth.get().user) {
    sessionStorage.setItem('afterLogin', location.hash);
    return go('#/login', true);
  }

  // Leaving the online part ends the room and the queue
  if (!ONLINE_ROUTES.includes(name) && isConnectionWanted()) {
    if (online.get().room || previous === 'queue') send('leave');
    close();
    if (game.get().mode === 'online') closeGame();
  }
  if (name === 'bot') openGame('bot');
  else if (game.get().mode === 'bot') closeGame();

  if (name === 'room' && param && online.get().room?.code !== param) send('joinRoom', { code: param });
  if (ONLINE_ROUTES.includes(name)) connect();
}

export function startNavigation() {
  onRouteChange(onRoute);
  update();
}
