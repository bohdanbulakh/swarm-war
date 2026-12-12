import { useT } from '../i18n/i18n';

export default function BackLink({ to = '#/' }) {
  const t = useT();
  return (
    <a className="back" href={to}>
      {t('back')}
    </a>
  );
}
