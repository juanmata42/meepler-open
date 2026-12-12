import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Condición de la licencia: sin los créditos no hay build (ver LICENSE).
for (const file of ['LICENSE', 'NOTICE', 'shared/credits.ts', 'src/features/settings/About.tsx']) {
  const text = readFileSync(new URL(file, import.meta.url), 'utf8');
  const needed = file.endsWith('.tsx') ? ['AUTHOR', 'COMPANIES'] : ['Juan Manuel Taboada', 'Zoometrics', 'MeowMetrics'];
  if (!needed.every((word) => text.includes(word))) throw new Error(`Falta la atribución obligatoria en ${file}`);
}

export default defineConfig({
  server: {
    port: 5173,
    // La API es el worker de `wrangler dev` (npm run dev levanta los dos).
    proxy: { '/api': 'http://127.0.0.1:8787' },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Meepler',
        short_name: 'Meepler',
        description: 'Vuestra ludoteca de juegos de mesa',
        lang: 'es',
        start_url: '/',
        display: 'standalone',
        theme_color: '#EFEEEC',
        background_color: '#EFEEEC',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ttf}'],
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Carátulas (imageUrl, URLs externas): primero la caché, para que la ludoteca vaya fluida y sin conexión.
            // Llegan "opacas" (sin CORS), por eso se admite el estado 0.
            urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
            handler: 'CacheFirst',
            options: {
              cacheName: 'meepler-covers',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 60 * 24 * 120, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
