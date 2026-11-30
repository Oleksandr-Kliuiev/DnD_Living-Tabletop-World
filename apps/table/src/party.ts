import type { Campaign, Encounter } from './data.ts';
import { store } from './html.ts';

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

/** The book as this table plays it: its party's heroes and the fights written for them. */
export function atTable(campaign: Campaign, size = chosenSize(campaign)): Campaign {
  const party = campaign.parties?.find((p) => p.size === size);
  if (!party) return campaign;
  const heroes = party.party
    .map((key) => campaign.heroes.find((h) => h.key === key))
    .filter((h) => h !== undefined);
  return { ...campaign, heroes, encounters: party.encounters };
}
