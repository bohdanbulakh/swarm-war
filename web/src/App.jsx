import { useEffect } from 'react';
import LanguageToggle from './components/LanguageToggle.jsx';
import Toast from './components/Toast.jsx';
import CountdownOverlay from './game/CountdownOverlay.jsx';
import GameFrame from './game/GameFrame.jsx';
import GameHomeButton from './game/GameHomeButton.jsx';
import ResultOverlay from './game/ResultOverlay.jsx';
import { language, translate } from './i18n/i18n.js';
import { useStore } from './lib/store.js';
import { online } from './services/online.js';
import { route } from './services/router.js';
import AuthScreen from './screens/AuthScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import LeadersScreen from './screens/LeadersScreen.jsx';
import OnlineScreen from './screens/online/OnlineScreen.jsx';
import QueueScreen from './screens/QueueScreen.jsx';
import RoomScreen from './screens/room/RoomScreen.jsx';

function CurrentScreen({ name }) {
  switch (name) {
    case 'bot':
      return null; // only the game
    case 'login':
    case 'register':
      return <AuthScreen mode={name} />;
    case 'leaders':
      return <LeadersScreen />;
    case 'online':
      return <OnlineScreen />;
    case 'queue':
      return <QueueScreen />;
    case 'room':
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

/** In a game the site's screens step aside; in a room the game loads hidden behind the lobby card. */
function useBodyState(inGame, gameBehind) {
  useEffect(() => {
    document.body.classList.toggle('in-game', inGame);
    document.body.classList.toggle('game-behind', gameBehind);
  }, [inGame, gameBehind]);
}

export default function App() {
  const { name } = useStore(route);
  const { room, battle, result, countdown } = useStore(online);
  const inRoom = name === 'room';
  const inBattle = inRoom && Boolean(battle || result);
  const inGame = name === 'bot' || inBattle;

  useDocumentLanguage();
  useBodyState(inGame, inRoom && !inBattle);

  return (
    <>
      <GameFrame />
      <main className="screens">
        {/* a new key per screen replays the screen's entrance */}
        <CurrentScreen key={name === 'register' ? 'login' : name} name={name} />
      </main>
      {!inGame && <LanguageToggle />}
      {name === 'bot' && <GameHomeButton />}
      {inRoom && countdown && <CountdownOverlay key={countdown.id} seconds={countdown.seconds} names={countdown.names} />}
      {inRoom && result && <ResultOverlay result={result} room={room} />}
      <Toast />
    </>
  );
}
