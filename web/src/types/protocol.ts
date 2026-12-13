// What the game server sends and accepts (server/src/game/room.ts, game.gateway.ts, users/users.service.ts).
// Maps and snapshots go straight on to the game frame, so the site does not look inside them.

export type Side = 1 | 2;

// The same values as the server's enums (server/src/game/enums.ts, server/src/error-code.ts)

export enum RoomState {
  LOBBY = 'lobby',
  COUNTDOWN = 'countdown',
  PLAYING = 'playing',
}

/** How a battle ended. */
export enum EndReason {
  CONQUEST = 'conquest',
  TIME = 'time',
  SURRENDER = 'surrender',
  LEFT = 'left',
}

export enum RoomClosedReason {
  OPPONENT_LEFT = 'opponentLeft',
  START_TIMEOUT = 'startTimeout',
}

/** Error codes from the server; each is also a text key (i18n/texts.ts). */
export enum ErrorCode {
  UNAUTHORIZED = 'unauthorized',
  NAME_TAKEN = 'nameTaken',
  WRONG_CREDENTIALS = 'wrongCredentials',
  BAD_NAME = 'badName',
  BAD_PASSWORD = 'badPassword',
  TOO_MANY_ATTEMPTS = 'tooManyAttempts',
  REPLACED = 'replaced',
  ROOM_NOT_FOUND = 'roomNotFound',
  ROOM_FULL = 'roomFull',
}

export enum ActionKind {
  ROUTE = 'route',
  UPGRADE = 'upgrade',
}

/** The game frame's messages to the site (Assets/Plugins/WebGL/SwarmBridge.jslib, the WebGL template's loader). */
export enum GameEvent {
  PROGRESS = 'progress',
  LOADED = 'loaded',
  FAILED = 'failed',
  ACTION = 'action',
  SURRENDER = 'surrender',
  EXIT = 'exit',
}

export interface User {
  id: number;
  name: string;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface Session {
  token: string;
  user: User;
}

export interface RoomPlayer {
  side: Side;
  name: string;
  rating: number;
  loaded: boolean;
  ready: boolean;
  connected: boolean;
}

export interface Room {
  code: string;
  rated: boolean;
  fromQueue: boolean;
  state: RoomState;
  you: Side;
  players: [RoomPlayer | null, RoomPlayer | null];
}

export type BattleMap = unknown;
export type Snapshot = unknown;

export interface Battle {
  map: BattleMap;
  you: Side;
}

export interface BattleResult {
  winner: 0 | Side;
  reason: EndReason;
  you: Side;
  rated: boolean;
  ratings: { side: Side; before: number; after: number }[];
  snapshot: Snapshot;
}

/** Server -> browser over /ws, as { event, data } */
export type ServerMessage =
  | { event: 'authed'; data: { name: string; rating: number } }
  | { event: 'queued'; data: { players: number } }
  | { event: 'room'; data: Room }
  | { event: 'countdown'; data: Battle & { seconds: number } }
  | { event: 'countdownCancelled'; data: Record<string, never> }
  | { event: 'start'; data: Battle & { snapshot: Snapshot } }
  | { event: 'snapshot'; data: Snapshot }
  | { event: 'end'; data: BattleResult }
  | { event: 'roomClosed'; data: { reason: RoomClosedReason } }
  | { event: 'error'; data: { code: ErrorCode } };

/** A move in the battle, from the game (server/src/game/protocol.ts) */
export type Action = { kind: ActionKind.ROUTE; from: number; to: number } | { kind: ActionKind.UPGRADE; node: number };

/** Browser -> server over /ws */
export interface ClientMessages {
  auth: { token: string };
  queue: Record<string, never>;
  createRoom: Record<string, never>;
  joinRoom: { code: string };
  loaded: Record<string, never>;
  ready: { ready: boolean };
  leave: Record<string, never>;
  action: Action;
  surrender: Record<string, never>;
}

/** The game frame -> the site */
export type GameMessage = { source: 'swarm-game' } & (
  | { type: GameEvent.PROGRESS; value: number }
  | { type: GameEvent.LOADED }
  | { type: GameEvent.FAILED }
  | { type: GameEvent.ACTION; action: Action }
  | { type: GameEvent.SURRENDER }
  | { type: GameEvent.EXIT }
);
