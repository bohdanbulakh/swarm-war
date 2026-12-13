import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Database } from '../src/db/db.module';
import * as schema from '../src/db/schema';
import { EndReason } from '../src/game/enums';
import { UsersService, type MatchRecord } from '../src/users/users.service';

// UsersService against a real PostgreSQL (PGlite, in memory) with the migrations the server applies on start.
let client: PGlite;
let db: ReturnType<typeof drizzle<typeof schema>>;
let service: UsersService;

beforeAll(async () => {
  client = new PGlite();
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: join(__dirname, '../drizzle') });
  service = new UsersService(db as unknown as Database);
});

afterAll(() => client.close());

beforeEach(async () => {
  await db.execute(sql`TRUNCATE matches, users RESTART IDENTITY CASCADE`);
});

function match(fields: Partial<MatchRecord>): MatchRecord {
  return {
    map: 'pvp_01',
    rated: true,
    player1Id: 1,
    player2Id: 2,
    winnerId: 1,
    reason: EndReason.CONQUEST,
    duration: 95.5,
    ratingDeltas: new Map([
      [1, 16],
      [2, -16],
    ]),
    ratingChange: 16,
    ...fields,
  };
}

async function user(id: number) {
  return (await service.findById(id))!;
}

describe('UsersService', () => {
  it('creates a player with the starting rating', async () => {
    const created = await service.create('Bee', 'hash');
    expect(created).toMatchObject({ id: 1, name: 'Bee', nameKey: 'bee', rating: 1000, wins: 0, losses: 0, draws: 0 });
  });

  it('returns null for a name taken in another case instead of throwing', async () => {
    await service.create('Bee', 'hash');
    expect(await service.create('BEE', 'hash2')).toBeNull();
    expect((await service.findByName('bee'))!.passwordHash).toBe('hash');
  });

  it('finds players by name in any case and by id', async () => {
    await service.create('Бджілка', 'hash');
    expect((await service.findByName('БДЖІЛКА'))?.id).toBe(1);
    expect((await service.findById(1))?.name).toBe('Бджілка');
    expect(await service.findByName('nobody')).toBeUndefined();
    expect(await service.findById(99)).toBeUndefined();
  });

  it('moves ratings and counts wins and losses after a rated battle', async () => {
    await service.create('One', 'h');
    await service.create('Two', 'h');
    await service.saveMatch(match({}));
    expect(await user(1)).toMatchObject({ rating: 1016, wins: 1, losses: 0 });
    expect(await user(2)).toMatchObject({ rating: 984, wins: 0, losses: 1 });

    const [stored] = await db.select().from(schema.matches);
    expect(stored).toMatchObject({ map: 'pvp_01', rated: true, player1Id: 1, player2Id: 2, winnerId: 1, reason: 'conquest', duration: 95.5, ratingChange: 16 });
  });

  it('adds to the stored rating, so battles saved one after another both count', async () => {
    await service.create('One', 'h');
    await service.create('Two', 'h');
    await service.saveMatch(match({}));
    await service.saveMatch(match({ winnerId: 2, ratingDeltas: new Map([[1, -10], [2, 10]]), ratingChange: 10 }));
    expect(await user(1)).toMatchObject({ rating: 1006, wins: 1, losses: 1 });
    expect(await user(2)).toMatchObject({ rating: 994, wins: 1, losses: 1 });
  });

  it('counts a draw for both', async () => {
    await service.create('One', 'h');
    await service.create('Two', 'h');
    await service.saveMatch(match({ winnerId: null, reason: EndReason.TIME, ratingDeltas: new Map([[1, 0], [2, 0]]), ratingChange: 0 }));
    expect(await user(1)).toMatchObject({ rating: 1000, draws: 1 });
    expect(await user(2)).toMatchObject({ rating: 1000, draws: 1 });
  });

  it('stores an unrated battle without touching the players', async () => {
    await service.create('One', 'h');
    await service.create('Two', 'h');
    await service.saveMatch(match({ rated: false, reason: EndReason.SURRENDER }));
    expect(await user(1)).toMatchObject({ rating: 1000, wins: 0 });
    const [stored] = await db.select().from(schema.matches);
    expect(stored).toMatchObject({ rated: false, ratingChange: 0, reason: 'surrender' });
  });

  it('stores nothing when a part of the battle cannot be saved', async () => {
    await service.create('One', 'h');
    // player 2 does not exist: the foreign key fails and the whole transaction is rolled back
    await expect(service.saveMatch(match({}))).rejects.toThrow();
    expect(await db.select().from(schema.matches)).toEqual([]);
    expect(await user(1)).toMatchObject({ rating: 1000, wins: 0 });
  });

  it('builds the leaderboard from players with battles, best rating first, ties by id', async () => {
    for (const name of ['A', 'B', 'C', 'D']) await service.create(`${name}aa`, 'h');
    await db.execute(sql`UPDATE users SET rating = 1100, wins = 1 WHERE id = 1`);
    await db.execute(sql`UPDATE users SET rating = 1200, losses = 1 WHERE id = 2`);
    await db.execute(sql`UPDATE users SET rating = 1100, draws = 1 WHERE id = 3`);
    await db.execute(sql`UPDATE users SET rating = 2000 WHERE id = 4`); // never played
    const board = await service.leaderboard(10);
    expect(board.map((row) => row.id)).toEqual([2, 1, 3]);
    expect(board[0]).toEqual({ id: 2, name: 'Baa', rating: 1200, wins: 0, losses: 1, draws: 0 });
    expect(await service.leaderboard(1)).toHaveLength(1);
  });
});
