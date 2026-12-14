import { JwtService } from '@nestjs/jwt';
import type { WebSocket } from 'ws';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../src/auth/auth.service';
import { ErrorCode } from '../src/error-code';
import { ActionKind, EndReason, RoomState } from '../src/game/enums';
import { GameGateway } from '../src/game/game.gateway';
import { LobbyService } from '../src/game/lobby.service';
import { COUNTDOWN_SECONDS } from '../src/game/room';
import { FakeSocket, FakeUsers } from './fakes';

const jwt = new JwtService({ secret: 'test-secret' });

let users: FakeUsers;
let lobby: LobbyService;
let gateway: GameGateway;

beforeEach(() => {
  vi.useFakeTimers();
  users = new FakeUsers();
  users.add('Alice', { rating: 1100 });
  users.add('Bob');
  lobby = new LobbyService(users.asService());
  gateway = new GameGateway(new AuthService(users.asService(), jwt), users.asService(), lobby);
});

afterEach(() => {
  gateway.onModuleDestroy();
  lobby.onModuleDestroy();
  vi.useRealTimers();
});

const ws = (socket: FakeSocket) => socket as unknown as WebSocket;

function connect() {
  const socket = new FakeSocket();
  gateway.handleConnection(ws(socket));
  return socket;
}

async function signIn(userId: number) {
  const socket = connect();
  await gateway.onAuth(ws(socket), { token: await jwt.signAsync({ sub: userId }) });
  return socket;
}

function drop(socket: FakeSocket) {
  socket.readyState = socket.CLOSED;
  gateway.handleDisconnect(ws(socket));
}

describe('GameGateway: signing in', () => {
  it('greets a player with a valid token', async () => {
    const socket = await signIn(1);
    expect(socket.last('authed')).toEqual({ name: 'Alice', rating: 1100 });
    expect(gateway.onlineCount).toBe(1);
  });

  it('closes a connection that does not sign in within 10 seconds', () => {
    const socket = connect();
    vi.advanceTimersByTime(9_999);
    expect(socket.closedWith).toBeUndefined();
    vi.advanceTimersByTime(1);
    expect(socket.closedWith).toEqual({ code: 4001, reason: 'auth timeout' });
  });

  it('does not close a signed-in connection on the auth timeout', async () => {
    const socket = await signIn(1);
    vi.advanceTimersByTime(10_000);
    expect(socket.closedWith).toBeUndefined();
  });

  it('turns away a bad token and a token of a player who no longer exists', async () => {
    const forged = connect();
    await gateway.onAuth(ws(forged), { token: 'forged' });
    expect(forged.last('error')).toEqual({ code: ErrorCode.UNAUTHORIZED });
    expect(forged.closedWith?.code).toBe(4001);

    const ghost = connect();
    await gateway.onAuth(ws(ghost), { token: await jwt.signAsync({ sub: 99 }) });
    expect(ghost.closedWith?.code).toBe(4001);
    expect(gateway.onlineCount).toBe(0);
  });

  it('ignores an auth message of the wrong shape and a second auth on the same connection', async () => {
    const socket = connect();
    await gateway.onAuth(ws(socket), { token: '' });
    await gateway.onAuth(ws(socket), 'just a string');
    expect(socket.sent).toEqual([]);

    await gateway.onAuth(ws(socket), { token: await jwt.signAsync({ sub: 1 }) });
    await gateway.onAuth(ws(socket), { token: await jwt.signAsync({ sub: 2 }) });
    expect(socket.events()).toEqual(['authed']);
    expect(socket.last('authed').name).toBe('Alice');
  });

  it('does not sign in a connection that closed while its token was being checked', async () => {
    const socket = connect();
    const pending = gateway.onAuth(ws(socket), { token: await jwt.signAsync({ sub: 1 }) });
    socket.readyState = socket.CLOSED;
    await pending;
    expect(gateway.onlineCount).toBe(0);
  });

  it('answers "unauthorized" to every command before signing in', () => {
    const socket = connect();
    gateway.onQueue(ws(socket));
    gateway.onCreateRoom(ws(socket));
    gateway.onJoinRoom(ws(socket), { code: 'ABCDEF' });
    gateway.onReady(ws(socket), { ready: true });
    gateway.onAction(ws(socket), { kind: ActionKind.UPGRADE, node: 0 });
    expect(socket.sent.every((message) => message.event === 'error' && message.data.code === ErrorCode.UNAUTHORIZED)).toBe(true);
    expect(socket.sent).toHaveLength(5);
  });
});

