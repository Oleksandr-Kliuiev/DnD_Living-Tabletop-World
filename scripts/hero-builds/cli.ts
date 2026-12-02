import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBook } from '../table-packs/book.ts';
import { BUILDS, chooseBuilds, convert, type Build } from '../table-packs/hero-builds.ts';
import { libraryBooks } from '../table-packs/sources.ts';

/**
 * Usage: node scripts/hero-builds/cli.ts [--all] [--class <id>]. Names a build for every hero that
 * has none (offline Stage 1631) in `campaigns/<book>/assets/table-editions/heroes.json`, from the
 * hero's class and description; `--all` names them anew for every hero. A build written by hand is
 * kept without `--all`, so the file stays the place to say otherwise.
 *
 * `--class barbarian` (offline Stage 1632 on) gives one hero of each book the new class: one of
 * the class it is taken from, where the book has two and has none of the new class yet.
 */
const root = fileURLToPath(new URL('../../', import.meta.url));
const all = process.argv.includes('--all');
const taking = process.argv.includes('--class')
  ? (process.argv[process.argv.indexOf('--class') + 1] as Build['classId'] | undefined)
  : undefined;
let taken = 0;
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
  if (taking) {
    // The book as it is built now: each hero's class is its build's.
    const { book: now } = await buildBook(root, spec, { encode: false });
    const made = now as unknown as {
      heroes: {
        key: string;
        description: string;
        sheet: { classes: { classId: string }[] };
        weapons: { id: string }[];
      }[];
      parties: { size: number; party: string[] }[];
    };
    const listed = made.heroes.map((hero) => ({
      key: hero.key,
      classId: hero.sheet.classes[0]?.classId ?? '',
      description: hero.description,
      // A book without arms keeps the weapons its edition gave, which the entry already holds.
      weapons: told.heroes[hero.key]?.weapons ?? hero.weapons.map((weapon) => weapon.id),
    }));
    if (listed.some((hero) => hero.classId === taking)) continue;
    const core = [...made.parties].sort((x, y) => x.size - y.size)[0]?.party ?? [];
    const change = convert(listed, taking, core);
    if (!change) continue;
    const gender = told.heroes[change.key]?.gender;
    told.heroes[change.key] = {
      ...(gender ? { gender } : {}),
      build: change.choice.build,
      ...(change.choice.shield === undefined ? {} : { shield: change.choice.shield }),
      ...(change.choice.weapons ? { weapons: [...change.choice.weapons] } : {}),
    };
    await writeFile(file, `${JSON.stringify(told, null, 2)}\n`);
    taken += 1;
    continue;
  }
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
console.log(
  taking
    ? `hero-builds: ${String(taken)} heroes took the class ${taking}`
    : `hero-builds: ${String(named)} heroes named a build`,
);
