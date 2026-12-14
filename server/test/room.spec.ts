import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { elo } from '../src/game/elo';
import { COUNTDOWN_SECONDS, LOBBY_RECONNECT_SECONDS, QUEUE_START_SECONDS, RECONNECT_SECONDS, Room, type BattleResult, type Client, type RoomHooks } from '../src/game/room';
import { defaultBalance } from '../src/sim/types';
import { NodeKind } from '../src/sim/types';
import { ActionKind, EndReason, RoomClosedReason, RoomState } from '../src/game/enums';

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

function hooks() {
  const results: BattleResult[] = [];
  const closedRooms: Room[] = [];
  const value: RoomHooks & { results: BattleResult[]; closedRooms: Room[] } = {
    balance: defaultBalance,
    results,
    closedRooms,
    pickMap: () => ({
      id: 'duel',
      level: { nodes: [{ kind: NodeKind.HIVE, x: 100, y: 300, owner: 1, count: 10 }, { kind: NodeKind.HIVE, x: 860, y: 300, owner: 2, count: 10 }] },
    }),
    finished: (result) => {
      results.push(result);
      return [result.players[0].rating + 5, result.players[1].rating - 5];
    },
    closed: (room) => closedRooms.push(room),
  };
  return value;
}

function readyBoth(room: Room, a: Client, b: Client) {
  for (const player of [a, b]) {
    room.setLoaded(player.userId);
    room.setReady(player.userId, true);
  }
}

describe('Room', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts only after both are loaded and ready, with a countdown', () => {
    const room = new Room('ABCDEF', true, hooks());
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.setLoaded(1);
    room.setReady(1, true);
    expect(room.state).toBe(RoomState.LOBBY); // alone

    room.join(b);
    room.setReady(2, true);
    expect(room.state).toBe(RoomState.LOBBY); // b's game has not loaded yet
    room.setLoaded(2);
    expect(room.state).toBe(RoomState.COUNTDOWN);
    expect(a.last('countdown')).toMatchObject({ seconds: COUNTDOWN_SECONDS, you: 1 });
    expect(b.last('countdown')).toMatchObject({ you: 2 });

    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    expect(room.state).toBe(RoomState.PLAYING);
    expect(a.last('start').map.id).toBe('duel');
    vi.advanceTimersByTime(200);
    expect(b.last('snapshot').nodes).toHaveLength(2);
    room.dispose();
  });

  it('cancels the countdown when a player takes back "ready"', () => {
    const room = new Room('ABCDEF', false, hooks());
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    room.setReady(2, false);
    expect(room.state).toBe(RoomState.LOBBY);
    expect(a.last('countdownCancelled')).toBeDefined();
    vi.advanceTimersByTime(5000);
    expect(room.state).toBe(RoomState.LOBBY);
  });

  it('applies actions only to the sender’s side and ends on surrender', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);

    room.action(2, { kind: ActionKind.ROUTE, from: 0, to: 1 }); // not b's hive
    room.action(1, { kind: ActionKind.ROUTE, from: 0, to: 1 });
    vi.advanceTimersByTime(100);
    expect(a.last('snapshot').nodes[0].r).toEqual([1]);

    room.surrender(1);
    expect(h.results[0]).toMatchObject({ winner: 2, reason: EndReason.SURRENDER, rated: true });
    expect(b.last('end')).toMatchObject({ winner: 2, you: 2, ratings: [{ side: 1, before: 1000, after: 1005 }, { side: 2, before: 1000, after: 995 }] });
    expect(room.state).toBe(RoomState.LOBBY); // both stay for a rematch
    expect(a.rating).toBe(1005);
  });

  it('rates only the first battle of a queue pair; rematches are unrated', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    for (let battle = 0; battle < 3; battle++) {
      readyBoth(room, a, b);
      vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
      room.surrender(2);
    }
    expect(h.results.map((result) => result.rated)).toEqual([true, false, false]);
    expect(a.last('end').rated).toBe(false);
    expect(a.last('room')).toMatchObject({ rated: false, fromQueue: true });
  });

  it('keeps the seat’s rating when the player comes back with a connection made before the battle ended', () => {
    const room = new Room('ABCDEF', true, hooks());
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    const stale = client(2, 1000); // read from the database before the result was stored
    room.surrender(2);
    room.reconnect(stale);
    expect(stale.rating).toBe(995);
    expect(a.last('room').players[1].rating).toBe(995);
  });

  it('waits for a dropped player, then gives the battle to the other side', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);

    room.disconnect(2);
    vi.advanceTimersByTime((RECONNECT_SECONDS - 1) * 1000);
    const back = client(2);
    room.reconnect(back);
    expect(back.last('start').you).toBe(2);
    expect(room.state).toBe(RoomState.PLAYING);

    room.disconnect(2);
    vi.advanceTimersByTime(RECONNECT_SECONDS * 1000);
    expect(h.results[0]).toMatchObject({ winner: 1, reason: EndReason.LEFT });
    expect(a.last('roomClosed')).toEqual({ reason: RoomClosedReason.OPPONENT_LEFT });
    expect(h.closedRooms).toEqual([room]);
  });

  it('keeps a link room for its owner while they reload the page', () => {
    const h = hooks();
    const room = new Room('ABCDEF', false, h);
    room.join(client(1));
    room.setLoaded(1);
    room.disconnect(1);
    vi.advanceTimersByTime((LOBBY_RECONNECT_SECONDS - 1) * 1000);
    expect(h.closedRooms).toEqual([]);

    const back = client(1);
    room.reconnect(back);
    expect(back.last('room').players[0]).toMatchObject({ connected: true, loaded: false });
    vi.advanceTimersByTime(LOBBY_RECONNECT_SECONDS * 1000);
    expect(h.closedRooms).toEqual([]);
  });

  it('closes a room when its only player does not come back', () => {
    const h = hooks();
    const room = new Room('ABCDEF', false, h);
    room.join(client(1));
    room.disconnect(1);
    vi.advanceTimersByTime(LOBBY_RECONNECT_SECONDS * 1000);
    expect(h.closedRooms).toEqual([room]);
  });

  it('stops the countdown when a player drops and starts it again once they are back and ready', () => {
    const room = new Room('ABCDEF', false, hooks());
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    room.disconnect(2);
    expect(room.state).toBe(RoomState.LOBBY);
    expect(a.last('countdownCancelled')).toEqual({});
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    expect(room.state).toBe(RoomState.LOBBY);

    room.reconnect(client(2));
    room.setLoaded(2);
    room.setReady(2, true);
    expect(room.state).toBe(RoomState.COUNTDOWN);
  });

  it('keeps a link room open for the next guest', () => {
    const h = hooks();
    const room = new Room('ABCDEF', false, h);
    room.join(client(1));
    room.join(client(2));
    expect(room.join(client(3))).toBe(false);
    room.leave(2);
    expect(room.isFull).toBe(false);
    expect(room.join(client(3))).toBe(true);
    room.leave(1);
    room.leave(3);
    expect(h.closedRooms).toEqual([room]);
  });
});

