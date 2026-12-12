import { useEffect, useState } from 'react';
import BackLink from '../components/BackLink';
import Card from '../components/Card';
import Screen from '../components/Screen';
import { Text, Title } from '../components/Text';
import { cx } from '../lib/cx';
import { useT } from '../i18n/i18n';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { auth } from '../services/auth';
import type { User } from '../types/protocol';

const th = 'px-2 py-1.5 text-[13px] tracking-[.04em] text-muted uppercase';
const placeColumn = 'w-[2.5em] text-center font-extrabold';

function LeaderRow({ place, row, isMe }: { place: number; row: User; isMe: boolean }) {
  const td = cx('border-t-2 border-field px-2 py-[9px]', isMe && 'bg-[#ffe9a8]');
  return (
    <tr>
      <td className={cx(td, placeColumn, place === 1 && 'text-[#c08a00]')}>{place}</td>
      <td className={td}>{row.name}</td>
      <td className={cx(td, 'font-extrabold')}>{row.rating}</td>
      <td className={td}>
        {row.wins} / {row.losses}
      </td>
    </tr>
  );
}

export default function LeadersScreen() {
  const t = useT();
  const { user } = useStore(auth);
  const [rows, setRows] = useState<User[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api<User[]>('/leaderboard?limit=50')
      .then((data) => current && setRows(data))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, []);

  return (
    <Screen>
      <Card size="wide">
        <BackLink />
        <Title>{t('leaders')}</Title>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[16px]">
            <thead>
              <tr>
                <th className={cx(th, placeColumn)}>#</th>
                <th className={cx(th, 'text-left')}>{t('player')}</th>
                <th className={cx(th, 'text-left')}>{t('rating')}</th>
                <th className={cx(th, 'text-left')}>{t('winsLosses')}</th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((row, index) => (
                <LeaderRow key={row.id} place={index + 1} row={row} isMe={row.id === user?.id} />
              ))}
            </tbody>
          </table>
        </div>
        {(failed || rows?.length === 0) && (
          <Text muted className="text-center">
            {t(failed ? 'serverError' : 'leadersEmpty')}
          </Text>
        )}
      </Card>
    </Screen>
  );
}
