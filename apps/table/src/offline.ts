/**
 * Keeps the app for the next open without a network (offline Stage 1210): registers the service
 * worker the build writes (`sw.js`). On the development server there is none and nothing happens.
 */
export function keepOffline(): void {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
