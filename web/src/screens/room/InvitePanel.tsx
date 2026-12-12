import { useRef } from 'react';
import { useT } from '../../i18n/i18n';
import { showToast } from '../../services/toast';

// On phones the system share sheet; elsewhere the link is copied
const canShare = () => Boolean(navigator.share) && matchMedia('(pointer: coarse)').matches;

/** The link and code of a friend's room, while the friend has not come in yet. */
export default function InvitePanel({ code }: { code: string }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const link = `${location.origin}/#/room/${code}`;

  async function share() {
    if (canShare()) {
      try {
        return await navigator.share({ title: t('title'), url: link });
      } catch {
        /* the share sheet was closed: copy instead */
      }
    }
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      input.current?.select();
      document.execCommand('copy');
    }
    showToast(t('copied'));
  }

  return (
    <div className="invite">
      <p className="muted">{t('inviteHint')}</p>
      <div className="invite-row">
        <input ref={input} value={link} readOnly onFocus={(event) => event.target.select()} />
        <button type="button" className="button small" onClick={share}>
          {canShare() ? t('share') : t('copy')}
        </button>
      </div>
      <p className="muted small-text">
        {t('code')}: <b>{code}</b>
      </p>
    </div>
  );
}
