import type { ComponentPropsWithoutRef } from 'react';
import { cx } from '../lib/cx';

export type ButtonVariant = 'plain' | 'primary' | 'ready';
export type ButtonSize = 'normal' | 'big' | 'small' | 'compact';

interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}

const base =
  'inline-flex flex-col items-center justify-center gap-0.5 rounded-[14px] border-0 font-bold text-ink no-underline ' +
  'cursor-pointer [-webkit-tap-highlight-color:transparent] [transition:transform_.08s_ease,box-shadow_.08s_ease,filter_.15s] ' +
  'hover:brightness-[1.04] active:translate-y-[3px] ' +
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'disabled:cursor-default disabled:opacity-50 disabled:translate-none disabled:filter-none ' +
  '[&_small]:text-[13px] [&_small]:font-semibold';

// Each look is a cushion: an inner rim and a lower edge that the button sinks into when pressed
const variants: Record<ButtonVariant, string> = {
  plain:
    'bg-field shadow-[inset_0_0_0_2px_var(--color-field-edge),0_4px_0_var(--color-field-edge)] ' +
    'active:shadow-[inset_0_0_0_2px_var(--color-field-edge),0_1px_0_var(--color-field-edge)] [&_small]:text-muted',
  primary:
    'bg-honey shadow-[inset_0_-3px_0_var(--color-honey-dark),inset_0_0_0_2px_var(--color-honey-edge),0_4px_0_var(--color-honey-edge)] ' +
    'active:shadow-[inset_0_-3px_0_var(--color-honey-dark),inset_0_0_0_2px_var(--color-honey-edge),0_1px_0_var(--color-honey-edge)] ' +
    '[&_small]:text-[#6b4300]',
  ready:
    'bg-[#8fd16a] shadow-[inset_0_-3px_0_#5aa33a,inset_0_0_0_2px_#2f6a22,0_4px_0_#2f6a22] ' +
    'active:shadow-[inset_0_-3px_0_#5aa33a,inset_0_0_0_2px_#2f6a22,0_1px_0_#2f6a22] [&_small]:text-[#6b4300]',
};

const sizes: Record<ButtonSize, string> = {
  normal: 'min-h-12 px-[18px] py-2.5 text-[18px]',
  big: 'min-h-16 px-[18px] py-2.5 text-[18px]',
  small: 'min-h-10 px-3 py-1.5 text-[15px]',
  compact: 'min-h-9 px-3 py-1 text-[14px]',
};

/** The classes of a button, for links that look like one. */
export function buttonClass({ variant = 'plain', size = 'normal', fullWidth, className }: ButtonLook = {}): string {
  return cx(base, variants[variant], sizes[size], fullWidth && 'w-full', className);
}

type ButtonProps = ButtonLook & ComponentPropsWithoutRef<'button'>;

export default function Button({ variant, size, fullWidth, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, fullWidth, className })} {...props} />;
}
