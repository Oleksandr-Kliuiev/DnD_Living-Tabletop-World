import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBook } from '../table-packs/book.ts';
import { BUILDS, chooseBuilds } from '../table-packs/hero-builds.ts';
import { libraryBooks } from '../table-packs/sources.ts';

/**
 * Usage: node scripts/hero-builds/cli.ts [--all]. Names a build for every hero that has none
 * (offline Stage 1631) in `campaigns/<book>/assets/table-editions/heroes.json`, from the hero's
 * class and description; `--all` names them anew for every hero. A build written by hand is kept
 * without `--all`, so the file stays the place to say otherwise.
 */
const root = fileURLToPath(new URL('../../', import.meta.url));
const all = process.argv.includes('--all');
let named = 0;
for (const spec of await libraryBooks(root)) {
  const file = join(root, spec.dir, 'assets/table-editions/heroes.json');
  const told = JSON.parse(await readFile(file, 'utf8')) as {
    schemaVersion: number;
    heroes: Record<
      string,
      { gender?: string; build?: string; shield?: boolean; weapons?: string[] }
    >;
  };
  // The editions' own sheets: read with the builds set aside.
  for (const entry of Object.values(told.heroes)) {
    if (!all && entry.build && BUILDS[entry.build]) continue;
    delete entry.build;
    delete entry.shield;
    delete entry.weapons;
  }
  await writeFile(file, `${JSON.stringify(told, null, 2)}\n`);
  const { book } = await buildBook(root, spec, { encode: false });
  const heroes = (
    book as unknown as {
      heroes: {
        key: string;
        description: string;
        sheet: { classes: { classId: string }[] };
        weapons: { id: string }[];
      }[];
    }
  ).heroes;
  const chosen = chooseBuilds(
    heroes
      .filter((hero) => !told.heroes[hero.key]?.build)
      .map((hero) => ({
        key: hero.key,
        classId: hero.sheet.classes[0]?.classId ?? '',
        description: hero.description,
        weapons: hero.weapons.map((weapon) => weapon.id),
      })),
  );
  for (const [key, choice] of Object.entries(chosen)) {
    told.heroes[key] = {
      ...told.heroes[key],
      build: choice.build,
      ...(choice.shield === undefined ? {} : { shield: choice.shield }),
      ...(choice.weapons ? { weapons: [...choice.weapons] } : {}),
    };
    named += 1;
  }
  await writeFile(file, `${JSON.stringify(told, null, 2)}\n`);
}
console.log(`hero-builds: ${String(named)} heroes named a build`);
