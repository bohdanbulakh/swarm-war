import { useEffect, useState } from 'react';
import { useT } from '../i18n/i18n';
import Overlay from './Overlay';

/** 3, 2, 1 over the game before a battle; the server starts the battle itself when it ends. */
export default function CountdownOverlay({ seconds, names }: { seconds: number; names: string[] }) {
  const t = useT();
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (left <= 1) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  return (
    <Overlay>
      {/* a new key restarts the pop animation on every number */}
      <div
        key={left}
        className="animate-pop text-[length:min(42vw,220px)] leading-none font-black text-honey [text-shadow:0_8px_0_var(--color-honey-edge),0_16px_50px_rgba(0,0,0,.6)] motion-reduce:animate-none"
      >
        {left}
      </div>
      <p className="mb-3.5 text-center text-[20px] leading-[1.45] font-bold text-card [text-shadow:0_2px_8px_rgba(0,0,0,.6)]">
        {names.join(` ${t('vs')} `)}
      </p>
    </Overlay>
  );
}
