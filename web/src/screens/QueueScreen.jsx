import Card from '../components/Card.jsx';
import Screen from '../components/Screen.jsx';
import { useT } from '../i18n/i18n.js';
import { send } from '../services/online.js';
import { go } from '../services/router.js';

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
