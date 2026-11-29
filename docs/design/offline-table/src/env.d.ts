/** The link a player's phone opens from the DM's QR code (vite.config.ts, `DEMO_LINK`). */
declare const __DEMO_LINK__: string;

declare module '*.css';

declare module '*.webp?url' {
  const url: string;
  export default url;
}

/** Vite's static glob import (only the eager form with a query is used: the dice art). */
interface ImportMeta {
  glob<T = unknown>(
    pattern: string,
    options: { readonly eager: true; readonly query: string; readonly import: string },
  ): Record<string, T>;
}
