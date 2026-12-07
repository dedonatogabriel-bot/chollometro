import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  define: { __VERSION__: JSON.stringify('0.0.0-test') },
  test: { environment: 'jsdom', globals: false },
});
