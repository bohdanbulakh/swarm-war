import { useStore } from '../lib/store';
import { cx } from '../lib/cx';
import { attachFrame, game } from '../services/game';

/** The Unity build; the site's screens lie over it. In a room it loads unseen behind the lobby card. */
export default function GameFrame({ behind }: { behind: boolean }) {
  const { mode, src } = useStore(game);
  return (
    <iframe
      ref={attachFrame}
      className={cx('fixed inset-0 block size-full border-0 bg-bg', behind && 'invisible')}
      title="Swarm War"
      hidden={!mode}
      src={src}
      allow="fullscreen; autoplay"
    />
  );
}
