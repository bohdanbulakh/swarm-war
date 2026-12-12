import { useEffect, useState } from 'react';
import { useT } from '../i18n/i18n';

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
    <div className="overlay">
      {/* a new key restarts the pop animation on every number */}
      <div className="count tick" key={left}>
        {left}
      </div>
      <p className="countdown-names">{names.join(` ${t('vs')} `)}</p>
    </div>
  );
}
