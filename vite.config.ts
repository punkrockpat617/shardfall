import { defineConfig } from 'vite';

// base: './' keeps asset paths relative, so the built game can be dropped
// straight onto itch.io, GitHub Pages, or any plain static host.
export default defineConfig({
  base: './',
  server: { host: true, port: 5173 },
  build: { target: 'es2020' },
});
