import { t } from '../i18n/i18n';
import { GameEvent, type GameMessage } from '../types/protocol';
import { frameWindow, game, GameMode } from './game';
import { resumeInGame, send, sendLoaded } from './online';
import { go } from './router';
import { showToast } from './toast';

/** Messages from the game frame (Assets/Plugins/WebGL/SwarmBridge.jslib and the WebGL template's loader). */
function onMessage(event: MessageEvent<GameMessage | undefined>): void {
  if (event.origin !== location.origin || event.source !== frameWindow() || event.data?.source !== 'swarm-game') return;
  const message = event.data;
  switch (message.type) {
    case GameEvent.Progress:
      game.set({ progress: message.value });
      break;
    case GameEvent.Loaded:
      game.set({ loaded: true, progress: 1 });
      if (game.get().mode === GameMode.Online) {
        sendLoaded();
        resumeInGame();
      }
      break;
    case GameEvent.Failed:
      game.set({ failed: true });
      showToast(t('gameFailed'));
      break;
    case GameEvent.Action:
      send('action', message.action);
      break;
    case GameEvent.Surrender:
      send('surrender');
      break;
    case GameEvent.Exit:
      go('#/');
      break;
  }
}

export function listenToGame(): void {
  window.addEventListener('message', onMessage);
}
