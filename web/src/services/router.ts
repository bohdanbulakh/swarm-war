import { createStore } from '../lib/store';

/** The site's pages: #/ is home, the rest are #/<page>, the room with its code (#/room/ABC123). */
export enum Page {
  HOME = 'home',
  LOGIN = 'login',
  REGISTER = 'register',
  LEADERS = 'leaders',
  ONLINE = 'online',
  QUEUE = 'queue',
  ROOM = 'room',
  BOT = 'bot', // the game against bots, without the site's screens
}

export interface Route {
  name: Page;
  param: string | null;
}

const pages = new Set<string>(Object.values(Page));

export const route = createStore<Route>({ name: Page.HOME, param: null });

let handler: (previous: Page) => void = () => {};

/** The function that runs on every route change (services/navigation.ts), with the previous route's name. */
export function onRouteChange(fn: (previous: Page) => void): void {
  handler = fn;
}

function parse(): Route {
  const [, name = '', param = ''] = location.hash.match(/^#\/([a-z]*)\/?([^/]*)?/) ?? [];
  // an unknown address shows the home page
  return { name: pages.has(name) ? (name as Page) : Page.HOME, param: param ? decodeURIComponent(param) : null };
}

export function update(): void {
  const previous = route.get().name;
  route.set(parse());
  handler(previous);
}

export function go(hash: string, replace = false): void {
  if (replace) {
    history.replaceState(null, '', hash);
    update();
  } else if (location.hash !== hash) location.hash = hash; // update() runs on hashchange
  else update();
}

window.addEventListener('hashchange', update);
