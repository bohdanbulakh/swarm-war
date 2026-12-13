import type { PvpMap } from '../sim/maps';
import { takeSnapshot } from '../sim/snapshot';
import { SwarmSim } from '../sim/swarm-sim';
import type { Balance } from '../sim/types';
import { ActionKind, EndReason, RoomClosedReason, RoomState } from './enums';
import type { Action } from './protocol';

export const COUNTDOWN_SECONDS = 3;
export const TICK_SECONDS = 0.05; // the battle runs in fixed steps of 50 ms
const SNAPSHOT_EVERY_TICKS = 2; // players get the state 10 times a second
export const TIME_LIMIT_SECONDS = 10 * 60; // then the side with more bees wins
export const RECONNECT_SECONDS = 30; // how long a dropped player's side waits in a battle
export const LOBBY_RECONNECT_SECONDS = 120; // how long a dropped player's seat waits outside a battle (a reload, a switch to a messenger)
export const QUEUE_START_SECONDS = 60; // a random pair must start its first battle within this, or the room closes

/** A signed-in player with an open connection. */
export interface Client {
  userId: number;
  name: string;
  rating: number;
  send(event: string, data: unknown): void;
}

interface Seat {
  client: Client;
  loaded: boolean; // the game has loaded in the player's browser
  ready: boolean; // the player pressed "Start"
  connected: boolean;
  dropTimer?: NodeJS.Timeout;
}


export interface BattleResult {
  room: Room;
  map: string;
  rated: boolean;
  players: [Client, Client];
  winner: 0 | 1 | 2; // side, 0 for a draw
  reason: EndReason;
  duration: number;
}

export interface RoomHooks {
  balance: Balance;
  pickMap(): PvpMap;
  /** Updates ratings (for rated rooms) and stores the battle; returns each side's rating after it. */
  finished(result: BattleResult): [number, number];
  /** The room has nobody left and must be forgotten. */
  closed(room: Room): void;
}


/**
 * Two seats and what happens between them: waiting for the second player, both pressing "Start", the countdown,
 * the battle itself and its result. Side 1 is seat 0, side 2 is seat 1. After a battle both stay for a rematch.
 * Only the first battle of a random-queue pair is rated: rematches and rooms shared by link are unrated, so friends
 * cannot farm points.
 */
export class Room {
  state = RoomState.LOBBY;
  private readonly seats: (Seat | null)[] = [null, null];
  private countdownTimer?: NodeJS.Timeout;
  private startTimer?: NodeJS.Timeout;
  private tickTimer?: NodeJS.Timeout;
  private sim?: SwarmSim;
  private map?: PvpMap;
  private ticks = 0;
  private ratedBattlePlayed = false;

  constructor(
    readonly code: string,
    readonly fromQueue: boolean,
    private readonly hooks: RoomHooks,
  ) {}

  /** Whether the next battle in this room changes ratings. */
  get rated(): boolean {
    return this.fromQueue && !this.ratedBattlePlayed;
  }

  get isFull(): boolean {
    return this.seats.every((seat) => seat !== null);
  }

  get isEmpty(): boolean {
    return this.seats.every((seat) => seat === null);
  }

  has(userId: number): boolean {
    return this.seatIndex(userId) >= 0;
  }

  /** Takes a free seat. Returns false when the room is full. */
  join(client: Client): boolean {
    const free = this.seats.indexOf(null);
    if (free < 0) return false;
    this.seats[free] = { client, loaded: false, ready: false, connected: true };
    this.broadcastRoom();
    // Someone the queue paired with us might never load the game or press "Start": the pair must not wait forever.
    if (this.fromQueue && this.isFull && !this.ratedBattlePlayed) {
      this.startTimer = setTimeout(() => this.closeUnstarted(), QUEUE_START_SECONDS * 1000);
    }
    return true;
  }

