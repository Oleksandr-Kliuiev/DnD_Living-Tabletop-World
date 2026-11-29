import type { Picture } from '../data.ts';

/**
 * What the shelf shows of a book without opening it: its name, binding and cover, a line about it,
 * its heroes. Made from the book's JSON by the builder (for the starter books' index) and by the
 * app when a book is added from a file, so both shelves read the same.
 */
export interface ShelfEntry {
  readonly id: string;
  readonly title: string;
  readonly version: string;
  readonly accent: string;
  readonly lettering: string;
  readonly cover: Picture | null;
  readonly materials: Readonly<Record<string, string>>;
  readonly intent: string;
  readonly duration: string;
  readonly heroes: readonly { key: string; name: string; img: Picture | null }[];
}

export interface BookLike {
  readonly id: string;
  readonly title: string;
  readonly accent: string;
  readonly lettering: string;
  readonly cover: Picture | null;
  readonly materials: Readonly<Record<string, string>>;
  readonly brief?: { readonly intent?: unknown; readonly duration?: unknown } | null;
  readonly heroes: readonly { key: string; name: string; img: Picture | null }[];
}

export function shelfOf(book: BookLike, version: string): ShelfEntry {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return {
    id: book.id,
    title: book.title,
    version,
    accent: book.accent,
    lettering: book.lettering,
    cover: book.cover,
    materials: book.materials,
    intent: text(book.brief?.intent),
    duration: text(book.brief?.duration),
    heroes: book.heroes.map((hero) => ({ key: hero.key, name: hero.name, img: hero.img })),
  };
}
