import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorCode } from '../src/error-code';
import { EndReason, RoomClosedReason, RoomState } from '../src/game/enums';
import { LobbyService } from '../src/game/lobby.service';
import { COUNTDOWN_SECONDS, LOBBY_RECONNECT_SECONDS, QUEUE_START_SECONDS, type BattleResult, type Client, type Room } from '../src/game/room';
import { FakeUsers } from './fakes';

function client(userId: number, rating = 1000) {
  const inbox: { event: string; data: any }[] = [];
  const player: Client & { inbox: typeof inbox; last(event: string): any } = {
    userId,
    name: `p${userId}`,
    rating,
    inbox,
    send: (event, data) => inbox.push({ event, data }),
    last: (event) => [...inbox].reverse().find((message) => message.event === event)?.data,
  };
  return player;
}

let users: FakeUsers;
let lobby: LobbyService;

beforeEach(() => {
  vi.useFakeTimers();
  users = new FakeUsers();
  lobby = new LobbyService(users.asService()); // reads the real PvP maps and balance.json from the Unity project
});

afterEach(() => {
  lobby.onModuleDestroy();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('LobbyService: random queue', () => {
  it('pairs two players of close rating at once into a rated room', () => {
    const a = client(1, 1000);
    const b = client(2, 1350);
    lobby.enqueue(a);
    expect(a.last('queued')).toEqual({ players: 1 });
    expect(lobby.roomOf(1)).toBeUndefined();

    lobby.enqueue(b);
    const room = lobby.roomOf(1)!;
    expect(room).toBeDefined();
    expect(lobby.roomOf(2)).toBe(room);
    expect(room.fromQueue).toBe(true);
    expect(room.rated).toBe(true);
    expect(a.last('room')).toMatchObject({ fromQueue: true, rated: true, state: RoomState.LOBBY });
  });

  it('keeps players far apart in rating waiting, then pairs them after 15 seconds', () => {
    lobby.enqueue(client(1, 1000));
    lobby.enqueue(client(2, 1500));
    expect(lobby.roomOf(1)).toBeUndefined();

    vi.advanceTimersByTime(15_000); // the queue is checked every 3 s; at 15 s they are not yet patient
    expect(lobby.roomOf(1)).toBeUndefined();
    vi.advanceTimersByTime(3_000);
    expect(lobby.roomOf(1)).toBe(lobby.roomOf(2));
    expect(lobby.roomOf(1)).toBeDefined();
  });

  it('pairs the closest waiting players first and leaves the odd one queued', () => {
    lobby.enqueue(client(1, 1000));
    lobby.enqueue(client(2, 2000));
    lobby.enqueue(client(3, 1100));
    expect(lobby.roomOf(1)).toBe(lobby.roomOf(3));
    expect(lobby.roomOf(2)).toBeUndefined();
  });

  it('tosses a coin for the sides', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // >= 0.5: the second in the queue gets side 1
    const a = client(1);
    const b = client(2);
    lobby.enqueue(a);
    lobby.enqueue(b);
    expect(a.last('room').you).toBe(2);
    expect(b.last('room').you).toBe(1);
  });

  it('takes a player out of the queue when they leave or drop', () => {
    lobby.enqueue(client(1));
    lobby.leaveQueue(1);
    lobby.enqueue(client(2));
    expect(lobby.roomOf(2)).toBeUndefined();

    lobby.disconnect(2);
    lobby.enqueue(client(3));
    expect(lobby.roomOf(3)).toBeUndefined();
  });

  it('does not pair a player with themself when they queue twice', () => {
    lobby.enqueue(client(1));
    lobby.enqueue(client(1));
    expect(lobby.roomOf(1)).toBeUndefined();
  });
});

describe('LobbyService: rooms by link', () => {
  it('creates an unrated room with a 6-letter code that is easy to read', () => {
    const owner = client(1);
    lobby.createRoom(owner);
    const { code, rated, fromQueue } = owner.last('room');
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
    expect({ rated, fromQueue }).toEqual({ rated: false, fromQueue: false });
  });

  it('lets a guest in by the code and refuses a third player', () => {
    const owner = client(1);
    lobby.createRoom(owner);
    const { code } = owner.last('room');
    const guest = client(2);
    lobby.joinRoom(guest, code);
    expect(lobby.roomOf(2)).toBe(lobby.roomOf(1));
    expect(owner.last('room').players[1]).toMatchObject({ name: 'p2' });

    const third = client(3);
    lobby.joinRoom(third, code);
    expect(third.last('error')).toEqual({ code: ErrorCode.ROOM_FULL });
    expect(lobby.roomOf(3)).toBeUndefined();
  });

  it('answers "not found" for an unknown code and for a queue room', () => {
    const stranger = client(9);
    lobby.joinRoom(stranger, 'ZZZZZZ');
    expect(stranger.last('error')).toEqual({ code: ErrorCode.ROOM_NOT_FOUND });

    const a = client(1);
    lobby.enqueue(a);
    lobby.enqueue(client(2));
    const queueCode = a.last('room').code;
    lobby.leaveAll(2); // the pair is over and the room is gone
    lobby.joinRoom(stranger, queueCode);
    expect(stranger.last('error')).toEqual({ code: ErrorCode.ROOM_NOT_FOUND });
  });

  it('reconnects a player who joins their own room again', () => {
    const owner = client(1);
    lobby.createRoom(owner);
    const { code } = owner.last('room');
    lobby.disconnect(1);
    const back = client(1);
    lobby.joinRoom(back, code);
    expect(back.last('room').players[0]).toMatchObject({ connected: true });
    expect(back.last('error')).toBeUndefined();
  });

  it('moves a player out of their old room when they create or join another', () => {
    const owner = client(1);
    lobby.createRoom(owner);
    const first = owner.last('room').code;
    lobby.createRoom(owner);
    const second = owner.last('room').code;
    expect(second).not.toBe(first);

    const guest = client(2);
    lobby.joinRoom(guest, first);
    expect(guest.last('error')).toEqual({ code: ErrorCode.ROOM_NOT_FOUND }); // the empty room was forgotten
  });

  it('closes a queue room for both when one leaves', () => {
    const a = client(1);
    const b = client(2);
    lobby.enqueue(a);
    lobby.enqueue(b);
    lobby.leaveAll(1);
    expect(b.last('roomClosed')).toEqual({ reason: RoomClosedReason.OPPONENT_LEFT });
    expect(lobby.roomOf(1)).toBeUndefined();
    expect(lobby.roomOf(2)).toBeUndefined();
  });

  it('lets both of a pair that never started queue again', () => {
    const a = client(1);
    const b = client(2);
    lobby.enqueue(a);
    lobby.enqueue(b);
    const code = a.last('room').code;
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 1000);
    expect(a.last('roomClosed')).toEqual({ reason: RoomClosedReason.START_TIMEOUT });
    expect(lobby.roomOf(1)).toBeUndefined();
    expect(lobby.roomOf(2)).toBeUndefined();

    lobby.joinRoom(client(3), code);
    lobby.enqueue(a);
    lobby.enqueue(b);
    expect(lobby.roomOf(1)).toBe(lobby.roomOf(2));
    expect(lobby.roomOf(1)!.code).not.toBe(code);
  });

  it('forgets a dropped player once their seat is given up', () => {
    lobby.createRoom(client(1));
    lobby.disconnect(1);
    expect(lobby.roomOf(1)).toBeDefined();
    vi.advanceTimersByTime(LOBBY_RECONNECT_SECONDS * 1000);
    expect(lobby.roomOf(1)).toBeUndefined();
  });
});

