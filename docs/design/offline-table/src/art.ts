import { h } from './html.ts';
import type { Sides } from './roll.ts';

/**
 * Pictures each campaign has painted for the table's controls, by Codex CLI in that campaign's own
 * style (originals and prompts: ~/Documents/living-tabletop-world-art/offline-table-dice-2026-11-29/
 * and offline-table-skills-2026-11-29/; in the repository campaigns/interface/table-ui/): the dice of the DM's tray and the player's thumb, the
 * icons of the six abilities and eighteen skills. The dice faces are blank; numerals are printed
 * over them in code.
 */
const UI = '../../../../campaigns/interface/table-ui';
const ART = import.meta.glob<string>('../../../../campaigns/interface/table-ui/*/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const diceArt = (campaign: string, sides: Sides): string | undefined =>
  ART[`${UI}/${campaign}/dice-d${String(sides)}.webp`];

/** An ability (`str` … `cha`) or a skill (`acrobatics` …). */
export const skillArt = (campaign: string, key: string): string | undefined =>
  ART[`${UI}/${campaign}/skill-${key}.webp`];

/** A die of the tray or the player's thumb: the campaign's painted die, its numeral printed over. */
export const dieFace = (campaign: string, s: Sides) => {
  const art = diceArt(campaign, s);
  const label = s === 100 ? '%' : String(s);
  return art
    ? h`<span class="die-art d${s}"><img src="${art}" alt="" /><span class="die-n">${label}</span></span>`
    : h`<span class="die-shape d${s}">${label}</span>`;
};
