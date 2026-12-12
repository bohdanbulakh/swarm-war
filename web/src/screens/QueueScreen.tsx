import Button from '../components/Button';
import Card from '../components/Card';
import Screen from '../components/Screen';
import { Text, Title } from '../components/Text';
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
      <Card size="narrow" className="text-center">
        <div
          className="mx-auto mt-1.5 mb-1 size-[54px] animate-spin rounded-full border-6 border-field border-t-honey-dark motion-reduce:animate-none"
          aria-hidden="true"
        />
        <Title>{t('searching')}</Title>
        <Text muted>{t('searchingHint')}</Text>
        <Button onClick={cancel}>{t('cancel')}</Button>
      </Card>
    </Screen>
  );
}
