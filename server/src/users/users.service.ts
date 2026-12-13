import { Inject, Injectable } from '@nestjs/common';
import { desc, eq, gt, or, sql } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module';
import { matches, users, type User } from '../db/schema';
import type { EndReason } from '../game/enums';

export interface PublicUser {
  id: number;
  name: string;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface MatchRecord {
  map: string;
  rated: boolean;
  player1Id: number;
  player2Id: number;
  winnerId: number | null;
  reason: EndReason;
  duration: number;
  /** how much each player's rating moves, by user id (rated battles only); added to the stored rating, so a write
   * based on a stale in-memory rating cannot undo an earlier battle */
  ratingDeltas: Map<number, number>;
  /** points the winner gained (rated battles only) */
  ratingChange: number;
}

export function toPublic(user: User): PublicUser {
  const { id, name, rating, wins, losses, draws } = user;
  return { id, name, rating, wins, losses, draws };
}

@Injectable()
export class UsersService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async create(name: string, passwordHash: string): Promise<User | null> {
    const rows = await this.db
      .insert(users)
      .values({ name, nameKey: name.toLowerCase(), passwordHash })
      .onConflictDoNothing({ target: users.nameKey })
      .returning();
    return rows[0] ?? null;
  }

  async findByName(name: string): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: eq(users.nameKey, name.toLowerCase()) });
  }

  async findById(id: number): Promise<User | undefined> {
    return this.db.query.users.findFirst({ where: eq(users.id, id) });
  }

  /** Players who have finished at least one rated battle, best first. */
  async leaderboard(limit: number): Promise<PublicUser[]> {
    const rows = await this.db
      .select()
      .from(users)
      .where(or(gt(users.wins, 0), gt(users.losses, 0), gt(users.draws, 0)))
      .orderBy(desc(users.rating), users.id)
      .limit(limit);
    return rows.map(toPublic);
  }

  /** Stores a finished battle; a rated one also moves both players' ratings and win counts. */
  async saveMatch(match: MatchRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(matches).values({
        map: match.map,
        rated: match.rated,
        player1Id: match.player1Id,
        player2Id: match.player2Id,
        winnerId: match.winnerId,
        reason: match.reason,
        duration: match.duration,
        ratingChange: match.rated ? match.ratingChange : 0,
      });
      if (!match.rated) return;
      for (const id of [match.player1Id, match.player2Id]) {
        const result = match.winnerId === null ? 'draws' : match.winnerId === id ? 'wins' : 'losses';
        await tx
          .update(users)
          .set({ rating: sql`${users.rating} + ${match.ratingDeltas.get(id)!}`, [result]: sql`${users[result]} + 1` })
          .where(eq(users.id, id));
      }
    });
  }
}
