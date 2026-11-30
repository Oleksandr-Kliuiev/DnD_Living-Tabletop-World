import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

import { offlineWorker } from '../../scripts/table-packs/offline-worker.ts';

/**
 * The local client (offline Stage 1210): a static page that needs no server and no network. The
 * starter book's pack is served from `public/packs/` (made by `scripts/table-packs/build.ts`);
 * other books come from `.ltwbook` files the DM adds and stay in the browser on the device.
 * Fonts are inlined so nothing is asked of a font host; the service worker (`scripts/table-packs/offline-worker.ts`) keeps
 * the app and the starter book for the next open without a network.
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const repository = fileURLToPath(new URL('../../', import.meta.url));
const relay = process.env['LTW_RELAY_URL'] ?? 'http://127.0.0.1:4621';

export default defineConfig({
  root: here,
  base: './',
  plugins: [offlineWorker()],
  resolve: { conditions: ['@ltw/source'] },
  // The relay (ADR 0077) beside the page, as the site's proxy routes it: `pnpm --filter @ltw/relay
  // start` on 4621 for local play and the journeys.
  server: { fs: { allow: [repository] }, proxy: { '/relay': relay } },
  preview: { proxy: { '/relay': relay } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1400,
    assetsInlineLimit: (file) => (/\.woff2$/.test(file) ? true : undefined),
  },
});