describe('GameGateway: one connection per player', () => {
  it('hands the player over to a newer tab and closes the older one', async () => {
    const old = await signIn(1);
    gateway.onQueue(ws(old));
    const fresh = await signIn(1);
    expect(old.last('error')).toEqual({ code: ErrorCode.REPLACED });
    expect(old.closedWith).toEqual({ code: 4002, reason: 'replaced' });
    expect(fresh.last('authed')).toBeDefined();

    // the old tab was in the queue: it no longer is, so Bob waits alone
    const bob = await signIn(2);
    gateway.onQueue(ws(bob));
    expect(lobby.roomOf(2)).toBeUndefined();
  });

  it('keeps the player in their room when the replaced tab’s connection closes', async () => {
    const old = await signIn(1);
    gateway.onCreateRoom(ws(old));
    const fresh = await signIn(1);
    expect(fresh.last('room')).toMatchObject({ you: 1 }); // the newer tab is put back into the room
    drop(old);
    expect(lobby.roomOf(1)).toBeDefined();
    expect(gateway.onlineCount).toBe(1);
    expect(fresh.last('room').players[0].connected).toBe(true);
  });
});

describe('GameGateway: rooms and battles', () => {
  it('plays a battle between two connections from a link room to the result', async () => {
    const alice = await signIn(1);
    const bob = await signIn(2);
    gateway.onCreateRoom(ws(alice));
    const code: string = alice.last('room').code;
    gateway.onJoinRoom(ws(bob), { code: ` ${code.toLowerCase()} ` }); // typed by hand
    expect(bob.last('room')).toMatchObject({ code, you: 2 });

    for (const socket of [alice, bob]) {
      gateway.onLoaded(ws(socket));
      gateway.onReady(ws(socket), { ready: true });
    }
    expect(alice.last('countdown')).toMatchObject({ seconds: COUNTDOWN_SECONDS, you: 1 });
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    expect(bob.last('start')).toMatchObject({ you: 2 });

    gateway.onAction(ws(alice), { kind: ActionKind.ROUTE, from: -1, to: 1 }); // out of range: ignored
    gateway.onAction(ws(alice), { kind: 'teleport' });
    gateway.onSurrender(ws(bob));
    expect(alice.last('end')).toMatchObject({ winner: 1, reason: EndReason.SURRENDER, rated: false });
    expect(users.matches).toHaveLength(1);
    expect(lobby.roomOf(1)!.state).toBe(RoomState.LOBBY);
  });

  it('answers "not found" to a code that is not 6 letters and digits', async () => {
    const socket = await signIn(1);
    gateway.onJoinRoom(ws(socket), { code: 'ABC' });
    gateway.onJoinRoom(ws(socket), { code: 'ABCDE!' });
    gateway.onJoinRoom(ws(socket), {});
    expect(socket.sent.filter((message) => message.event === 'error')).toHaveLength(3);
    expect(socket.last('error')).toEqual({ code: ErrorCode.ROOM_NOT_FOUND });
  });

  it('puts a player back into their battle after a dropped connection', async () => {
    const alice = await signIn(1);
    const bob = await signIn(2);
    gateway.onCreateRoom(ws(alice));
    gateway.onJoinRoom(ws(bob), { code: alice.last('room').code });
    for (const socket of [alice, bob]) {
      gateway.onLoaded(ws(socket));
      gateway.onReady(ws(socket), { ready: true });
    }
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);

    drop(bob);
    expect(gateway.onlineCount).toBe(1);
    expect(alice.last('room').players[1].connected).toBe(false);

    const back = await signIn(2);
    expect(back.last('start')).toMatchObject({ you: 2 });
    expect(alice.last('room').players[1].connected).toBe(true);
  });

  it('takes a player out of the queue and the room on "leave"', async () => {
    const alice = await signIn(1);
    gateway.onCreateRoom(ws(alice));
    gateway.onLeave(ws(alice));
    expect(lobby.roomOf(1)).toBeUndefined();
  });

  it('ignores battle commands from a player with no room', async () => {
    const alice = await signIn(1);
    gateway.onLoaded(ws(alice));
    gateway.onReady(ws(alice), { ready: true });
    gateway.onSurrender(ws(alice));
    expect(alice.events()).toEqual(['authed']);
  });
});

describe('GameGateway: keep-alive', () => {
  it('pings every 25 seconds and drops a connection that did not answer the last ping', async () => {
    const quiet = await signIn(1);
    const lively = await signIn(2);
    vi.advanceTimersByTime(25_000);
    expect([quiet.pings, lively.pings]).toEqual([1, 1]);

    lively.emit('pong');
    vi.advanceTimersByTime(25_000);
    expect(quiet.terminated).toBe(true);
    expect(lively.terminated).toBe(false);
    expect(lively.pings).toBe(2);
  });

  it('stops pinging when the module shuts down', async () => {
    const socket = await signIn(1);
    gateway.onModuleDestroy();
    vi.advanceTimersByTime(100_000);
    expect(socket.pings).toBe(0);
  });

  it('sends nothing to a socket that is no longer open', async () => {
    const socket = await signIn(1);
    socket.readyState = socket.CLOSED;
    gateway.onQueue(ws(socket));
    expect(socket.events()).toEqual(['authed']);
  });
});
