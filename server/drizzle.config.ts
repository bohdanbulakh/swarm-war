import { defineConfig } from 'drizzle-kit';

// Migrations are generated from src/db/schema.ts (npm run db:generate) and applied by the server on start.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
