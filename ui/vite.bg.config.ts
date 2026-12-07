import { defineConfig } from 'vite';

// Segundo paso del build de la UI: la revisión en segundo plano de Android como UN archivo clásico (IIFE).
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'es2020',
    minify: true,
    lib: { entry: 'src/bg.ts', formats: ['iife'], name: 'ChollometroBg', fileName: () => 'bg.js' },
  },
});
