import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev: `npm run dev` on :5173, API/socket proxied to Express on :5000
// Prod: `npm run build` -> dist/, served by Express (single-service hosting)
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
      '/uploads': 'http://localhost:5000',
    },
  },
});
