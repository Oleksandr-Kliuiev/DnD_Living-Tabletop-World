/**
 * Keeps the app for the next open without a network (offline Stage 1210): registers the service
 * worker the build writes (`sw.js`). On the development server there is none and nothing happens;
 * in LTW DM and LTW Player (`ltw://table`, offline Stage 1280) the app itself carries every file.
 */
export function keepOffline(): void {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
