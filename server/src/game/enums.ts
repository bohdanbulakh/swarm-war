// Values the site and the game also know (web/src/types/protocol.ts, Assets/Scripts/Game/Online/).

/** How a battle ended; also stored with each match (the end_reason type in the database). */
export enum EndReason {
  CONQUEST = 'conquest', // every enemy hive is captured
  TIME = 'time', // the time limit: the side with more bees wins
  SURRENDER = 'surrender',
  LEFT = 'left', // a player left or did not come back in time
}

export enum RoomState {
  LOBBY = 'lobby',
  COUNTDOWN = 'countdown',
  PLAYING = 'playing',
}

/** A player's move in a battle. */
export enum ActionKind {
  ROUTE = 'route', // lays a route, or cancels it if there is one
  UPGRADE = 'upgrade',
}

/** Why a room closed under a player. */
export enum RoomClosedReason {
  OPPONENT_LEFT = 'opponentLeft',
  START_TIMEOUT = 'startTimeout', // a random pair did not start its battle in time (someone never loaded or pressed "Start")
}
