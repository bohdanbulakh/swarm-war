import { useT } from '../i18n/i18n';
import { go } from '../services/router';

/** Back to the site from a game against bots. */
export default function GameHomeButton() {
  const t = useT();
  return (
    <button
      type="button"
      className="fixed bottom-[max(10px,env(safe-area-inset-bottom))] left-[max(10px,env(safe-area-inset-left))] z-4 size-11 cursor-pointer rounded-full border-0 bg-[rgba(255,245,218,.9)] text-ink shadow-[0_3px_0_var(--color-card-edge),0_6px_16px_rgba(0,0,0,.3)]"
      title={t('toSite')}
      aria-label={t('toSite')}
      onClick={() => go('#/')}
    >
      <svg className="inline size-[22px] align-baseline" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
