import { useT } from '../i18n/i18n';
import { cx } from '../lib/cx';
import type { User } from '../types/protocol';

/** The signed-in player: name on the left, rating on the right. */
export default function PlayerCard({ user, className }: { user: Pick<User, 'name' | 'rating'>; className?: string }) {
  const t = useT();
  return (
    <div
      className={cx(
        'mt-1 mb-4 flex items-center justify-between gap-3 rounded-[14px] bg-paper px-3.5 py-2.5 text-left shadow-[inset_0_0_0_2px_var(--color-field-edge)]',
        className,
      )}
    >
      <div className="min-w-0">
        <small className="block text-[13px] font-semibold text-muted">{t('signedInAs')}</small>
        <b className="block truncate text-[17px] text-ink">{user.name}</b>
      </div>
      <div className="flex-none text-right">
        <small className="block text-[13px] font-semibold text-muted">{t('rating')}</small>
        <b className="block text-[17px] text-ink tabular-nums">{user.rating}</b>
      </div>
    </div>
  );
}
