/** The code of an error sent to the browser (HTTP body or the WebSocket's error event); the site shows its text. */
export enum ErrorCode {
  UNAUTHORIZED = 'unauthorized',
  NAME_TAKEN = 'nameTaken',
  WRONG_CREDENTIALS = 'wrongCredentials',
  BAD_NAME = 'badName',
  BAD_PASSWORD = 'badPassword',
  TOO_MANY_ATTEMPTS = 'tooManyAttempts',
  REPLACED = 'replaced', // the account opened the game in another tab
  ROOM_NOT_FOUND = 'roomNotFound',
  ROOM_FULL = 'roomFull',
}
