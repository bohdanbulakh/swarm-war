import { join } from 'node:path';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Settings from the environment (deploy/compose.yml passes them from the server's .env). */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  /** The Unity project's Resources folder: balance.json and PvP maps. In the image it is copied next to the server. */
  resourcesDir: process.env.GAME_RESOURCES ?? join(__dirname, '../../Assets/Resources'),
  migrationsDir: join(__dirname, '../drizzle'),
};
