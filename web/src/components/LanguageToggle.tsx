import { toggleLanguage, useT } from '../i18n/i18n';
import Button from './Button';

export default function LanguageToggle() {
  const t = useT();
  return (
    <div className="fixed top-[max(12px,env(safe-area-inset-top))] right-3.5 z-5">
      <Button size="compact" onClick={toggleLanguage}>
        {t('language')}
      </Button>
    </div>
  );
}
