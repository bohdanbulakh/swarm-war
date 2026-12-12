// What the game server sends and accepts (server/src/game/room.ts, game.gateway.ts, users/users.service.ts).
// Maps and snapshots go straight on to the game frame, so the site does not look inside them.

export type Side = 1 | 2;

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
  state: 'lobby' | 'countdown' | 'playing';
  you: Side;
  players: [RoomPlayer | null, RoomPlayer | null];
}

export type BattleMap = unknown;
export type Snapshot = unknown;

export interface Battle {
  map: BattleMap;
  you: Side;
}

export type EndReason = 'conquest' | 'time' | 'surrender' | 'left';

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
  | { event: 'roomClosed'; data: { reason: 'opponentLeft' } }
  | { event: 'error'; data: { code: 'unauthorized' | 'replaced' | 'roomNotFound' | 'roomFull' | string } };

/** A move in the battle, from the game (server/src/game/protocol.ts) */
export type Action = { kind: 'route'; from: number; to: number } | { kind: 'upgrade'; node: number };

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

/** The game frame -> the site (Assets/Plugins/WebGL/SwarmBridge.jslib, the WebGL template's loader) */
export type GameMessage =
  | { source: 'swarm-game'; type: 'progress'; value: number }
  | { source: 'swarm-game'; type: 'loaded' }
  | { source: 'swarm-game'; type: 'failed' }
  | { source: 'swarm-game'; type: 'action'; action: Action }
  | { source: 'swarm-game'; type: 'surrender' }
  | { source: 'swarm-game'; type: 'exit' };
