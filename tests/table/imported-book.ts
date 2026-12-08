import { readFile } from 'node:fs/promises';

import { encodePack, readPack } from '../../apps/table/src/packs/format.ts';

export const importedId = 'test-imported-crown';

/** A genuine pack with its own id even when the shipped shelf already contains its source. */
export async function importedBook() {
  const path = new URL('../../apps/table/packs-out/marrow-crown.ltwbook', import.meta.url);
  const pack = await readPack(new Blob([await readFile(path)]));
  const files = await Promise.all(
    pack.header.files.map(async ({ path, type }) => {
      const blob = pack.file(path);
      if (!blob) throw new Error(`Missing ${path}`);
      if (path === 'book.json') {
        const book = JSON.parse(await blob.text()) as { id: string };
        return { path, type, bytes: Buffer.from(JSON.stringify({ ...book, id: importedId })) };
      }
      return { path, type, bytes: new Uint8Array(await blob.arrayBuffer()) };
    }),
  );
  return {
    name: `${importedId}.ltwbook`,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      encodePack({ id: importedId, title: pack.header.title, version: pack.header.version }, files),
    ),
  };
}
