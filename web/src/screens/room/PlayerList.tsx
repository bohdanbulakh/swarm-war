import { useT, type TextKey } from '../../i18n/i18n';
import type { Room, RoomPlayer } from '../../types/protocol';

const COLORS = ['var(--color-player1)', 'var(--color-player2)'];

function playerState(player: RoomPlayer): TextKey {
  if (!player.connected) return 'away';
  if (!player.loaded) return 'loading';
  return player.ready ? 'ready' : 'notReady';
}

function PlayerRow({ player, color, isYou }: { player: RoomPlayer | null; color: string; isYou: boolean }) {
  const t = useT();
  if (!player) {
    return (
      <li className="empty">
        <span />
        <span>{t('waitingPlayer')}</span>
        <span />
      </li>
    );
  }
  const ok = player.ready && player.connected;
  return (
    <li>
      <span className="dot" style={{ background: color }} />
      <span className="name">
        {player.name}
        <small>{player.rating}</small>
        {isYou && <span className="you-tag">{t('you')}</span>}
      </span>
      <span className={ok ? 'state ok' : 'state'}>{t(playerState(player))}</span>
    </li>
  );
}

/** Both seats of the room, in the sides' colours. */
export default function PlayerList({ room }: { room: Room }) {
  return (
    <ul className="players">
      {room.players.map((player, index) => (
        <PlayerRow key={index} player={player} color={COLORS[index]} isYou={index + 1 === room.you} />
      ))}
    </ul>
  );
}
