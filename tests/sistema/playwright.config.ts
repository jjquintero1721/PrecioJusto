import { defineConfig } from '@playwright/test';

/** Pruebas de sistema (PS-*, PUX-*, PA-ACC-01) contra el despliegue local (`docker compose up`). */
export default defineConfig({
  testDir: '.',
  timeout: 180_000,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: '../../docs/evidencias/sistema/resultados-playwright.json' }]],
  use: {
    baseURL: process.env['URL_BASE'] ?? 'http://localhost:8080',
    channel: process.env['NAVEGADOR'] ?? 'msedge',
    viewport: { width: 390, height: 844 },
    locale: 'es-CO',
    permissions: ['geolocation'],
    geolocation: { latitude: 4.5339, longitude: -75.6811, accuracy: 15 },
  },
});
