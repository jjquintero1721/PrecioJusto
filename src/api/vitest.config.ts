import path from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// SWC conserva los metadatos de decoradores que NestJS necesita para la inyección de dependencias.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'commonjs' } })],
  resolve: {
    alias: {
      '@pj/domain': path.resolve(__dirname, '../domain/src/index.ts'),
      '@pj/contracts': path.resolve(__dirname, '../contracts/src/index.ts'),
    },
  },
  test: {
    include: ['src/**/*.spec.ts'],
    testTimeout: 60_000,
    hookTimeout: 180_000,
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/pruebas/**', 'src/semillas/**', 'src/main.ts', 'src/worker.ts', 'src/openapi/exportar.ts'],
      reporter: ['text', 'json-summary', 'lcov'],
    },
  },
});
