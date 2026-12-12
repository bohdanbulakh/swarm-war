import { useT } from '../i18n/i18n';
import Icon from './Icon';

export default function BackLink({ to = '#/' }: { to?: string }) {
  const t = useT();
  return (
    <a
      className="absolute top-[18px] left-5 inline-flex items-center gap-1 text-[15px] font-bold text-muted no-underline hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent max-[420px]:top-3.5 max-[420px]:left-4"
      href={to}
    >
      <Icon name="back" />
      {t('back')}
    </a>
  );
}
