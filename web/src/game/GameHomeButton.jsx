import { useT } from '../i18n/i18n.js';
import { go } from '../services/router.js';

/** Back to the site from a game against bots. */
export default function GameHomeButton() {
  const t = useT();
  return (
    <button type="button" className="game-home" title={t('toSite')} aria-label={t('toSite')} onClick={() => go('#/')}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