  /** The player leaves for good (a button, another room, or a connection that did not come back in time). */
  leave(userId: number): void {
    const index = this.seatIndex(userId);
    if (index < 0) return;
    if (this.state === RoomState.PLAYING) this.end(this.otherSide(index), EndReason.LEFT);
    clearTimeout(this.seats[index]!.dropTimer);
    this.seats[index] = null;
    this.cancelCountdown();

    const other = this.seats[1 - index];
    // A random pair is over when one of them leaves; a link room keeps waiting for someone with the link.
    if (this.fromQueue && other) {
      other.client.send('roomClosed', { reason: RoomClosedReason.OPPONENT_LEFT });
      this.seats[1 - index] = null;
    }
    if (this.isEmpty) {
      this.dispose();
      this.hooks.closed(this);
    } else this.broadcastRoom();
  }

  /**
   * The connection dropped: the seat waits for the player to come back, then they leave. Outside a battle the wait is
   * longer, and the player starts over: their game loads again and they press "Start" again.
   */
  disconnect(userId: number): void {
    const index = this.seatIndex(userId);
    if (index < 0) return;
    const seat = this.seats[index]!;
    seat.connected = false;
    const inBattle = this.state === RoomState.PLAYING;
    if (!inBattle) {
      seat.loaded = false;
      seat.ready = false;
      this.cancelCountdown();
    }
    seat.dropTimer = setTimeout(() => this.leave(userId), (inBattle ? RECONNECT_SECONDS : LOBBY_RECONNECT_SECONDS) * 1000);
    this.broadcastRoom();
  }

  /** The same player is back with a new connection: the seat and the battle carry on. */
  reconnect(client: Client): void {
    const index = this.seatIndex(client.userId);
    if (index < 0) return;
    const seat = this.seats[index]!;
    clearTimeout(seat.dropTimer);
    // The seat's rating already holds the results of this room's battles, which may not be stored yet
    client.rating = seat.client.rating;
    seat.client = client;
    seat.connected = true;
    this.broadcastRoom();
    if (this.state === RoomState.PLAYING) this.sendStart(index);
  }

  setLoaded(userId: number): void {
    const seat = this.seats[this.seatIndex(userId)];
    if (!seat || seat.loaded) return;
    seat.loaded = true;
    this.broadcastRoom();
    this.tryCountdown();
  }

  setReady(userId: number, ready: boolean): void {
    const seat = this.seats[this.seatIndex(userId)];
    if (!seat || this.state === RoomState.PLAYING || seat.ready === ready) return;
    seat.ready = ready;
    if (!ready) this.cancelCountdown();
    this.broadcastRoom();
    this.tryCountdown();
  }

  action(userId: number, action: Action): void {
    const index = this.seatIndex(userId);
    if (index < 0 || this.state !== RoomState.PLAYING || !this.sim) return;
    const side = index + 1;
    if (action.kind === ActionKind.ROUTE) this.sim.toggleRoute(side, action.from, action.to);
    else this.sim.upgrade(side, action.node);
  }

  surrender(userId: number): void {
    const index = this.seatIndex(userId);
    if (index >= 0 && this.state === RoomState.PLAYING) this.end(this.otherSide(index), EndReason.SURRENDER);
  }

  dispose(): void {
    this.cancelCountdown();
    clearTimeout(this.startTimer);
    clearInterval(this.tickTimer);
    for (const seat of this.seats) clearTimeout(seat?.dropTimer);
  }

  // ---------- the course of a battle ----------
  private tryCountdown(): void {
    if (this.state !== RoomState.LOBBY || !this.seats.every((seat) => seat?.connected && seat.loaded && seat.ready)) return;
    this.state = RoomState.COUNTDOWN;
    this.map = this.hooks.pickMap();
    this.seats.forEach((seat, index) => seat!.client.send('countdown', { seconds: COUNTDOWN_SECONDS, map: this.mapInfo(), you: index + 1 }));
    this.broadcastRoom();
    this.countdownTimer = setTimeout(() => this.start(), COUNTDOWN_SECONDS * 1000);
  }

  private cancelCountdown(): void {
    if (this.state !== RoomState.COUNTDOWN) return;
    clearTimeout(this.countdownTimer);
    this.state = RoomState.LOBBY;
    this.broadcast('countdownCancelled', {});
  }

