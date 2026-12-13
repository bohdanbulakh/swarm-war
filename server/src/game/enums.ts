// Values the site and the game also know (web/src/types/protocol.ts, Assets/Scripts/Game/Online/).

/** How a battle ended; also stored with each match (the end_reason type in the database). */
export enum EndReason {
  Conquest = 'conquest', // every enemy hive is captured
  Time = 'time', // the time limit: the side with more bees wins
  Surrender = 'surrender',
  Left = 'left', // a player left or did not come back in time
}

export enum RoomState {
  Lobby = 'lobby',
  Countdown = 'countdown',
  Playing = 'playing',
}

/** A player's move in a battle. */
export enum ActionKind {
  Route = 'route', // lays a route, or cancels it if there is one
  Upgrade = 'upgrade',
}

/** Why a room closed under a player. */
export enum RoomClosedReason {
  OpponentLeft = 'opponentLeft',
}