describe('LobbyService: results', () => {
  function result(room: Room, fields: Partial<BattleResult>): BattleResult {
    return { room, map: 'pvp_01', rated: true, players: [client(1, 1000), client(2, 1000)], winner: 1, reason: EndReason.CONQUEST, duration: 60, ...fields };
  }

  function someRoom() {
    lobby.createRoom(client(50));
    return lobby.roomOf(50)!;
  }

  it('applies Elo to a rated battle and stores it with each player’s change', () => {
    const ratings = lobby.finished(result(someRoom(), { winner: 2 }));
    expect(ratings).toEqual([984, 1016]);
    expect(users.matches[0]).toMatchObject({ rated: true, player1Id: 1, player2Id: 2, winnerId: 2, reason: EndReason.CONQUEST, ratingChange: 16 });
    expect([...users.matches[0].ratingDeltas]).toEqual([
      [1, -16],
      [2, 16],
    ]);
  });

  it('stores a draw with no winner', () => {
    const ratings = lobby.finished(result(someRoom(), { winner: 0, reason: EndReason.TIME, players: [client(1, 1200), client(2, 1000)] }));
    expect(ratings[0]).toBeLessThan(1200); // the favourite loses points for a draw
    expect(users.matches[0].winnerId).toBeNull();
    expect(users.matches[0].ratingDeltas.get(1)).toBe(ratings[0] - 1200);
  });

  it('leaves ratings alone in an unrated battle', () => {
    expect(lobby.finished(result(someRoom(), { rated: false }))).toEqual([1000, 1000]);
    expect(users.matches[0]).toMatchObject({ rated: false, ratingChange: 0 });
    expect([...users.matches[0].ratingDeltas.values()]).toEqual([0, 0]);
  });

  it('keeps the game going when the database fails to store a battle', async () => {
    vi.spyOn(users, 'saveMatch').mockRejectedValue(new Error('db down'));
    const logged = vi.spyOn((lobby as any).logger, 'error').mockImplementation(() => {});
    expect(lobby.finished(result(someRoom(), {}))).toEqual([1016, 984]);
    await vi.waitFor(() => expect(logged).toHaveBeenCalled());
  });

  it('plays a whole battle from the queue to the stored result', () => {
    const a = client(1);
    const b = client(2);
    users.add('p1');
    users.add('p2');
    lobby.enqueue(a);
    lobby.enqueue(b);
    const room = lobby.roomOf(1)!;
    for (const player of [a, b]) {
      room.setLoaded(player.userId);
      room.setReady(player.userId, true);
    }
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    expect(room.state).toBe(RoomState.PLAYING);
    expect(['pvp_01', 'pvp_02']).toContain(a.last('start').map.id);

    room.surrender(1);
    expect(users.matches).toHaveLength(1);
    expect(users.matches[0]).toMatchObject({ rated: true, reason: EndReason.SURRENDER });
    expect(a.last('end').ratings.map((r: { after: number }) => r.after).reduce((x: number, y: number) => x + y)).toBe(2000);
  });
});
