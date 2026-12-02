import type { Campaign, Encounter } from './data.ts';
import { givenName } from './hero-names.ts';
import { store } from './html.ts';
import { atLevel, MAX_LEVEL } from './levels.ts';
import { level } from './sheet.ts';

/**
 * How many play at this table (offline Stage 1300). A pack carries every party size its campaign
 * is written for — the heroes of that table and its fights, balanced for them — and the DM picks
 * one; the choice is kept on the device beside the book's place.
 */
export interface Party {
  readonly size: number;
  readonly party: readonly string[];
  readonly encounters: readonly Encounter[];
}

export const partySizes = (campaign: Campaign): readonly number[] =>
  (campaign.parties ?? []).map((p) => p.size);

/** The size this device plays the book at: the DM's choice, else the book's own default. */
export function chosenSize(campaign: Campaign): number {
  const sizes = partySizes(campaign);
  const kept = store.get<number | null>(`party:${campaign.id}`, null);
  if (kept !== null && sizes.includes(kept)) return kept;
  return campaign.defaultSize ?? campaign.heroes.length;
}

export function chooseSize(campaign: Campaign, size: number): void {
  if (partySizes(campaign).includes(size)) store.set(`party:${campaign.id}`, size);
}

/** The level the campaign's heroes are written at (offline Stage 1310). */
export const baseLevel = (campaign: Campaign): number =>
  campaign.heroes[0] ? level(campaign.heroes[0].sheet) : 1;

/** The level this table has reached: the DM's choice, never below the campaign's own. */
export function chosenLevel(campaign: Campaign): number {
  const kept = store.get<number | null>(`level:${campaign.id}`, null);
  const base = baseLevel(campaign);
  return kept === null ? base : Math.min(MAX_LEVEL, Math.max(base, kept));
}

export function chooseLevel(campaign: Campaign, value: number): void {
  store.set(`level:${campaign.id}`, Math.min(MAX_LEVEL, Math.max(baseLevel(campaign), value)));
}

/**
 * The book as this table plays it: its party's heroes at the table's level and the fights written
 * for that party.
 */
export function atTable(
  campaign: Campaign,
  size = chosenSize(campaign),
  at = chosenLevel(campaign),
): Campaign {
  const party = campaign.parties?.find((p) => p.size === size);
  const chosen = party
    ? party.party
        .map((key) => campaign.heroes.find((h) => h.key === key))
        .filter((h) => h !== undefined)
    : campaign.heroes;
  const heroes = chosen.map((hero) => ({
    ...hero,
    // The name the table gave the hero (offline Stage 1490); the book's own is kept beside it.
    name: givenName(campaign.id, hero.key) ?? hero.name,
    bookName: hero.bookName ?? hero.name,
    sheet: atLevel(hero.sheet, at),
    baseLevel: level(hero.sheet),
  }));
  return { ...campaign, heroes, encounters: party?.encounters ?? campaign.encounters };
}

/** The name the book itself gives a hero, whatever the table calls it. */
export const bookName = (campaign: Campaign, hero: string): string => {
  const found = campaign.heroes.find((h) => h.key === hero);
  return found?.bookName ?? found?.name ?? '';
};
