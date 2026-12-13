import { useEffect } from 'react';
import LanguageToggle from './components/LanguageToggle';
import Toast from './components/Toast';
import CountdownOverlay from './game/CountdownOverlay';
import GameFrame from './game/GameFrame';
import GameHomeButton from './game/GameHomeButton';
import ResultOverlay from './game/ResultOverlay';
import { language, translate } from './i18n/i18n';
import { useStore } from './lib/store';
import { online } from './services/online';
import { Page, route } from './services/router';
import AuthScreen from './screens/AuthScreen';
import HomeScreen from './screens/HomeScreen';
import LeadersScreen from './screens/LeadersScreen';
import OnlineScreen from './screens/online/OnlineScreen';
import QueueScreen from './screens/QueueScreen';
import RoomScreen from './screens/room/RoomScreen';

function CurrentScreen({ name }: { name: Page }) {
  switch (name) {
    case Page.BOT:
      return null; // only the game
    case Page.LOGIN:
    case Page.REGISTER:
      return <AuthScreen mode={name} />;
    case Page.LEADERS:
      return <LeadersScreen />;
    case Page.ONLINE:
      return <OnlineScreen />;
    case Page.QUEUE:
      return <QueueScreen />;
    case Page.ROOM:
      return <RoomScreen />;
    default:
      return <HomeScreen />;
  }
}

function useDocumentLanguage() {
  const { lang } = useStore(language);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, 'title');
  }, [lang]);
}

/** In a game the page does not scroll. */
function useNoScroll(inGame: boolean) {
  useEffect(() => {
    document.body.classList.toggle('overflow-hidden', inGame);
  }, [inGame]);
}

export default function App() {
  const { name } = useStore(route);
  const { room, battle, result, countdown } = useStore(online);
  const inRoom = name === Page.ROOM;
  const inBattle = inRoom && Boolean(battle || result);
  const inGame = name === Page.BOT || inBattle;

  useDocumentLanguage();
  useNoScroll(inGame);

  return (
    <>
      <GameFrame behind={inRoom && !inBattle} />
      {/* in a game the site's screens step aside */}
      <main className="grid min-h-dvh place-items-center px-3.5 py-6" hidden={inGame}>
        {/* a new key per screen replays the screen's entrance */}
        <CurrentScreen key={name === Page.REGISTER ? Page.LOGIN : name} name={name} />
      </main>
      {!inGame && <LanguageToggle />}
      {name === Page.BOT && <GameHomeButton />}
      {inRoom && countdown && <CountdownOverlay key={countdown.id} seconds={countdown.seconds} names={countdown.names} />}
      {inRoom && result && <ResultOverlay result={result} room={room} />}
      <Toast />
    </>
  );
}