describe('Room: a random pair that does not start', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('closes for both when one never loads the game', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    room.setLoaded(1);
    room.setReady(1, true);
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 1000 - 1);
    expect(h.closedRooms).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(a.last('roomClosed')).toEqual({ reason: RoomClosedReason.START_TIMEOUT });
    expect(b.last('roomClosed')).toEqual({ reason: RoomClosedReason.START_TIMEOUT });
    expect(h.closedRooms).toEqual([room]);
    expect(room.has(1) || room.has(2)).toBe(false);
    expect(h.results).toEqual([]); // nobody wins or loses rating for it
  });

  it('closes even when the countdown was taken back again and again', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    room.setReady(2, false);
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 1000);
    expect(h.closedRooms).toEqual([room]);
  });

  it('does not close once the battle has started, nor between rematches', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    const a = client(1);
    const b = client(2);
    room.join(a);
    room.join(b);
    readyBoth(room, a, b);
    vi.advanceTimersByTime(COUNTDOWN_SECONDS * 1000);
    room.surrender(1);
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 5000); // both stay in the lobby, thinking about a rematch
    expect(h.closedRooms).toEqual([]);
    expect(a.last('roomClosed')).toBeUndefined();
  });

  it('does not apply to a room shared by link', () => {
    const h = hooks();
    const room = new Room('ABCDEF', false, h);
    room.join(client(1));
    room.join(client(2));
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 5000);
    expect(h.closedRooms).toEqual([]);
  });

  it('stops waiting for a dropped player’s return when it closes', () => {
    const h = hooks();
    const room = new Room('ABCDEF', true, h);
    room.join(client(1));
    room.join(client(2));
    room.disconnect(2);
    vi.advanceTimersByTime(QUEUE_START_SECONDS * 1000);
    expect(h.closedRooms).toEqual([room]);
    vi.advanceTimersByTime(LOBBY_RECONNECT_SECONDS * 1000);
    expect(h.closedRooms).toEqual([room]); // the seat's own timer did not fire a second close
  });
});

describe('elo', () => {
  it('moves equal ratings by 16 and leaves a draw between equals alone', () => {
    expect(elo(1000, 1000, 1)).toEqual([1016, 984]);
    expect(elo(1000, 1000, 0.5)).toEqual([1000, 1000]);
  });

  it('gives more for beating a stronger player', () => {
    expect(elo(1000, 1400, 1)[0] - 1000).toBeGreaterThan(elo(1400, 1000, 1)[0] - 1400);
  });
});
