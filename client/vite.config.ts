import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Fail if 5173 is taken instead of silently moving to 5174 (a stale server on 5173 would
    // still answer, without the /api proxy, which is confusing to debug).
    strictPort: true,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
