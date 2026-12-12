import Card from '../components/Card';
import { useT } from '../i18n/i18n';
import { leaveRoom, rematch } from '../services/online';
import type { BattleResult, Room } from '../types/protocol';

function RatingChange({ result }: { result: BattleResult }) {
  const t = useT();
  if (!result.rated) return <p className="rating-change muted">{t('unrated')}</p>;
  const mine = result.ratings.find((entry) => entry.side === result.you);
  if (!mine) return null;
  const change = mine.after - mine.before;
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : '';
  return (
    <p className={`rating-change ${direction}`}>
      {mine.after} ({change >= 0 ? '+' : ''}
      {change})
    </p>
  );
}

/** The battle's outcome over the game, with a rematch if the opponent is still in the room. */
export default function ResultOverlay({ result, room }: { result: BattleResult; room: Room | null }) {
  const t = useT();
  const outcome = result.winner === 0 ? 'draw' : result.winner === result.you ? 'win' : 'loss';
  const opponentHere = Boolean(room?.players[2 - room.you]);
  return (
    <div className="overlay dim">
      <Card size="narrow" className="center">
        <h2>{t(outcome)}</h2>
        <p className="muted">{t(`reason_${result.reason}`)}</p>
        <RatingChange result={result} />
        <div className="stack">
          {opponentHere && (
            <button type="button" className="button primary" onClick={rematch}>
              {t('rematch')}
            </button>
          )}
          <button type="button" className="button full-width spaced" onClick={leaveRoom}>
            {t('leave')}
          </button>
        </div>
      </Card>
    </div>
  );
}
