import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'PrecioJusto',
        short_name: 'PrecioJusto',
        description: 'Compara y comparte precios de tiendas y supermercados de Armenia y el Quindío',
        lang: 'es-CO',
        theme_color: '#12372A',
        background_color: '#F4F7F5',
        display: 'standalone',
        start_url: '/',
        // PNG para Android e iPhone (generados con tools/src/iconos-pwa.ts); el SVG para navegadores de escritorio.
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icono.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        navigateFallback: '/index.html',
        // Las páginas que sirve la API (pasarela simulada y retorno del pago) no se reemplazan por la PWA.
        // Los documentos legales (PDF) se abren tal cual, sin que el service worker los reemplace por la app.
        navigateFallbackDenylist: [/^\/api\//, /^\/legal\//],
        // Solo el subconjunto latino de las fuentes: las demás se descargan si alguna vez se necesitan.
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-wght-*.woff2'],
        // Las consultas de la API van siempre a la red; las teselas no se precargan (política de OSM).
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith('/api/v1/productos'), handler: 'NetworkFirst', options: { cacheName: 'productos', expiration: { maxEntries: 50, maxAgeSeconds: 86_400 } } }],
      },
    }),
  ],
  resolve: {
    alias: {
      '@pj/domain': path.resolve(__dirname, '../domain/src/index.ts'),
      '@pj/contracts': path.resolve(__dirname, '../contracts/src/index.ts'),
    },
  },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  build: { sourcemap: true },
});
