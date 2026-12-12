import Button from '../components/Button';
import Card from '../components/Card';
import { Stack, Text, Title } from '../components/Text';
import { useT } from '../i18n/i18n';
import { cx } from '../lib/cx';
import { leaveRoom, rematch } from '../services/online';
import type { BattleResult, Room } from '../types/protocol';
import Overlay from './Overlay';

const big = 'mb-3.5 text-[28px] leading-[1.45] font-black';

function RatingChange({ result }: { result: BattleResult }) {
  const t = useT();
  if (!result.rated) return <p className={cx(big, 'text-muted')}>{t('unrated')}</p>;
  const mine = result.ratings.find((entry) => entry.side === result.you);
  if (!mine) return null;
  const change = mine.after - mine.before;
  return (
    <p className={cx(big, change > 0 && 'text-green', change < 0 && 'text-red')}>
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
    <Overlay dim>
      <Card size="narrow" className="text-center">
        <Title>{t(outcome)}</Title>
        <Text muted>{t(`reason_${result.reason}`)}</Text>
        <RatingChange result={result} />
        <Stack>
          {opponentHere && (
            <Button variant="primary" onClick={rematch}>
              {t('rematch')}
            </Button>
          )}
          <Button fullWidth className="mt-2.5" onClick={leaveRoom}>
            {t('leave')}
          </Button>
        </Stack>
      </Card>
    </Overlay>
  );
}
