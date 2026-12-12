import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/** A layer over the game; a dimmed one also takes the clicks. */
export default function Overlay({ dim, children }: { dim?: boolean; children: ReactNode }) {
  return (
    <div
      className={cx(
        'fixed inset-0 z-6 grid place-items-center content-center p-4',
        dim ? 'pointer-events-auto bg-[rgba(20,22,14,.55)]' : 'pointer-events-none',
      )}
    >
      {children}
    </div>
  );
}
