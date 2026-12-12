import type { ComponentPropsWithRef } from 'react';
import { cx } from '../lib/cx';

const sizes = {
  normal: 'min-h-12 text-[17px]',
  small: 'min-h-10 text-[14px]',
};

type TextInputProps = Omit<ComponentPropsWithRef<'input'>, 'size'> & { size?: keyof typeof sizes };

export default function TextInput({ size = 'normal', className, ...props }: TextInputProps) {
  return (
    <input
      className={cx(
        'w-full rounded-xl border-0 bg-paper px-3.5 py-2.5 text-ink shadow-[inset_0_0_0_2px_var(--color-field-edge)]',
        'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent',
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
