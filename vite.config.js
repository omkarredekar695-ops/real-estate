import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: run `node server/src/index.js` and `npm run dev`; /api is proxied to the Node server.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3000' } },
});
