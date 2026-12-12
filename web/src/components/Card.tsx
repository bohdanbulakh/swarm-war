import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cx } from '../lib/cx';

const widths = {
  narrow: 'w-[min(420px,100%)]',
  medium: 'w-[min(460px,100%)]',
  wide: 'w-[min(620px,100%)]',
};

type CardProps = {
  size?: keyof typeof widths;
  className?: string;
  children: ReactNode;
} & (({ as?: 'div' } & ComponentPropsWithoutRef<'div'>) | ({ as: 'form' } & ComponentPropsWithoutRef<'form'>));

/** The cream card every screen sits on; as a form its fields stack with a gap. */
export default function Card({ size = 'medium', className, as = 'div', children, ...props }: CardProps) {
  const classes = cx(
    'relative rounded-3xl bg-card px-[30px] pt-[30px] pb-[26px] shadow-[0_6px_0_var(--color-card-edge),0_14px_40px_rgba(0,0,0,.32)]',
    'max-[420px]:rounded-[20px] max-[420px]:px-[18px] max-[420px]:pt-[26px] max-[420px]:pb-[22px]',
    widths[size],
    as === 'form' && 'grid gap-3',
    className,
  );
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
