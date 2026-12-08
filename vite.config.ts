import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// base: './' keeps asset paths relative, so the built game can be dropped
// straight onto itch.io, GitHub Pages, or any plain static host.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'es2020' },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
  },
  plugins: [
    VitePWA({
      // public/manifest.webmanifest is hand-written; the plugin only builds and
      // manages the service worker.
      manifest: false,
      injectRegister: null,
      // A new deploy installs immediately but reloads the page only when a run
      // is not in progress (see src/pwa.ts).
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
