import { auth } from './auth';
import { closeGame, game, openGame } from './game';
import { close, connect, isConnectionWanted, online, send } from './online';
import { go, onRouteChange, route, update } from './router';

const ONLINE_ROUTES = ['online', 'queue', 'room'];

/** What a route change starts or ends: the sign-in guard, the connection, the room and the game frame. */
function onRoute(previous: string): void {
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

export function startNavigation(): void {
  onRouteChange(onRoute);
  update();
}
