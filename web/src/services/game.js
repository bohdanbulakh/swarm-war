import { currentLang } from '../i18n/i18n.js';
import { createStore } from '../lib/store.js';

/**
 * The Unity build in /game/, shown in an <iframe> (components/GameFrame.jsx). Messages go to it with postMessage;
 * its own messages are handled in services/bridge.js (see Assets/WebGLTemplates/SwarmWar/index.html).
 */
export const game = createStore({
  mode: null, // 'bot' | 'online'
  src: 'about:blank',
  loaded: false,
  progress: 0,
  failed: false,
});

let frame = null;
export const attachFrame = (element) => (frame = element);
export const frameWindow = () => frame?.contentWindow ?? null;

export function openGame(mode) {
  if (game.get().mode === mode) return;
  const params = new URLSearchParams({ embed: '1', lang: currentLang() });
  if (mode === 'online') params.set('online', '1');
  game.set({ mode, src: `/game/?${params}`, loaded: false, progress: 0, failed: false });
}

export function closeGame() {
  game.set({ mode: null, src: 'about:blank', loaded: false });
}

export function postToGame(type, data = {}) {
  if (game.get().loaded) frameWindow()?.postMessage({ target: 'swarm-game', type, ...data }, location.origin);
}
