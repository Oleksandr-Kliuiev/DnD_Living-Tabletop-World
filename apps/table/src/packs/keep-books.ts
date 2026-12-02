/**
 * Keeping a library book for play without a network, in a browser (offline Stage 1330). The web
 * version's first open keeps only its starter books; the DM keeps any other book with one press:
 * the page puts every file the book lists (`packs/<id>/files.json`) into the `ltw-table-books`
 * cache, which the service worker answers from and no new build deletes. A marker with the book's
 * version tells a kept book from an older copy, which is dropped. In LTW DM the app carries every
 * book and none of this is needed.
 */
const CACHE = 'ltw-table-books';

const marker = (id: string) => `packs/${id}/.kept-version`;

export function canKeepBooks(): boolean {
  return /^https?:$/.test(location.protocol) && 'caches' in window && 'serviceWorker' in navigator;
}

let firstOpen: Promise<ReadonlySet<string>> | null = null;
/** The books the first open keeps already (`packs/precache.json`). */
export function keptFromTheStart(): Promise<ReadonlySet<string>> {
  firstOpen ??= fetch('packs/precache.json')
    .then((answer) => (answer.ok ? (answer.json() as Promise<string[]>) : []))
    .then((ids) => new Set(ids))
    .catch(() => new Set<string>());
  return firstOpen;
}

/** Whether this version of the book is kept; an older kept copy is dropped. */
export async function isKept(id: string, version: string): Promise<boolean> {
  if (!canKeepBooks()) return false;
  if ((await keptFromTheStart()).has(id)) return true;
  const cache = await caches.open(CACHE);
  const answer = await cache.match(marker(id));
  if (!answer) return false;
  if ((await answer.text()) === version) return true;
  for (const request of await cache.keys())
    if (new URL(request.url).pathname.includes(`/packs/${id}/`)) await cache.delete(request);
  return false;
}

/** Keeps every file of the book; `progress` hears how many of how many are kept. */
export async function keepBookOffline(
  id: string,
  version: string,
  progress: (done: number, total: number) => void,
): Promise<void> {
  const answer = await fetch(`packs/${id}/files.json`);
  if (!answer.ok) throw new Error(`files of ${id}: ${String(answer.status)}`);
  const files = ((await answer.json()) as string[]).map((path) => `packs/${id}/${path}`);
  const cache = await caches.open(CACHE);
  for (let i = 0; i < files.length; i += 8) {
    await cache.addAll(files.slice(i, i + 8));
    progress(Math.min(files.length, i + 8), files.length);
  }
  await cache.put(marker(id), new Response(version));
}

/**
 * A book the DM opens while there is a network is kept for the next time without one (offline
 * Stage 1440): nobody has to remember the shelf's button before leaving for a place with no
 * network. Quiet: a failure leaves the book as it was, and the shelf says which books are kept.
 */
export async function keepOpened(id: string, version: string): Promise<void> {
  if (!canKeepBooks() || !navigator.onLine) return;
  try {
    if (await isKept(id, version)) return;
    await keepBookOffline(id, version, () => undefined);
  } catch {
    // Not kept this time: the next open with a network tries again.
  }
}
