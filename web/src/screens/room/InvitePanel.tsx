import { useRef } from 'react';
import Button from '../../components/Button';
import TextInput from '../../components/TextInput';
import { useT } from '../../i18n/i18n';
import { showToast } from '../../services/toast';

// On phones the system share sheet; elsewhere the link is copied
const text = 'mb-2 text-[15px] leading-[1.45] text-muted';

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
    <div className="mb-3.5 rounded-2xl bg-field p-3.5">
      <p className={text}>{t('inviteHint')}</p>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <TextInput ref={input} size="small" value={link} readOnly onFocus={(event) => event.target.select()} />
        <Button size="small" onClick={share}>
          {canShare() ? t('share') : t('copy')}
        </Button>
      </div>
      <p className={text}>
        {t('code')}: <b>{code}</b>
      </p>
    </div>
  );
}
