import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { pathsIn } from '../../apps/table/src/packs/paths.ts';
import { buildBook } from './book.ts';
import { libraryBooks } from './sources.ts';

/**
 * Every library book makes a pack (offline Stage 1220): assembled without re-encoding a picture,
 * each picture its JSON names has a source in the repository, and the parts the table opens are
 * there — chapters with pages, heroes with sheets, people, places with names, fights with foes.
 * The full build (`pnpm run table:packs`) encodes the same pictures.
 */
const root = fileURLToPath(new URL('../../', import.meta.url));
const books = await libraryBooks(root);

describe('the library as table packs', () => {
  it('finds all 53 library books, each with a table edition', () => {
    expect(books).toHaveLength(53);
    expect(new Set(books.map((book) => book.id)).size).toBe(53);
  });

  it.each(books.map((book) => [book.id, book] as const))('%s', async (_id, spec) => {
    const { book, pictures } = await buildBook(root, spec, { encode: false });
    const missing = [...pathsIn(book)].filter((path) => !pictures.files.has(path));
    expect(missing).toEqual([]);
    const b = book as unknown as {
      chapters: { pages: unknown[] }[];
      heroes: { sheet: { abilities: unknown }; code?: string }[];
      people: unknown[];
      places: Record<string, { name: string }>;
      encounters: { foes: Record<string, unknown> }[];
      parties: { size: number; party: string[]; encounters: { foes: Record<string, unknown> }[] }[];
      defaultSize: number;
      cover: unknown;
    };
    expect(b.chapters.length).toBeGreaterThan(0);
    expect(b.chapters.every((chapter) => chapter.pages.length > 0)).toBe(true);
    expect(b.heroes.length).toBeGreaterThanOrEqual(3);
    expect(b.heroes.every((hero) => typeof hero.sheet.abilities === 'object')).toBe(true);
    // A hero's QR code stays readable on a screen: its text well inside a code's 2,953 bytes.
    expect(
      b.heroes.every((hero) => (hero.code?.length ?? 0) > 0 && (hero.code?.length ?? 0) <= 2000),
    ).toBe(true);
    expect(b.people.length).toBeGreaterThan(0);
    expect(Object.values(b.places).every((place) => place.name.length > 0)).toBe(true);
    expect(b.encounters.every((fight) => Object.keys(fight.foes).length > 0)).toBe(true);
    expect(b.cover).not.toBeNull();
    // The age the campaign is written for, for the shelf (offline Stage 1450).
    expect((book as { audience?: string }).audience).toMatch(/^\d{1,2}\+$/);
    // Every party size the campaign is written for (offline Stage 1300): that many heroes, each
    // with a sheet in the book, the same fights balanced for them, the default among them.
    expect(b.parties.length).toBeGreaterThanOrEqual(2);
    expect(b.parties.map((p) => p.size)).toContain(b.defaultSize);
    for (const party of b.parties) {
      expect(party.party).toHaveLength(party.size);
      expect(
        party.party.every((key) => b.heroes.some((hero) => (hero as { key?: string }).key === key)),
      ).toBe(true);
      expect(party.encounters).toHaveLength(b.encounters.length);
      expect(party.encounters.every((fight) => Object.keys(fight.foes).length > 0)).toBe(true);
    }
  });
});
