import Button from '../../components/Button';
import Card from '../../components/Card';
import Screen from '../../components/Screen';
import { Title } from '../../components/Text';
import { useT, type TextKey, type Translate } from '../../i18n/i18n';
import { useStore } from '../../lib/store';
import { game } from '../../services/game';
import { leaveRoom, online, toggleReady } from '../../services/online';
import InvitePanel from './InvitePanel';
import PlayerList from './PlayerList';
import { RoomState, type Room, type RoomPlayer } from '../../types/protocol';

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
          <Title>…</Title>
          <Button fullWidth onClick={leaveRoom}>
            {t('leave')}
          </Button>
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
        <Title>{t(roomTitle(room))}</Title>
        {showInvite && <InvitePanel code={room.code} />}
        <PlayerList room={room} />
        <p className="mb-3.5 text-center leading-[1.45] text-muted" aria-live="polite">
          {roomStatus(t, me, other, gameState)}
        </p>
        <Button
          variant={me?.ready ? 'ready' : 'primary'}
          size="big"
          fullWidth
          disabled={!other || !gameState.loaded || room.state === RoomState.Playing}
          onClick={toggleReady}
        >
          {me?.ready ? t('cancelStart') : t('start')}
        </Button>
        <Button fullWidth className="mt-2.5" onClick={leaveRoom}>
          {t('leave')}
        </Button>
      </Card>
    </Screen>
  );
}
