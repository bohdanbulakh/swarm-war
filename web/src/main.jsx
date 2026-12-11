// The site around the game: home, sign-in, leaderboard and the online mode (queue, rooms, countdown, result).
// The game itself is the Unity build in /game/, shown in an <iframe>. The site keeps the WebSocket to the server
// (services/online.js) and passes the battle to the game with postMessage (services/game.js, services/bridge.js;
// see Assets/WebGLTemplates/SwarmWar/index.html).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { loadUser } from './services/auth.js';
import { listenToGame } from './services/bridge.js';
import { startNavigation } from './services/navigation.js';
import './styles.css';

listenToGame();
await loadUser();
startNavigation();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
