import { toggleLanguage, useT } from '../i18n/i18n';

export default function LanguageToggle() {
  const t = useT();
  return (
    <div className="lang">
      <button type="button" className="button" onClick={toggleLanguage}>
        {t('language')}
      </button>
    </div>
  );
}
