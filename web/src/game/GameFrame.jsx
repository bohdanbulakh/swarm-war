import { useStore } from '../lib/store.js';
import { attachFrame, game } from '../services/game.js';

/** The Unity build; the site's screens lie over it. */
export default function GameFrame() {
  const { mode, src } = useStore(game);
  return <iframe ref={attachFrame} className="game-frame" title="Swarm War" hidden={!mode} src={src} allow="fullscreen; autoplay" />;
}
