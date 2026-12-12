import { buttonClass } from '../components/Button';
import Card from '../components/Card';
import Logo from '../components/Logo';
import PlayerCard from '../components/PlayerCard';
import Screen from '../components/Screen';
import { Stack, Text } from '../components/Text';
import { useT } from '../i18n/i18n';
import { useStore } from '../lib/store';
import { auth, signOut } from '../services/auth';

const linklike = 'cursor-pointer border-0 p-0 font-bold text-accent underline';

function Account() {
  const t = useT();
  const { user } = useStore(auth);
  return (
    <div className="mt-[18px] grid justify-items-center gap-2.5 text-[15px] text-muted">
      {user ? (
        <>
          <PlayerCard user={user} className="w-full" />
          <button type="button" className={linklike} onClick={signOut}>
            {t('logout')}
          </button>
        </>
      ) : (
        <a className={linklike} href="#/login">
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
      <Card className="text-center">
        <Logo />
        <h1 className="mt-2 mb-1.5 text-[length:clamp(32px,9vw,44px)] leading-[1.1] font-extrabold">{t('title')}</h1>
        <Text muted>{t('tagline')}</Text>
        <Stack>
          <a className={buttonClass({ variant: 'primary' })} href="#/bot">
            {t('playBot')}
          </a>
          <a className={buttonClass({ variant: 'primary' })} href="#/online">
            {t('playOnline')}
          </a>
          <a className={buttonClass()} href="#/leaders">
            {t('leaders')}
          </a>
        </Stack>
        <Account />
      </Card>
    </Screen>
  );
}
