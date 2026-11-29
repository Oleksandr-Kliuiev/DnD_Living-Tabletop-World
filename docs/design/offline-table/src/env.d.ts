/** The link a player's phone opens from the DM's QR code (vite.config.ts, `DEMO_LINK`). */
declare const __DEMO_LINK__: string;

declare module '*.css';

declare module '*.webp?url' {
  const url: string;
  export default url;
}
