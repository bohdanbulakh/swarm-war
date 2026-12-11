import { useT } from '../i18n/i18n.js';

/** The signed-in player: name on the left, rating on the right. */
export default function PlayerCard({ user }) {
  const t = useT();
  return (
    <div className="who">
      <div className="who-name">
        <small>{t('signedInAs')}</small>
        <b>{user.name}</b>
      </div>
      <div className="who-rating">
        <small>{t('rating')}</small>
        <b>{user.rating}</b>
      </div>
    </div>
  );
}
