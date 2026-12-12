import { useEffect, useState } from 'react';
import BackLink from '../components/BackLink';
import Card from '../components/Card';
import Screen from '../components/Screen';
import { useT } from '../i18n/i18n';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { auth } from '../services/auth';
import type { User } from '../types/protocol';

function LeaderRow({ place, row, isMe }: { place: number; row: User; isMe: boolean }) {
  return (
    <tr className={isMe ? 'me' : undefined}>
      <td>{place}</td>
      <td>{row.name}</td>
      <td>{row.rating}</td>
      <td>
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
        <h2>{t('leaders')}</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>{t('player')}</th>
                <th>{t('rating')}</th>
                <th>{t('winsLosses')}</th>
              </tr>
            </thead>
            <tbody>
              {rows?.map((row, index) => (
                <LeaderRow key={row.id} place={index + 1} row={row} isMe={row.id === user?.id} />
              ))}
            </tbody>
          </table>
        </div>
        {(failed || rows?.length === 0) && <p className="muted center">{t(failed ? 'serverError' : 'leadersEmpty')}</p>}
      </Card>
    </Screen>
  );
}
