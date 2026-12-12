import type { ReactNode } from 'react';

/** One of the site's screens, centred on the page; it rises in when it appears. */
export default function Screen({ children }: { children: ReactNode }) {
  return <section className="screen">{children}</section>;
}
