import { t } from '../i18n/i18n.js';
import { createStore } from '../lib/store.js';
import { auth, signOut, updateUser } from './auth.js';
import { game, openGame, postToGame } from './game.js';
import { go, route } from './router.js';
import { showToast } from './toast.js';

/**
 * The WebSocket to the game server: the queue, rooms and battles. What the screens show lives in the store;
 * a battle's moves are passed on to the game frame.
 */
export const online = createStore({
  room: null,
  battle: null, // { map, you } while a countdown or a battle goes on
  result: null,
  countdown: null, // { seconds, names, id } while the countdown runs
  error: null, // a text key shown on the online screen
});

let socket = null;
let authed = false;
let wanted = false; // keep the connection (and reconnect) while the player is in the online part
let retry = 0;
let pending = []; // messages waiting for the connection
let snapshot = null; // the latest battle state
let loadedSent = false;
let countdownId = 0;

export const isConnectionWanted = () => wanted;

export function connect() {
  wanted = true;
  const { token } = auth.get();
  if (socket || !token) return;
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket = ws;
  ws.onopen = () => ws.send(JSON.stringify({ event: 'auth', data: { token } }));
  ws.onmessage = (event) => {
    const { event: name, data } = JSON.parse(event.data);
    handle(name, data);
  };
  ws.onclose = (event) => {
    socket = null;
    authed = false;
    loadedSent = false;
    if (event.code === 4002) return; // another tab took over
    if (event.code === 4001) {
      close();
      signOut();
      return go('#/login');
    }
    if (!wanted) return;
    showToast(t('offline'));
    setTimeout(connect, Math.min(10000, 1000 * 2 ** retry++));
  };
}

export function close() {
  wanted = false;
  pending = [];
  online.set({ room: null, battle: null, countdown: null });
  socket?.close();
}

export function send(event, data = {}) {
  if (authed) socket.send(JSON.stringify({ event, data }));
  else {
    pending.push({ event, data });
    connect();
  }
}

export const setOnlineError = (error) => online.set({ error });

/** The game frame (re)loaded while a battle is on, e.g. after a page reload: it catches up from the last state. */
export function resumeInGame() {
  const { battle, result } = online.get();
  if (!battle || !snapshot) return;
  postToGame('start', { map: battle.map, you: battle.you, snapshot });
  if (result) postToGame('end', { snapshot: result.snapshot, winner: result.winner, you: result.you });
}

export function sendLoaded() {
  if (online.get().room && game.get().loaded && !loadedSent) {
    loadedSent = true;
    send('loaded');
  }
}

export function toggleReady() {
  const { room } = online.get();
  if (room) send('ready', { ready: !room.players[room.you - 1]?.ready });
}

export function leaveRoom() {
  send('leave');
  online.set({ room: null, battle: null, result: null });
  postToGame('reset');
  go('#/online', true);
}

export function rematch() {
  online.set({ result: null, battle: null });
  postToGame('reset');
  send('ready', { ready: true });
}

function startCountdown(seconds) {
  const names = online.get().room?.players.filter(Boolean).map((player) => player.name) ?? [];
  online.set({ countdown: { seconds, names, id: ++countdownId } });
}

const stopCountdown = () => online.set({ countdown: null });

function handle(event, data) {
  switch (event) {
    case 'authed':
      authed = true;
      retry = 0;
      updateUser(data);
      for (const message of pending.splice(0)) send(message.event, message.data);
      break;
    case 'queued':
      break;
    case 'room': {
      const state = online.get();
      if (state.room?.code !== data.code) loadedSent = false;
      const me = data.players[data.you - 1];
      if (me) updateUser({ rating: me.rating });
      const battle = data.state === 'lobby' && state.battle && !state.result ? null : state.battle;
      online.set({ room: data, battle });
      const current = route.get();
      if (current.name !== 'room' || current.param !== data.code) go(`#/room/${data.code}`, true);
      openGame('online');
      sendLoaded();
      break;
    }
    case 'countdown':
      online.set({ result: null, battle: { map: data.map, you: data.you } });
      postToGame('prepare', { map: data.map, you: data.you });
      startCountdown(data.seconds);
      break;
    case 'countdownCancelled':
      online.set({ battle: null });
      stopCountdown();
      postToGame('reset');
      break;
    case 'start':
      stopCountdown();
      snapshot = data.snapshot;
      online.set({ result: null, battle: { map: data.map, you: data.you } });
      postToGame('start', { map: data.map, you: data.you, snapshot: data.snapshot });
      break;
    case 'snapshot':
      snapshot = data;
      postToGame('snapshot', { snapshot: data });
      break;
    case 'end':
      online.set({ result: data });
      postToGame('end', { snapshot: data.snapshot, winner: data.winner, you: data.you });
      break;
    case 'roomClosed':
      online.set({ room: null, battle: null, result: null });
      showToast(t(data.reason));
      go('#/online', true);
      break;
    case 'error':
      if (data.code === 'replaced') {
        wanted = false;
        showToast(t('replaced'));
        go('#/', true);
      } else if (data.code === 'roomNotFound' || data.code === 'roomFull') {
        go('#/online', true);
        setOnlineError(data.code);
      }
      break;
  }
}