  private start(): void {
    clearTimeout(this.startTimer);
    this.state = RoomState.PLAYING;
    this.sim = new SwarmSim(this.map!.level, this.hooks.balance, Math.floor(Math.random() * 2 ** 31));
    this.ticks = 0;
    this.seats.forEach((_, index) => this.sendStart(index));
    this.broadcastRoom();
    this.tickTimer = setInterval(() => this.tick(), TICK_SECONDS * 1000);
  }

  private tick(): void {
    const sim = this.sim!;
    sim.update(TICK_SECONDS);
    this.ticks++;
    if (sim.isOver) return this.end(sim.winner as 0 | 1 | 2, EndReason.CONQUEST);
    if (sim.time >= TIME_LIMIT_SECONDS) {
      const difference = sim.strength(1) - sim.strength(2);
      return this.end(difference > 0 ? 1 : difference < 0 ? 2 : 0, EndReason.TIME);
    }
    if (this.ticks % SNAPSHOT_EVERY_TICKS === 0) this.broadcast('snapshot', takeSnapshot(sim));
  }

  private end(winner: 0 | 1 | 2, reason: EndReason): void {
    if (this.state !== RoomState.PLAYING) return;
    clearInterval(this.tickTimer);
    const sim = this.sim!;
    sim.finish(winner);
    const players = this.seats.map((seat) => seat!.client) as [Client, Client];
    const before = players.map((player) => player.rating);
    const rated = this.rated;
    this.ratedBattlePlayed = true;
    const after = this.hooks.finished({
      room: this,
      map: this.map!.id,
      rated,
      players,
      winner,
      reason,
      duration: sim.time,
    });
    players.forEach((player, index) => (player.rating = after[index]));

    this.state = RoomState.LOBBY;
    for (const seat of this.seats) seat!.ready = false;
    const ratings = players.map((_, index) => ({ side: index + 1, before: before[index], after: after[index] }));
    this.seats.forEach((seat, index) => seat!.client.send('end', { winner, reason, you: index + 1, rated, ratings, snapshot: takeSnapshot(sim) }));
    this.sim = undefined;
    this.broadcastRoom();
  }

  /** The random pair never started its first battle: both seats are given up, as if both had left. */
  private closeUnstarted(): void {
    if (this.state === RoomState.PLAYING || this.ratedBattlePlayed) return;
    this.dispose(); // before the seats are emptied: it stops their reconnect timers
    for (const seat of this.seats) if (seat?.connected) seat.client.send('roomClosed', { reason: RoomClosedReason.START_TIMEOUT });
    this.seats.fill(null);
    this.hooks.closed(this);
  }

  // ---------- messages ----------
  private sendStart(index: number): void {
    const seat = this.seats[index];
    if (seat?.connected) seat.client.send('start', { map: this.mapInfo(), you: index + 1, snapshot: takeSnapshot(this.sim!) });
  }

  private mapInfo() {
    const map = this.map!;
    return { id: map.id, name: map.level.name, nameEn: map.level.nameEn, level: map.level };
  }

  private broadcastRoom(): void {
    const players = this.seats.map((seat, index) =>
      seat
        ? { side: index + 1, name: seat.client.name, rating: seat.client.rating, loaded: seat.loaded, ready: seat.ready, connected: seat.connected }
        : null,
    );
    this.seats.forEach((seat, index) => {
      if (seat?.connected) seat.client.send('room', { code: this.code, rated: this.rated, fromQueue: this.fromQueue, state: this.state, you: index + 1, players });
    });
  }

  private broadcast(event: string, data: unknown): void {
    for (const seat of this.seats) if (seat?.connected) seat.client.send(event, data);
  }

  private seatIndex(userId: number): number {
    return this.seats.findIndex((seat) => seat?.client.userId === userId);
  }

  private otherSide(index: number): 1 | 2 {
    return index === 0 ? 2 : 1;
  }
}
