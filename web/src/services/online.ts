import { t, type TextKey } from '../i18n/i18n';
import { createStore } from '../lib/store';
import { ErrorCode, RoomState, type Battle, type BattleResult, type ClientMessages, type Room, type ServerMessage, type Snapshot } from '../types/protocol';
import { auth, signOut, updateUser } from './auth';
import { focusGame, game, GameCommand, GameMode, openGame, postToGame } from './game';
import { go, Page, route } from './router';
import { showToast } from './toast';

/**
 * The WebSocket to the game server: the queue, rooms and battles. What the screens show lives in the store;
 * a battle's moves are passed on to the game frame.
 */
export interface Countdown {
  seconds: number;
  names: string[];
  id: number;
}

export const online = createStore<{
  room: Room | null;
  battle: Battle | null; // while a countdown or a battle goes on
  result: BattleResult | null;
  countdown: Countdown | null; // while the countdown runs
  error: TextKey | null; // shown on the online screen
}>({ room: null, battle: null, result: null, countdown: null, error: null });

type Outgoing = { [E in keyof ClientMessages]: { event: E; data: ClientMessages[E] } }[keyof ClientMessages];

let socket: WebSocket | null = null;
let authed = false;
let wanted = false; // keep the connection (and reconnect) while the player is in the online part
let retry = 0;
let pending: Outgoing[] = []; // messages waiting for the connection
let snapshot: Snapshot | null = null; // the latest battle state
let loadedSent = false;
let countdownId = 0;

export const isConnectionWanted = (): boolean => wanted;

export function connect(): void {
  wanted = true;
  const { token } = auth.get();
  if (socket || !token) return;
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket = ws;
  ws.onopen = () => ws.send(JSON.stringify({ event: 'auth', data: { token } }));
  ws.onmessage = (event: MessageEvent<string>) => handle(JSON.parse(event.data) as ServerMessage);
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

export function close(): void {
  wanted = false;
  pending = [];
  online.set({ room: null, battle: null, countdown: null });
  socket?.close();
}

/** Sends a message, or keeps it until the connection is up and signed in. */
export function send<E extends keyof ClientMessages>(
  event: E,
  ...[data]: ClientMessages[E] extends Record<string, never> ? [] : [ClientMessages[E]]
): void {
  const message = { event, data: data ?? {} } as Outgoing;
  if (authed && socket) socket.send(JSON.stringify(message));
  else {
    pending.push(message);
    connect();
  }
}

const resend = (message: Outgoing) => (send as (event: string, data: unknown) => void)(message.event, message.data);

export const setOnlineError = (error: TextKey | null): void => online.set({ error });

/** The game frame (re)loaded while a battle is on, e.g. after a page reload: it catches up from the last state. */
export function resumeInGame(): void {
  const { battle, result } = online.get();
  if (!battle || !snapshot) return;
  postToGame(GameCommand.START, { map: battle.map, you: battle.you, snapshot });
  if (result) postToGame(GameCommand.END, { snapshot: result.snapshot, winner: result.winner, you: result.you });
}

export function sendLoaded(): void {
  if (online.get().room && game.get().loaded && !loadedSent) {
    loadedSent = true;
    send('loaded');
  }
}

export function toggleReady(): void {
  const { room } = online.get();
  if (room) send('ready', { ready: !room.players[room.you - 1]?.ready });
}

export function leaveRoom(): void {
  send('leave');
  online.set({ room: null, battle: null, result: null });
  postToGame(GameCommand.RESET);
  go('#/online', true);
}

export function rematch(): void {
  online.set({ result: null, battle: null });
  postToGame(GameCommand.RESET);
  send('ready', { ready: true });
}

function startCountdown(seconds: number): void {
  const names = online.get().room?.players.flatMap((player) => (player ? [player.name] : [])) ?? [];
  online.set({ countdown: { seconds, names, id: ++countdownId } });
}

const stopCountdown = () => online.set({ countdown: null });

function handle(message: ServerMessage): void {
  switch (message.event) {
    case 'authed':
      authed = true;
      retry = 0;
      updateUser(message.data);
      for (const queued of pending.splice(0)) resend(queued);
      break;
    case 'queued':
      break;
    case 'room': {
      const data = message.data;
      const state = online.get();
      if (state.room?.code !== data.code) loadedSent = false;
      const me = data.players[data.you - 1];
      if (me) updateUser({ rating: me.rating });
      const battle = data.state === RoomState.LOBBY && state.battle && !state.result ? null : state.battle;
      online.set({ room: data, battle });
      const current = route.get();
      if (current.name !== Page.ROOM || current.param !== data.code) go(`#/room/${data.code}`, true);
      openGame(GameMode.ONLINE);
      sendLoaded();
      break;
    }
    case 'countdown': {
      const data = message.data;
      online.set({ result: null, battle: { map: data.map, you: data.you } });
      postToGame(GameCommand.PREPARE, { map: data.map, you: data.you });
      focusGame();
      startCountdown(data.seconds);
      break;
    }
    case 'countdownCancelled':
      online.set({ battle: null });
      stopCountdown();
      postToGame(GameCommand.RESET);
      break;
    case 'start': {
      const data = message.data;
      stopCountdown();
      snapshot = data.snapshot;
      online.set({ result: null, battle: { map: data.map, you: data.you } });
      postToGame(GameCommand.START, { map: data.map, you: data.you, snapshot: data.snapshot });
      break;
    }
    case 'snapshot':
      snapshot = message.data;
      postToGame(GameCommand.SNAPSHOT, { snapshot: message.data });
      break;
    case 'end': {
      const data = message.data;
      online.set({ result: data });
      postToGame(GameCommand.END, { snapshot: data.snapshot, winner: data.winner, you: data.you });
      break;
    }
    case 'roomClosed':
      online.set({ room: null, battle: null, result: null });
      showToast(t(message.data.reason));
      go('#/online', true);
      break;
    case 'error': {
      const { code } = message.data;
      if (code === ErrorCode.REPLACED) {
        wanted = false;
        showToast(t(ErrorCode.REPLACED));
        go('#/', true);
      } else if (code === ErrorCode.ROOM_NOT_FOUND || code === ErrorCode.ROOM_FULL) {
        go('#/online', true);
        setOnlineError(code);
      }
      break;
    }
  }
}
