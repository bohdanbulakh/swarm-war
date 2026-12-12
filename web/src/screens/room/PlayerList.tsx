import Icon from '../../components/Icon';
import { useT, type TextKey } from '../../i18n/i18n';
import { cx } from '../../lib/cx';
import type { Room, RoomPlayer } from '../../types/protocol';

const COLORS = ['var(--color-player1)', 'var(--color-player2)'];
const row =
  'grid grid-cols-[16px_1fr_auto] items-center gap-2.5 rounded-[14px] bg-paper px-3.5 py-3 shadow-[inset_0_0_0_2px_var(--color-field-edge)]';

function playerState(player: RoomPlayer): TextKey {
  if (!player.connected) return 'away';
  if (!player.loaded) return 'loading';
  return player.ready ? 'ready' : 'notReady';
}

function PlayerRow({ player, color, isYou }: { player: RoomPlayer | null; color: string; isYou: boolean }) {
  const t = useT();
  if (!player) {
    return (
      <li className={cx(row, 'text-muted italic')}>
        <span />
        <span>{t('waitingPlayer')}</span>
        <span />
      </li>
    );
  }
  const ok = player.ready && player.connected;
  return (
    <li className={row}>
      <span className="size-3.5 rounded-full" style={{ background: color }} />
      <span className="truncate font-bold">
        {player.name}
        <small className="ml-2 font-semibold text-muted tabular-nums">{player.rating}</small>
        {isYou && (
          <span className="ml-2 rounded-full bg-field-edge px-2 py-px align-[1px] text-[12px] font-bold text-ink">{t('you')}</span>
        )}
      </span>
      <span className={cx('text-[14px] font-bold', ok ? 'inline-flex items-center gap-[3px] text-green' : 'text-muted')}>
        {ok && <Icon name="check" />}
        {t(playerState(player))}
      </span>
    </li>
  );
}

/** Both seats of the room, in the sides' colours. */
export default function PlayerList({ room }: { room: Room }) {
  return (
    <ul className="m-0 mb-3.5 grid list-none gap-2.5 p-0">
      {room.players.map((player, index) => (
        <PlayerRow key={index} player={player} color={COLORS[index]} isYou={index + 1 === room.you} />
      ))}
    </ul>
  );
}
