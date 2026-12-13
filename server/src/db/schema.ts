import { boolean, index, integer, pgEnum, pgTable, real, serial, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { EndReason } from '../game/enums';

export const endReason = pgEnum('end_reason', EndReason);

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    /** Lower-case name: names are unique regardless of case. */
    nameKey: text('name_key').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    rating: integer('rating').notNull().default(1000),
    wins: integer('wins').notNull().default(0),
    losses: integer('losses').notNull().default(0),
    draws: integer('draws').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('users_rating_idx').on(table.rating)],
);

export const matches = pgTable('matches', {
  id: uuid('id').primaryKey().defaultRandom(),
  map: text('map').notNull(),
  rated: boolean('rated').notNull(),
  player1Id: integer('player1_id').notNull().references(() => users.id),
  player2Id: integer('player2_id').notNull().references(() => users.id),
  /** null for a draw */
  winnerId: integer('winner_id').references(() => users.id),
  reason: endReason('reason').notNull(),
  duration: real('duration').notNull(),
  ratingChange: integer('rating_change').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
