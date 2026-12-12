import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type CardProps = {
  size?: 'narrow' | 'wide';
  className?: string;
  children: ReactNode;
} & (({ as?: 'div' } & ComponentPropsWithoutRef<'div'>) | ({ as: 'form' } & ComponentPropsWithoutRef<'form'>));

/** The cream card every screen sits on. size: narrow | wide (default: medium). */
export default function Card({ size, className = '', as = 'div', children, ...props }: CardProps) {
  const classes = ['card', size, className].filter(Boolean).join(' ');
  if (as === 'form') {
    return (
      <form className={classes} {...(props as ComponentPropsWithoutRef<'form'>)}>
        {children}
      </form>
    );
  }
  return (
    <div className={classes} {...(props as ComponentPropsWithoutRef<'div'>)}>
      {children}
    </div>
  );
}
