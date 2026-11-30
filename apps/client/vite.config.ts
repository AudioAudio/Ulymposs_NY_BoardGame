import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
    // 로컬 개발: /api 요청(WebSocket 포함)을 wrangler dev(8787)로 넘긴다.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', ws: true, changeOrigin: true },
    },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
});
