import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { BRAND } from './shared/brand';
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
    { name: 'brand-title', transformIndexHtml: (html) => html.replace('<title>Meepler</title>', () => `<title>${BRAND.name.replaceAll('<', '&lt;')}</title>`) },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', ...(BRAND.logo ? [BRAND.logo] : [])],
      manifest: {
        name: BRAND.name,
        short_name: BRAND.name,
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
        // Pulsación larga en el icono de la app: directo a elegir a qué jugar.
        shortcuts: [{ name: 'Jugar', short_name: 'Jugar', description: '¿A qué jugamos?', url: '/jugar', icons: [{ src: 'pwa-192.png', sizes: '192x192', type: 'image/png' }] }],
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
