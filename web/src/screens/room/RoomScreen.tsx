import Card from '../../components/Card';
import Screen from '../../components/Screen';
import { useT, type TextKey, type Translate } from '../../i18n/i18n';
import { useStore } from '../../lib/store';
import { game } from '../../services/game';
import { leaveRoom, online, toggleReady } from '../../services/online';
import InvitePanel from './InvitePanel';
import PlayerList from './PlayerList';
import type { Room, RoomPlayer } from '../../types/protocol';

function roomTitle(room: Room): TextKey {
  if (room.rated) return 'roomRated';
  return room.fromQueue ? 'roomRematch' : 'roomFriend';
}

function roomStatus(t: Translate, me: RoomPlayer | null, other: RoomPlayer | null, gameState: { loaded: boolean; progress: number }) {
  if (!other) return t('statusAlone');
  if (!gameState.loaded) return t('statusLoading', Math.round(gameState.progress * 100));
  if (!other.loaded) return t('statusOtherLoading');
  if (me?.ready) return t('statusWaitOther');
  return t('statusPress');
}

/** The room: both players press "Start", then a 3-second countdown. The game loads behind this card meanwhile. */
export default function RoomScreen() {
  const t = useT();
  const { room } = useStore(online);
  const gameState = useStore(game);

  if (!room) {
    return (
      <Screen>
        <Card size="narrow">
          <h2>…</h2>
          <button type="button" className="button full-width" onClick={leaveRoom}>
            {t('leave')}
          </button>
        </Card>
      </Screen>
    );
  }

  const me = room.players[room.you - 1];
  const other = room.players[2 - room.you];
  const showInvite = !room.fromQueue && !other;

  return (
    <Screen>
      <Card size="narrow">
        <h2>{t(roomTitle(room))}</h2>
        {showInvite && <InvitePanel code={room.code} />}
        <PlayerList room={room} />
        <p className="muted center" aria-live="polite">
          {roomStatus(t, me, other, gameState)}
        </p>
        <button
          type="button"
          className={me?.ready ? 'button primary big full-width ready' : 'button primary big full-width'}
          disabled={!other || !gameState.loaded || room.state === 'playing'}
          onClick={toggleReady}
        >
          {me?.ready ? t('cancelStart') : t('start')}
        </button>
        <button type="button" className="button full-width spaced" onClick={leaveRoom}>
          {t('leave')}
        </button>
      </Card>
    </Screen>
  );
}
