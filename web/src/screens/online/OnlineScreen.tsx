import BackLink from '../../components/BackLink';
import Button from '../../components/Button';
import Card from '../../components/Card';
import PlayerCard from '../../components/PlayerCard';
import Screen from '../../components/Screen';
import { ErrorText, Stack, Title } from '../../components/Text';
import { useT } from '../../i18n/i18n';
import { useStore } from '../../lib/store';
import { auth } from '../../services/auth';
import { online, send, setOnlineError } from '../../services/online';
import { go } from '../../services/router';
import JoinRoomForm from './JoinRoomForm';

function findRandom() {
  setOnlineError(null);
  send('queue');
  go('#/queue');
}

function createRoom() {
  setOnlineError(null);
  send('createRoom');
}

/** Online: a random opponent, or a room for a friend. */
export default function OnlineScreen() {
  const t = useT();
  const { user } = useStore(auth);
  const { error } = useStore(online);
  return (
    <Screen>
      <Card size="narrow">
        <BackLink />
        <Title>{t('playOnline')}</Title>
        {user && <PlayerCard user={user} />}
        <Stack>
          <Button variant="primary" size="big" onClick={findRandom}>
            <span>{t('random')}</span>
            <small>{t('randomHint')}</small>
          </Button>
          <Button size="big" onClick={createRoom}>
            <span>{t('friend')}</span>
            <small>{t('friendHint')}</small>
          </Button>
        </Stack>
        <JoinRoomForm />
        {error && <ErrorText>{t(error)}</ErrorText>}
      </Card>
    </Screen>
  );
}
