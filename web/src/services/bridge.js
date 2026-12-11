import { t } from '../i18n/i18n.js';
import { frameWindow, game } from './game.js';
import { resumeInGame, send, sendLoaded } from './online.js';
import { go } from './router.js';
import { showToast } from './toast.js';

/** Messages from the game frame (Assets/Plugins/WebGL/SwarmBridge.jslib and the WebGL template's loader). */
function onMessage(event) {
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

export function listenToGame() {
  window.addEventListener('message', onMessage);
}
