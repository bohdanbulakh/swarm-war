import { createStore } from '../lib/store.js';

/** Hash routes: #/, #/login, #/room/ABC123 … */
export const route = createStore({ name: 'home', param: null });

let handler = () => {};

/** The function that runs on every route change (services/navigation.js), with the previous route's name. */
export function onRouteChange(fn) {
  handler = fn;
}

function parse() {
  const [, name = '', param = null] = location.hash.match(/^#\/([a-z]*)\/?([^/]*)?/) ?? [];
  return { name: name || 'home', param: param ? decodeURIComponent(param) : null };
}

export function update() {
  const previous = route.get().name;
  route.set(parse());
  handler(previous);
}

export function go(hash, replace = false) {
  if (replace) {
    history.replaceState(null, '', hash);
    update();
  } else if (location.hash !== hash) location.hash = hash; // update() runs on hashchange
  else update();
}

window.addEventListener('hashchange', update);
