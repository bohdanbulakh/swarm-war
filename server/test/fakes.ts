import { EventEmitter } from 'node:events';
import type { User } from '../src/db/schema';
import { toPublic, type MatchRecord, type PublicUser, type UsersService } from '../src/users/users.service';

/** UsersService over an array, for tests that do not need the database. */
export class FakeUsers implements Pick<UsersService, 'create' | 'findByName' | 'findById' | 'leaderboard' | 'saveMatch'> {
  readonly users: User[] = [];
  readonly matches: MatchRecord[] = [];

  async create(name: string, passwordHash: string): Promise<User | null> {
    if (this.users.some((user) => user.name.toLowerCase() === name.toLowerCase())) return null;
    const user: User = {
      id: this.users.length + 1,
      name,
      nameKey: name.toLowerCase(),
      passwordHash,
      rating: 1000,
      wins: 0,
      losses: 0,
      draws: 0,
      createdAt: new Date(),
    };
    this.users.push(user);
    return user;
  }

  async findByName(name: string) {
    return this.users.find((user) => user.nameKey === name.toLowerCase());
  }

  async findById(id: number) {
    return this.users.find((user) => user.id === id);
  }

  async leaderboard(limit: number): Promise<PublicUser[]> {
    return this.users
      .filter((user) => user.wins + user.losses + user.draws > 0)
      .sort((a, b) => b.rating - a.rating || a.id - b.id)
      .slice(0, limit)
      .map(toPublic);
  }

  async saveMatch(match: MatchRecord) {
    this.matches.push(match);
  }

  /** Adds a user without going through sign-up. */
  add(name: string, fields: Partial<User> = {}): User {
    const user: User = { id: this.users.length + 1, name, nameKey: name.toLowerCase(), passwordHash: '-', rating: 1000, wins: 0, losses: 0, draws: 0, createdAt: new Date(), ...fields };
    this.users.push(user);
    return user;
  }

  asService(): UsersService {
    return this as unknown as UsersService;
  }
}

/** Just enough of a `ws` WebSocket for GameGateway: records what it was sent and how it was closed. */
export class FakeSocket extends EventEmitter {
  readonly OPEN = 1;
  readonly CLOSED = 3;
  readyState = 1;
  readonly sent: { event: string; data: any }[] = [];
  closedWith?: { code: number; reason: string };
  pings = 0;
  terminated = false;

  send(text: string) {
    this.sent.push(JSON.parse(text));
  }

  close(code: number, reason: string) {
    this.closedWith = { code, reason };
    this.readyState = this.CLOSED;
  }

  ping() {
    this.pings++;
  }

  terminate() {
    this.terminated = true;
    this.readyState = this.CLOSED;
  }

  last(event: string) {
    return [...this.sent].reverse().find((message) => message.event === event)?.data;
  }

  events() {
    return this.sent.map((message) => message.event);
  }
}
