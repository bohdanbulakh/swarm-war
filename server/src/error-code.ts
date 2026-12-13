/** The code of an error sent to the browser (HTTP body or the WebSocket's error event); the site shows its text. */
export enum ErrorCode {
  Unauthorized = 'unauthorized',
  NameTaken = 'nameTaken',
  WrongCredentials = 'wrongCredentials',
  BadName = 'badName',
  BadPassword = 'badPassword',
  TooManyAttempts = 'tooManyAttempts',
  Replaced = 'replaced', // the account opened the game in another tab
  RoomNotFound = 'roomNotFound',
  RoomFull = 'roomFull',
}
