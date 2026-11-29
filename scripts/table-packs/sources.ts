import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { BookSource } from './book.ts';

/**
 * Where each library book lives (offline Stage 1220): the 53 campaigns of
 * `fixtures/campaign-library/index.json`, each found under `campaigns/` (one or two folders deep),
 * read in its four-player table edition, or the smallest party it has when there is none.
 */
async function folderOf(root: string, id: string): Promise<string | null> {
  const top = join(root, 'campaigns');
  for (const entry of await readdir(top, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name === id) return `campaigns/${id}`;
    const inner = await readdir(join(top, entry.name), { withFileTypes: true });
    if (inner.some((child) => child.isDirectory() && child.name === id)) {
      return `campaigns/${entry.name}/${id}`;
    }
  }
  return null;
}

const partySize = (file: string): number => {
  const words: Readonly<Record<string, number>> = { three: 3, four: 4, five: 5, six: 6 };
  const match = /^(\d+|three|four|five|six)-players\.json$/.exec(file);
  if (!match?.[1]) return Number.POSITIVE_INFINITY;
  return words[match[1]] ?? Number(match[1]);
};

export async function libraryBooks(root: string): Promise<BookSource[]> {
  const index = JSON.parse(
    await readFile(join(root, 'fixtures/campaign-library/index.json'), 'utf8'),
  ) as { campaigns: string[] };
  const books: BookSource[] = [];
  for (const id of index.campaigns) {
    const dir = await folderOf(root, id);
    if (!dir) throw new Error(`${id}: no folder under campaigns/`);
    const editions = (await readdir(join(root, dir, 'assets/table-editions'))).filter((file) =>
      file.endsWith('.json'),
    );
    const sized = editions
      .map((file) => ({ file, size: partySize(file) }))
      .sort((a, b) => Math.abs(a.size - 4) - Math.abs(b.size - 4) || a.size - b.size);
    const edition = sized[0]?.file;
    if (!edition) throw new Error(`${id}: no table edition`);
    books.push({ id, dir, edition: `assets/table-editions/${edition}` });
  }
  return books;
}
