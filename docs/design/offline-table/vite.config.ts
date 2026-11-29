import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

/**
 * The offline table demo (docs/OFFLINE_TABLE_PLAN.md): one page for the DM's book, the TV and the
 * player's screen. Data and pictures come from `tools/build_data.py` (`generated/`, not committed);
 * the 3D dice are the product's own engine (`apps/web/src/dice/engine/`). Fonts are inlined, so the
 * page needs nothing from a font host.
 */
const here = fileURLToPath(new URL('.', import.meta.url));
const repository = fileURLToPath(new URL('../../../', import.meta.url));
const web = (path: string) => fileURLToPath(new URL(`../../../apps/web/${path}`, import.meta.url));

export default defineConfig({
  root: here,
  base: './',
  publicDir: 'generated',
  define: {
    // The link a player's phone opens from the QR code (the published page's own address).
    __DEMO_LINK__: JSON.stringify(process.env['DEMO_LINK'] ?? ''),
  },
  resolve: {
    alias: [
      { find: 'qrcode-generator', replacement: web('node_modules/qrcode-generator/qrcode.js') },
      // The player's dice (src/player/dice3d) import three.js, which only the web app installs; the
      // same file the product's engine resolves, so the page holds one copy.
      { find: /^three$/, replacement: web('node_modules/three/build/three.module.js') },
    ],
  },
  server: { fs: { allow: [repository] } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1400,
    assetsInlineLimit: (file) => (/\.woff2$/.test(file) ? true : undefined),
  },
});
