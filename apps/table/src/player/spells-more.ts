import type { Spell } from './spells.ts';

/**
 * The spells and the sets of the classes beyond the first four (offline Stage 1634 on, ADR 0105):
 * each class's own spells the first four did not have, in the card's words, and what a hero of the
 * class has prepared at a level beside the spells its build names.
 */
export const MORE_SPELLS: Readonly<Record<string, Spell>> = {
  // The Paladin's
  'divine-smite': {
    name: 'Божественная кара',
    level: 1,
    cast: 'bonus',
    range: 'на себя',
    line: 'Сразу после попадания рукопашным оружием или безоружным ударом: цель получает ещё урон излучением (+1к8 по исчадию или нежити).',
    dice: { kind: 'damage', count: 2, sides: 8 },
    up: '+1к8 за каждый круг выше 1-го',
  },
  'protection-from-evil-and-good': {
    name: 'Защита от зла и добра',
    level: 1,
    cast: 'action',
    range: 'касание',
    concentration: true,
    line: 'До 10 минут: аберрации, исчадия, небожители, нежить, феи и элементали атакуют существо с помехой и не могут его очаровать, испугать или вселиться в него.',
  },
};

export const MORE_SETS: Readonly<Record<string, readonly (readonly [number, string])[]>> = {
  paladin: [
    [1, 'bless'],
    [1, 'cure-wounds'],
    [1, 'shield-of-faith'],
    [2, 'divine-smite'],
    // The Oath of Devotion's own (always prepared from the 3rd level).
    [3, 'protection-from-evil-and-good'],
    [5, 'aid'],
    [5, 'lesser-restoration'],
    [9, 'dispel-magic'],
    [9, 'revivify'],
  ],
};
