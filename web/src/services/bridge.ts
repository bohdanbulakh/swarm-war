import { t } from '../i18n/i18n';
import type { GameMessage } from '../types/protocol';
import { frameWindow, game } from './game';
import { resumeInGame, send, sendLoaded } from './online';
import { go } from './router';
import { showToast } from './toast';

/** Messages from the game frame (Assets/Plugins/WebGL/SwarmBridge.jslib and the WebGL template's loader). */
function onMessage(event: MessageEvent<GameMessage | undefined>): void {
  if (event.origin !== location.origin || event.source !== frameWindow() || event.data?.source !== 'swarm-game') return;
  const message = event.data;
  switch (message.type) {
    case 'progress':
      game.set({ progress: message.value });
      break;
    case 'loaded':
      game.set({ loaded: true, progress: 1 });
      if (game.get().mode === 'online') {
        sendLoaded();
        resumeInGame();
      }
      break;
    case 'failed':
      game.set({ failed: true });
      showToast(t('gameFailed'));
      break;
    case 'action':
      send('action', message.action);
      break;
    case 'surrender':
      send('surrender');
      break;
    case 'exit':
      go('#/');
      break;
  }
}

export function listenToGame(): void {
  window.addEventListener('message', onMessage);
}
