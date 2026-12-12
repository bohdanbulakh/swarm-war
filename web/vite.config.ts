import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';

// In development the game server (server/, `npm run dev`) answers /api and /ws, and /game/ can come from a
// local WebGL build served by any static server. Both targets can be changed with environment variables.
const api = process.env.API_URL ?? 'http://localhost:3000';
const game = process.env.GAME_URL ?? 'http://localhost:8080';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': api,
      '/ws': { target: api, ws: true },
      '/game': { target: game, rewrite: (path) => path.replace(/^\/game/, '') },
    },
  },
});
