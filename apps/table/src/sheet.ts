import type { Ability, Sheet } from './data.ts';
import { mod, SKILLS, WEAPONS } from './words.ts';

/**
 * A hero's numbers from the campaign's sheet (5e SRD arithmetic). In the product the rules package
 * computes these (`packages/rules`); the demo's own sums stay in this file.
 */
export const level = (sheet: Sheet): number => sheet.classes.reduce((sum, c) => sum + c.level, 0);

export const proficiency = (sheet: Sheet): number => 2 + Math.floor((level(sheet) - 1) / 4);

export const abilityMod = (sheet: Sheet, ability: Ability): number => mod(sheet.abilities[ability]);

export function skillBonus(sheet: Sheet, skill: string): number {
  const ability = SKILLS[skill]?.ability ?? 'int';
  const times = sheet.skills.expertise.includes(skill)
    ? 2
    : sheet.skills.proficient.includes(skill)
      ? 1
      : 0;
  return abilityMod(sheet, ability) + times * proficiency(sheet);
}

export const saveBonus = (sheet: Sheet, ability: Ability): number =>
  abilityMod(sheet, ability) + (sheet.savingThrows.includes(ability) ? proficiency(sheet) : 0);

export const initiative = (sheet: Sheet): number => abilityMod(sheet, 'dex');

export const passivePerception = (sheet: Sheet): number => 10 + skillBonus(sheet, 'perception');

export function weaponRoll(sheet: Sheet, id: string): { attack: number; damage: string } | null {
  const weapon = WEAPONS[id];
  if (!weapon) return null;
  const strength = abilityMod(sheet, 'str');
  const dexterity = abilityMod(sheet, 'dex');
  const used = weapon.ranged
    ? dexterity
    : weapon.finesse
      ? Math.max(strength, dexterity)
      : strength;
  const plus = used === 0 ? '' : used > 0 ? `+${String(used)}` : `−${String(-used)}`;
  return { attack: used + proficiency(sheet), damage: `${weapon.dice}${plus}` };
}

export function spellPower(sheet: Sheet): { ability: Ability; attack: number; dc: number } | null {
  const casting = sheet.spellcasting[0];
  if (!casting) return null;
  const value = abilityMod(sheet, casting.ability);
  return {
    ability: casting.ability,
    attack: value + proficiency(sheet),
    dc: 8 + value + proficiency(sheet),
  };
}
