import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Optional: "npm run dev" here gives hot reload and proxies the API to the Express server.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});
