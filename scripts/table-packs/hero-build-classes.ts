import { a, type Build } from './hero-build-table.ts';

/**
 * The builds of the classes beyond the first four (offline Stage 1632 on, ADR 0105), three a
 * class: a class's file on the card is `apps/table/src/player/classes/<class>.ts`.
 */
/** The Barbarian's (offline Stage 1632): no armour, Unarmored Defense by Constitution. */
export const BARBARIAN: Readonly<Record<string, Build>> = {
  'barbarian-berserker': {
    classId: 'barbarian',
    abilities: a(16, 14, 16, 8, 12, 10),
    skills: ['athletics', 'intimidation', 'survival', 'perception'],
    armor: null,
    unarmored: 'con',
    shield: false,
    weapons: ['battleaxe', 'handaxe'],
    signs: ['ярост', 'гнев', 'силач', 'грузчи', 'носильщи', 'широкоплеч', 'кузн', 'молот', 'топор'],
  },
  'barbarian-bulwark': {
    classId: 'barbarian',
    abilities: a(16, 13, 16, 8, 12, 11),
    skills: ['athletics', 'perception', 'insight', 'survival'],
    armor: null,
    unarmored: 'con',
    shield: true,
    weapons: ['warhammer', 'handaxe'],
    signs: ['щит', 'защитни', 'страж', 'телохранител', 'упрям'],
  },
  'barbarian-wanderer': {
    classId: 'barbarian',
    abilities: a(16, 14, 15, 10, 13, 8),
    skills: ['athletics', 'nature', 'survival', 'perception'],
    armor: null,
    unarmored: 'con',
    shield: false,
    weapons: ['spear', 'handaxe'],
    signs: ['горец', 'горн', 'пастух', 'охотни', 'лес', 'звер', 'моряк', 'рыбак', 'копь', 'гарпун'],
  },
};

/** The Monk's (offline Stage 1633): no armour and no shield, Unarmored Defense by Wisdom. */
export const MONK: Readonly<Record<string, Build>> = {
  'monk-open-hand': {
    classId: 'monk',
    abilities: a(10, 16, 14, 10, 16, 10),
    skills: ['acrobatics', 'athletics', 'insight', 'stealth'],
    armor: null,
    unarmored: 'wis',
    shield: false,
    weapons: ['unarmed', 'quarterstaff'],
    signs: ['монах', 'акробат', 'гимнаст', 'танцо', 'циркач', 'жонгл', 'канат', 'ловк', 'бегун'],
  },
  'monk-wanderer': {
    classId: 'monk',
    abilities: a(12, 16, 14, 10, 15, 8),
    skills: ['acrobatics', 'perception', 'survival', 'stealth'],
    armor: null,
    unarmored: 'wis',
    shield: false,
    weapons: ['unarmed', 'spear'],
    signs: [
      'странни',
      'путни',
      'проводни',
      'скалолаз',
      'пастух',
      'моряк',
      'плов',
      'ходок',
      'курьер',
    ],
  },
  'monk-sage': {
    classId: 'monk',
    abilities: a(8, 16, 13, 12, 16, 10),
    skills: ['acrobatics', 'history', 'insight', 'medicine'],
    armor: null,
    unarmored: 'wis',
    shield: false,
    weapons: ['unarmed', 'dagger'],
    signs: ['спокой', 'тих', 'медитац', 'дыхани', 'равновес', 'наставни', 'учител', 'терпел'],
  },
};
