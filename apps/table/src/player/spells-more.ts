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
  // The Ranger's (the Druid shares «Опутывание» and «Бесследное передвижение»)
  'hunters-mark': {
    name: 'Метка охотника',
    level: 1,
    cast: 'bonus',
    range: '90 фт',
    concentration: true,
    line: 'До часа: ваши попадания атаками по отмеченному существу наносят ещё силовой урон, и у вас преимущество на Внимательность и Выживание, чтобы его найти. Цель упала до 0 хитов — бонусным действием перенесите метку.',
    dice: { kind: 'damage', count: 1, sides: 6 },
  },
  entangle: {
    name: 'Опутывание',
    level: 1,
    cast: 'action',
    range: '90 фт',
    concentration: true,
    line: 'До минуты: квадрат со стороной 20 футов зарастает — труднопроходимая местность; существа в нём при появлении растений делают спасбросок и при провале опутаны.',
    save: 'str',
  },
  'pass-without-trace': {
    name: 'Бесследное передвижение',
    level: 2,
    cast: 'action',
    range: 'на себя',
    concentration: true,
    line: 'До часа: вы и спутники в 30 футах получаете +10 к Скрытности и не оставляете следов.',
  },
  // The Bard's (the Druid shares «Огонь фей», the Warlock «Гипнотический узор»)
  'vicious-mockery': {
    name: 'Злая насмешка',
    level: 0,
    cast: 'action',
    range: '60 фт',
    line: 'Существо, которое вас слышит, делает спасбросок: провал — урон психической энергией и помеха на его следующий бросок атаки до конца его следующего хода.',
    save: 'wis',
    dice: { kind: 'damage', count: 1, sides: 6 },
  },
  'dissonant-whispers': {
    name: 'Диссонирующий шёпот',
    level: 1,
    cast: 'action',
    range: '60 фт',
    line: 'Спасбросок: провал — урон психической энергией, и существо реакцией уходит от вас так далеко, как может; успех — половина урона.',
    save: 'wis',
    dice: { kind: 'damage', count: 3, sides: 6 },
    up: '+1к6 за каждый круг выше 1-го',
  },
  'faerie-fire': {
    name: 'Огонь фей',
    level: 1,
    cast: 'action',
    range: '60 фт',
    concentration: true,
    line: 'До минуты: всё в кубе со стороной 20 футов очерчено светом; существа делают спасбросок, и по проваливших его атакуют с преимуществом — невидимость им не помогает.',
    save: 'dex',
  },
  'hypnotic-pattern': {
    name: 'Гипнотический узор',
    level: 3,
    cast: 'action',
    range: '120 фт',
    concentration: true,
    line: 'До минуты: существа в кубе со стороной 30 футов, которые видят узор, делают спасбросок; провал — очарованы, недееспособны и стоят на месте, пока не получат урон или их не встряхнут действием.',
    save: 'wis',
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
  bard: [
    [1, 'vicious-mockery'],
    [1, 'light'],
    [1, 'healing-word'],
    [1, 'dissonant-whispers'],
    [1, 'faerie-fire'],
    [1, 'thunderwave'],
    [2, 'cure-wounds'],
    [3, 'hold-person'],
    [4, 'mage-hand'],
    [4, 'invisibility'],
    [5, 'hypnotic-pattern'],
    [5, 'dispel-magic'],
    // The College of Lore's Magical Discoveries: the two the card takes.
    [6, 'fireball'],
    [6, 'counterspell'],
    [6, 'mass-healing-word'],
    [7, 'shatter'],
    [8, 'lesser-restoration'],
    [9, 'aid'],
    [9, 'sleep'],
  ],
  ranger: [
    [1, 'hunters-mark'],
    [1, 'cure-wounds'],
    [1, 'entangle'],
    [1, 'detect-magic'],
    [5, 'pass-without-trace'],
    [5, 'aid'],
    [5, 'lesser-restoration'],
    [9, 'dispel-magic'],
    [9, 'revivify'],
  ],
};
