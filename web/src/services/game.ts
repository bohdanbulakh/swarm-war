import { currentLang } from '../i18n/i18n';
import { createStore } from '../lib/store';

export type GameMode = 'bot' | 'online';

/**
 * The Unity build in /game/, shown in an <iframe> (game/GameFrame.tsx). Messages go to it with postMessage;
 * its own messages are handled in services/bridge.ts (see Assets/WebGLTemplates/SwarmWar/index.html).
 */
export const game = createStore<{ mode: GameMode | null; src: string; loaded: boolean; progress: number; failed: boolean }>({
  mode: null,
  src: 'about:blank',
  loaded: false,
  progress: 0,
  failed: false,
});

let frame: HTMLIFrameElement | null = null;
export const attachFrame = (element: HTMLIFrameElement | null): void => {
  frame = element;
};
export const frameWindow = (): Window | null => frame?.contentWindow ?? null;

export function openGame(mode: GameMode): void {
  if (game.get().mode === mode) return;
  const params = new URLSearchParams({ embed: '1', lang: currentLang() });
  if (mode === 'online') params.set('online', '1');
  game.set({ mode, src: `/game/?${params}`, loaded: false, progress: 0, failed: false });
}

export function closeGame(): void {
  game.set({ mode: null, src: 'about:blank', loaded: false });
}

/** prepare, start, snapshot, end or reset (Assets/Scripts/Game/Online/BridgeMessage.cs) */
export type GameCommand = 'prepare' | 'start' | 'snapshot' | 'end' | 'reset';

export function postToGame(type: GameCommand, data: Record<string, unknown> = {}): void {
  if (game.get().loaded) frameWindow()?.postMessage({ target: 'swarm-game', type, ...data }, location.origin);
}
