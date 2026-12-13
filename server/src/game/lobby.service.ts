import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { config } from '../config';
import { ErrorCode } from '../error-code';
import { loadGameData, type PvpMap } from '../sim/maps';
import type { Balance } from '../sim/types';
import { UsersService } from '../users/users.service';
import { elo } from './elo';
import { Room, type BattleResult, type Client, type RoomHooks } from './room';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I: the code is read off a screen
const MAX_RATING_GAP = 400; // the queue pairs players this close at once, anyone after a wait
const WIDEN_AFTER_MS = 15_000;

interface Waiting {
  client: Client;
  since: number;
}

/**
 * Where players meet: the random queue and the rooms (both random pairs and rooms shared by link).
 * Each player is in at most one place: joining a room or the queue leaves the previous one.
 */
@Injectable()
export class LobbyService implements RoomHooks {
  private readonly logger = new Logger(LobbyService.name);
  private readonly rooms = new Map<string, Room>();
  private readonly roomOfUser = new Map<number, Room>();
  private queue: Waiting[] = [];
  private readonly maps: PvpMap[];
  readonly balance: Balance;
  private readonly queueTimer: NodeJS.Timeout;

  constructor(private readonly users: UsersService) {
    ({ maps: this.maps, balance: this.balance } = loadGameData(config.resourcesDir));
    this.logger.log(`PvP maps: ${this.maps.map((map) => map.id).join(', ')}`);
    // Players who waited long enough are paired regardless of rating.
    this.queueTimer = setInterval(() => this.matchQueue(), 3000);
  }

  onModuleDestroy() {
    clearInterval(this.queueTimer);
    for (const room of this.rooms.values()) room.dispose();
  }

  // ---------- queue ----------
  enqueue(client: Client): void {
    this.leaveAll(client.userId);
    this.queue.push({ client, since: Date.now() });
    client.send('queued', { players: this.queue.length });
    this.matchQueue();
  }

  leaveQueue(userId: number): void {
    this.queue = this.queue.filter((waiting) => waiting.client.userId !== userId);
  }

  private matchQueue(): void {
    const now = Date.now();
    for (let i = 0; i < this.queue.length; i++) {
      const a = this.queue[i];
      const patient = now - a.since > WIDEN_AFTER_MS;
      const j = this.queue.findIndex(
        (b, index) => index > i && (patient || now - b.since > WIDEN_AFTER_MS || Math.abs(a.client.rating - b.client.rating) <= MAX_RATING_GAP),
      );
      if (j < 0) continue;
      const b = this.queue[j];
      this.queue.splice(j, 1);
      this.queue.splice(i, 1);
      i--;
      // Who plays which side is decided by a coin toss.
      const [first, second] = Math.random() < 0.5 ? [a.client, b.client] : [b.client, a.client];
      const room = this.newRoom(true);
      this.enter(room, first);
      this.enter(room, second);
    }
  }

  // ---------- rooms ----------
  createRoom(client: Client): void {
    this.leaveAll(client.userId);
    this.enter(this.newRoom(false), client);
  }

  joinRoom(client: Client, code: string): void {
    const room = this.rooms.get(code);
    if (room?.has(client.userId)) return room.reconnect(client);
    if (!room || room.fromQueue) return client.send('error', { code: ErrorCode.ROOM_NOT_FOUND });
    if (room.isFull) return client.send('error', { code: ErrorCode.ROOM_FULL });
    this.leaveAll(client.userId);
    this.enter(room, client);
  }

  /** The room the player sits in, to reconnect them after a dropped connection. */
  roomOf(userId: number): Room | undefined {
    const room = this.roomOfUser.get(userId);
    if (room && !room.has(userId)) this.roomOfUser.delete(userId); // the seat was given up while they were away
    return room?.has(userId) ? room : undefined;
  }

  leaveAll(userId: number): void {
    this.leaveQueue(userId);
    const room = this.roomOfUser.get(userId);
    if (room) {
      this.roomOfUser.delete(userId);
      room.leave(userId);
    }
  }

  disconnect(userId: number): void {
    this.leaveQueue(userId);
    const room = this.roomOfUser.get(userId);
    room?.disconnect(userId);
    if (room && !room.has(userId)) this.roomOfUser.delete(userId);
  }

  private newRoom(fromQueue: boolean): Room {
    let code: string;
    do code = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
    while (this.rooms.has(code));
    const room = new Room(code, fromQueue, this);
    this.rooms.set(code, room);
    return room;
  }

  private enter(room: Room, client: Client): void {
    this.roomOfUser.set(client.userId, room);
    room.join(client);
  }

  // ---------- RoomHooks ----------
  pickMap(): PvpMap {
    return this.maps[randomInt(this.maps.length)];
  }

  closed(room: Room): void {
    this.rooms.delete(room.code);
    for (const [userId, userRoom] of this.roomOfUser) if (userRoom === room) this.roomOfUser.delete(userId);
  }

  finished(result: BattleResult): [number, number] {
    const [one, two] = result.players;
    let ratings: [number, number] = [one.rating, two.rating];
    if (result.rated) ratings = elo(one.rating, two.rating, result.winner === 1 ? 1 : result.winner === 2 ? 0 : 0.5);
    const winnerId = result.winner === 0 ? null : result.players[result.winner - 1].userId;
    this.users
      .saveMatch({
        map: result.map,
        rated: result.rated,
        player1Id: one.userId,
        player2Id: two.userId,
        winnerId,
        reason: result.reason,
        duration: result.duration,
        ratingDeltas: new Map([
          [one.userId, ratings[0] - one.rating],
          [two.userId, ratings[1] - two.rating],
        ]),
        ratingChange: Math.abs(ratings[0] - one.rating),
      })
      .catch((error) => this.logger.error(`Could not save the battle in room ${result.room.code}`, error));
    return ratings;
  }
}
