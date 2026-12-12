import { createStore } from '../lib/store';

export interface Route {
  name: string;
  param: string | null;
}

/** Hash routes: #/, #/login, #/room/ABC123 … */
export const route = createStore<Route>({ name: 'home', param: null });

let handler: (previous: string) => void = () => {};

/** The function that runs on every route change (services/navigation.ts), with the previous route's name. */
export function onRouteChange(fn: (previous: string) => void): void {
  handler = fn;
}

function parse(): Route {
  const [, name = '', param = ''] = location.hash.match(/^#\/([a-z]*)\/?([^/]*)?/) ?? [];
  return { name: name || 'home', param: param ? decodeURIComponent(param) : null };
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
