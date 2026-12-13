import { auth } from './auth';
import { closeGame, game, GameMode, openGame } from './game';
import { close, connect, isConnectionWanted, online, send } from './online';
import { go, onRouteChange, Page, route, update } from './router';

const ONLINE_PAGES = [Page.Online, Page.Queue, Page.Room];

/** What a route change starts or ends: the sign-in guard, the connection, the room and the game frame. */
function onRoute(previous: Page): void {
  const { name, param } = route.get();
  if (ONLINE_PAGES.includes(name) && !auth.get().user) {
    sessionStorage.setItem('afterLogin', location.hash);
    return go('#/login', true);
  }

  // Leaving the online part ends the room and the queue
  if (!ONLINE_PAGES.includes(name) && isConnectionWanted()) {
    if (online.get().room || previous === Page.Queue) send('leave');
    close();
    if (game.get().mode === GameMode.Online) closeGame();
  }
  if (name === Page.Bot) openGame(GameMode.Bot);
  else if (game.get().mode === GameMode.Bot) closeGame();

  if (name === Page.Room && param && online.get().room?.code !== param) send('joinRoom', { code: param });
  if (ONLINE_PAGES.includes(name)) connect();
}

export function startNavigation(): void {
  onRouteChange(onRoute);
  update();
}
