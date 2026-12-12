import Card from '../components/Card';
import Screen from '../components/Screen';
import { useT } from '../i18n/i18n';
import { send } from '../services/online';
import { go } from '../services/router';

function cancel() {
  send('leave');
  go('#/online', true);
}

/** Looking for an opponent. */
export default function QueueScreen() {
  const t = useT();
  return (
    <Screen>
      <Card size="narrow" className="center">
        <div className="spinner" aria-hidden="true" />
        <h2>{t('searching')}</h2>
        <p className="muted">{t('searchingHint')}</p>
        <button type="button" className="button" onClick={cancel}>
          {t('cancel')}
        </button>
      </Card>
    </Screen>
  );
}
