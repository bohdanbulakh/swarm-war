import Card from '../components/Card';
import Logo from '../components/Logo';
import PlayerCard from '../components/PlayerCard';
import Screen from '../components/Screen';
import { useT } from '../i18n/i18n';
import { useStore } from '../lib/store';
import { auth, signOut } from '../services/auth';

function Account() {
  const t = useT();
  const { user } = useStore(auth);
  return (
    <div className="account">
      {user ? (
        <>
          <PlayerCard user={user} />
          <button type="button" className="linklike" onClick={signOut}>
            {t('logout')}
          </button>
        </>
      ) : (
        <a className="linklike" href="#/login">
          {t('signIn')}
        </a>
      )}
    </div>
  );
}

export default function HomeScreen() {
  const t = useT();
  return (
    <Screen>
      <Card className="hero">
        <Logo />
        <h1>{t('title')}</h1>
        <p className="muted">{t('tagline')}</p>
        <div className="stack">
          <a className="button primary" href="#/bot">
            {t('playBot')}
          </a>
          <a className="button primary" href="#/online">
            {t('playOnline')}
          </a>
          <a className="button" href="#/leaders">
            {t('leaders')}
          </a>
        </div>
        <Account />
      </Card>
    </Screen>
  );
}
