import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../../', import.meta.url);
const pilot = new URL('docs/design/lighthouse-shelf/', root);
const source = new URL('apps/web/offline/', root);
const read = (directory, name) => readFile(new URL(name, directory));

// This directory is also the complete portable edition, including its licences.
// The allowlist is shared by the preview and the build.
export async function edition() {
  const files = new Map();
  files.set('index.html', await read(root, 'apps/web/index.html'));
  files.set('NOTICE.txt', await read(root, 'NOTICE.md'));
  async function copy(directory, names, prefix = '') {
    await Promise.all(
      names.map(async (name) => files.set(prefix + name, await read(directory, name))),
    );
  }
  await copy(
    source,
    (await readdir(source)).filter((name) => /\.(html|js|css)$/.test(name)),
  );
  await copy(pilot, [
    'icons.js',
    'dice-assets.js',
    'scene-cues.js',
    'data/cast.generated.js',
    'data/player-heroes.generated.js',
    'data/materials.generated.js',
    'runtime/dice3d.min.js',
    'runtime/THIRD_PARTY_LICENSES.txt',
  ]);
  const artwork = (await readdir(new URL('art/', pilot))).filter(
    (name) =>
      /^(place-|map-|portrait-|item-d(?:6|20)\.|archipelago\.|moment\.|desk\.|vellum\.)/.test(
        name,
      ) && name.endsWith('.webp'),
  );
  await copy(new URL('art/', pilot), artwork, 'art/');
  await copy(
    new URL('fonts/', pilot),
    (await readdir(new URL('fonts/', pilot))).filter((name) => /\.(woff2|txt)$/.test(name)),
    'fonts/',
  );
  const book = JSON.parse(await read(root, 'fixtures/campaign-library/lighthouse/book.json'));
  const artRoot = new URL('campaigns/lighthouse/assets/', root);
  const manifest = JSON.parse(await read(artRoot, 'manifest.json'));
  const plateIds = ['notebook', 'seed', 'mirror', 'bridge', 'tuning', 'dawn'];
  const plates = manifest.assets
    .filter((p) => plateIds.includes(p.id))
    .map((p) => ({
      art: p.id,
      title: p.title,
      chapter: p.revealFromEvening,
    }));
  await Promise.all(
    plates.map(async (p) =>
      files.set('art/event-' + p.art + '.webp', await read(artRoot, 'runtime/' + p.art + '.webp')),
    ),
  );
  files.set(
    'data/dm-book.js',
    Buffer.from(
      `window.DMBook = ${JSON.stringify(book)};\nwindow.Lighthouse = ${JSON.stringify({ plates })};\n`,
    ),
  );
  return files;
}
