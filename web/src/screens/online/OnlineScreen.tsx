import BackLink from '../../components/BackLink';
import Card from '../../components/Card';
import PlayerCard from '../../components/PlayerCard';
import Screen from '../../components/Screen';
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
        <h2>{t('playOnline')}</h2>
        {user && <PlayerCard user={user} />}
        <div className="stack">
          <button type="button" className="button primary big" onClick={findRandom}>
            <span>{t('random')}</span>
            <small>{t('randomHint')}</small>
          </button>
          <button type="button" className="button big" onClick={createRoom}>
            <span>{t('friend')}</span>
            <small>{t('friendHint')}</small>
          </button>
        </div>
        <JoinRoomForm />
        {error && (
          <p className="error" role="alert">
            {t(error)}
          </p>
        )}
      </Card>
    </Screen>
  );
}
