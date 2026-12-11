import BackLink from '../../components/BackLink.jsx';
import Card from '../../components/Card.jsx';
import PlayerCard from '../../components/PlayerCard.jsx';
import Screen from '../../components/Screen.jsx';
import { useT } from '../../i18n/i18n.js';
import { useStore } from '../../lib/store.js';
import { auth } from '../../services/auth.js';
import { online, send, setOnlineError } from '../../services/online.js';
import { go } from '../../services/router.js';
import JoinRoomForm from './JoinRoomForm.jsx';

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
