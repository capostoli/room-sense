import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // Relative asset paths. The build then works at the site root and in a
  // sub-folder, for example https://<user>.github.io/room-sense/.
  base: './',
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  // The photo scan loads the Anthropic SDK only when a scan starts. Without this line, the dev
  // server finds the SDK late and loads the page again in the middle of the first scan.
  optimizeDeps: { include: ['@anthropic-ai/sdk'] },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
