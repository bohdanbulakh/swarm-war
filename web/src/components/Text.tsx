import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

/** A screen's heading. */
export function Title({ children }: { children: ReactNode }) {
  return <h2 className="mt-1.5 mb-3.5 text-center text-[26px] font-extrabold">{children}</h2>;
}

/** A paragraph; muted is the brown of secondary text. */
export function Text({ muted, className, children }: { muted?: boolean; className?: string; children: ReactNode }) {
  return <p className={cx('mb-3.5 leading-[1.45]', muted && 'text-muted', className)}>{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 leading-[1.45] font-semibold text-red" role="alert">
      {children}
    </p>
  );
}

/** Buttons one under another. */
export function Stack({ children }: { children: ReactNode }) {
  return <div className="mt-[18px] mb-1.5 grid gap-3">{children}</div>;
}
