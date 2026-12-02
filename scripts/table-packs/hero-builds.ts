/**
 * A hero's build (offline Stage 1631, ADR 0102): what makes two heroes of one class different at
 * the table — armour and a shield, weapons, the six abilities, the skills. A book's editions gave
 * every fighter, rogue, cleric and wizard one sheet, with no armour at all (a fighter's armour
 * class was 11). The build is named for each hero beside the editions
 * (`assets/table-editions/heroes.json`) and the pack's sheet is worked out here from it, by the
 * rules as written: armour class from the armour, the shield and Dexterity; hit points from the
 * class's die, the level and Constitution.
 *
 * A book whose heroes carry no arms — editors, cooks, organisers — keeps its weapons and wears the
 * same protection under a plain name: the class is the rules', the look is the book's.
 */
type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
type Abilities = Readonly<Record<Ability, number>>;

export interface Armor {
  /** What it adds to: `base + Dexterity (at most `dex`, or all of it when null)`. */
  readonly base: number;
  readonly dex: number | null;
  readonly name: string;
  /** Its name in a book without arms, and what it is like. */
  readonly plain: string;
  readonly like: string;
  /** The picture in the product's kit (`campaigns/interface/kit`). */
  readonly art: string;
}

export const ARMOR: Readonly<Record<string, Armor>> = {
  leather: {
    base: 11,
    dex: null,
    name: 'Кожаный доспех',
    plain: 'Плотная дорожная одежда',
    like: 'лёгкий доспех',
    art: 'items/traveller-jerkin',
  },
  'studded-leather': {
    base: 12,
    dex: null,
    name: 'Проклёпанный кожаный доспех',
    plain: 'Одежда с жёсткими вставками',
    like: 'лёгкий доспех',
    art: 'items/ravenford-brigandine',
  },
  'chain-shirt': {
    base: 13,
    dex: 2,
    name: 'Кольчужная рубаха',
    plain: 'Стёганая рабочая куртка',
    like: 'средний доспех',
    art: 'items/quilted-gambeson',
  },
  'scale-mail': {
    base: 14,
    dex: 2,
    name: 'Чешуйчатый доспех',
    plain: 'Усиленная рабочая куртка',
    like: 'средний доспех',
    art: 'items/ravenford-brigandine',
  },
  'chain-mail': {
    base: 16,
    dex: 0,
    name: 'Кольчуга',
    plain: 'Тяжёлая защитная одежда',
    like: 'тяжёлый доспех',
    art: 'items/watchman-mail',
  },
};

export const SHIELD = { bonus: 2, name: 'Щит', art: 'items/stag-shield' } as const;

export interface Build {
  readonly classId: 'fighter' | 'rogue' | 'cleric' | 'wizard' | 'barbarian';
  readonly abilities: Abilities;
  readonly skills: readonly string[];
  readonly expertise?: readonly string[];
  readonly armor: string | null;
  /** Unarmored Defense: this ability's modifier beside Dexterity's, with no armour on. */
  readonly unarmored?: Ability;
  readonly shield: boolean;
  readonly weapons: readonly string[];
  /** Words of a hero's description that call for this build (lower case, stems). */
  readonly signs: readonly string[];
}

const a = (str: number, dex: number, con: number, int: number, wis: number, cha: number) => ({
  str,
  dex,
  con,
  int,
  wis,
  cha,
});

/** Three builds a class, the first the one its heroes had before. */
const FIRST_FOUR: Readonly<Record<string, Build>> = {
  'fighter-defender': {
    classId: 'fighter',
    abilities: a(16, 12, 16, 10, 12, 10),
    skills: ['athletics', 'perception', 'survival'],
    armor: 'chain-mail',
    shield: true,
    weapons: ['longsword', 'handaxe'],
    signs: ['щит', 'защитни', 'страж'],
  },
  'fighter-striker': {
    classId: 'fighter',
    abilities: a(16, 13, 15, 10, 10, 12),
    skills: ['athletics', 'intimidation', 'insight'],
    armor: 'chain-mail',
    shield: false,
    weapons: ['warhammer', 'handaxe'],
    signs: ['молот', 'топор', 'секир', 'кузн', 'силач', 'широкоплеч'],
  },
  'fighter-marksman': {
    classId: 'fighter',
    abilities: a(12, 16, 15, 10, 13, 10),
    skills: ['acrobatics', 'perception', 'survival'],
    armor: 'studded-leather',
    shield: false,
    weapons: ['longbow', 'shortsword'],
    signs: ['лук', 'арбалет', 'стрел', 'охотни', 'следопыт', 'разведчи', 'гарпун'],
  },
  'rogue-duelist': {
    classId: 'rogue',
    abilities: a(10, 16, 14, 14, 12, 12),
    skills: ['investigation', 'stealth', 'sleight-of-hand', 'acrobatics'],
    expertise: ['investigation', 'stealth'],
    armor: 'leather',
    shield: false,
    weapons: ['rapier', 'shortbow'],
    signs: ['рапир', 'шпаг', 'акробат', 'ловк'],
  },
  'rogue-scout': {
    classId: 'rogue',
    abilities: a(10, 16, 14, 12, 14, 10),
    skills: ['perception', 'stealth', 'survival', 'acrobatics'],
    expertise: ['perception', 'stealth'],
    armor: 'leather',
    shield: false,
    weapons: ['shortsword', 'shortbow'],
    signs: ['следопыт', 'разведчи', 'проводни', 'охотни', 'искател', 'путни'],
  },
  'rogue-charmer': {
    classId: 'rogue',
    abilities: a(8, 16, 14, 12, 12, 14),
    skills: ['deception', 'persuasion', 'insight', 'stealth'],
    expertise: ['deception', 'persuasion'],
    armor: 'leather',
    shield: false,
    weapons: ['dagger', 'light-crossbow'],
    signs: ['торгов', 'делец', 'актёр', 'актрис', 'переговор', 'рассказ', 'улыбк'],
  },
  'cleric-healer': {
    classId: 'cleric',
    abilities: a(12, 12, 14, 10, 16, 14),
    skills: ['insight', 'medicine', 'persuasion', 'nature'],
    armor: 'chain-shirt',
    shield: true,
    weapons: ['mace'],
    signs: ['целител', 'лекар', 'медик', 'знахар', 'травни'],
  },
  'cleric-guardian': {
    classId: 'cleric',
    abilities: a(14, 10, 15, 10, 16, 12),
    skills: ['athletics', 'insight', 'religion', 'medicine'],
    armor: 'scale-mail',
    shield: true,
    weapons: ['warhammer'],
    signs: ['щит', 'кольчуг', 'страж', 'хранител', 'защитни'],
  },
  'cleric-pilgrim': {
    classId: 'cleric',
    abilities: a(10, 14, 14, 12, 16, 10),
    skills: ['history', 'insight', 'medicine', 'survival'],
    armor: 'chain-shirt',
    shield: false,
    weapons: ['quarterstaff'],
    signs: ['посох', 'странни', 'паломни', 'путни', 'дорожн'],
  },
  'wizard-scholar': {
    classId: 'wizard',
    abilities: a(8, 14, 14, 16, 12, 12),
    skills: ['arcana', 'investigation', 'history'],
    armor: null,
    shield: false,
    weapons: ['quarterstaff'],
    signs: ['книг', 'учён', 'тетрад', 'библиот', 'архив'],
  },
  'wizard-artificer': {
    classId: 'wizard',
    abilities: a(8, 15, 15, 16, 12, 10),
    skills: ['arcana', 'investigation', 'sleight-of-hand'],
    armor: null,
    shield: false,
    weapons: ['dagger', 'light-crossbow'],
    signs: ['линз', 'прибор', 'механ', 'мастерск', 'шестер', 'инструмент', 'оптич'],
  },
  'wizard-sage': {
    classId: 'wizard',
    abilities: a(8, 13, 14, 16, 14, 11),
    skills: ['arcana', 'nature', 'insight'],
    armor: null,
    shield: false,
    weapons: ['quarterstaff'],
    signs: ['звёзд', 'трав', 'погод', 'ветер', 'сад', 'лес', 'наблюдат'],
  },
};

/** The Barbarian's (offline Stage 1632): no armour, Unarmored Defense by Constitution. */
const BARBARIAN: Readonly<Record<string, Build>> = {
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

export const BUILDS: Readonly<Record<string, Build>> = { ...FIRST_FOUR, ...BARBARIAN };

/** What a class gives whatever the build: its hit die and saving throws; whether it casts spells. */
export const CLASS: Readonly<
  Record<
    Build['classId'],
    { readonly die: number; readonly saves: readonly Ability[]; readonly caster: boolean }
  >
> = {
  fighter: { die: 10, saves: ['str', 'con'], caster: false },
  rogue: { die: 8, saves: ['dex', 'int'], caster: false },
  cleric: { die: 8, saves: ['wis', 'cha'], caster: true },
  wizard: { die: 6, saves: ['int', 'wis'], caster: true },
  barbarian: { die: 12, saves: ['str', 'con'], caster: false },
};
/** The class a hero of a new class is taken from: one the book has two of. */
export const ORIGIN: Readonly<Partial<Record<Build['classId'], Build['classId']>>> = {
  barbarian: 'fighter',
};
const mod = (score: number): number => Math.floor((score - 10) / 2);

/** What a hero's entry beside the editions says of the build. */
export interface BuildChoice {
  readonly build: string;
  /** A shield the build has not, or lacks one it has (the hero's picture decides). */
  readonly shield?: boolean;
  /** The weapons the hero keeps in place of the build's (a book without arms). */
  readonly weapons?: readonly string[];
}

export function armorClass(build: Build, shield: boolean): number {
  const armor = build.armor ? ARMOR[build.armor] : undefined;
  const dex = mod(build.abilities.dex);
  const bare = 10 + dex + (build.unarmored ? mod(build.abilities[build.unarmored]) : 0);
  const body = armor ? armor.base + (armor.dex === null ? dex : Math.min(dex, armor.dex)) : bare;
  return body + (shield ? SHIELD.bonus : 0);
}

type Sheet = Record<string, unknown> & {
  classes: { classId: string; level: number }[];
  hitPoints: { max: number; current: number };
  skills: { proficient: string[]; expertise: string[] };
};

/**
 * The edition's sheet with the build laid over it; `plain` marks a book without arms. A build of
 * another class makes the hero that class (offline Stage 1632): its hit die and saving throws,
 * and no spells where the class has none. A choice the rules do not know leaves the sheet be.
 */
export function sheetWith(sheet: Sheet, choice: BuildChoice | undefined, plain = false): Sheet {
  const build = choice ? BUILDS[choice.build] : undefined;
  const first = sheet.classes[0];
  if (!choice || !build || !first) return sheet;
  const rules = CLASS[build.classId];
  const max =
    rules.die + (first.level - 1) * (rules.die / 2 + 1) + first.level * mod(build.abilities.con);
  const changed = first.classId !== build.classId;
  return {
    ...sheet,
    ...(changed
      ? {
          classes: [{ ...first, classId: build.classId }, ...sheet.classes.slice(1)],
          savingThrows: [...rules.saves],
          ...(rules.caster
            ? {}
            : {
                spellSlots: {
                  max: [0, 0, 0, 0, 0, 0, 0, 0, 0],
                  expended: [0, 0, 0, 0, 0, 0, 0, 0, 0],
                },
                spellcasting: [],
              }),
        }
      : {}),
    abilities: build.abilities,
    hitPoints: { max, current: max },
    armorClass: armorClass(build, choice.shield ?? build.shield),
    skills: { proficient: [...build.skills], expertise: [...(build.expertise ?? [])] },
    weapons: [...(choice.weapons ?? build.weapons)],
    ...(plain ? { plain: true } : {}),
  };
}

export interface Gear {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly art: string;
}

/** The armour and the shield as things the hero has; `plain` in a book without arms. */
export function gearOf(choice: BuildChoice | undefined, plain: boolean): Gear[] {
  const build = choice ? BUILDS[choice.build] : undefined;
  if (!choice || !build) return [];
  const gear: Gear[] = [];
  const armor = build.armor ? ARMOR[build.armor] : undefined;
  if (armor) {
    const dex = armor.dex === 0 ? '' : armor.dex === null ? ' + Ловкость' : ' + Ловкость (до +2)';
    gear.push({
      key: 'gear-armor',
      name: plain ? armor.plain : armor.name,
      description: `${plain ? `Защищает как ${armor.like}` : `${armor.like[0]?.toUpperCase() ?? ''}${armor.like.slice(1)}`}: КД ${String(armor.base)}${dex}.`,
      art: armor.art,
    });
  }
  if (choice.shield ?? build.shield)
    gear.push({
      key: 'gear-shield',
      name: SHIELD.name,
      description: `КД +${String(SHIELD.bonus)}, пока щит в руке.`,
      art: SHIELD.art,
    });
  return gear;
}

const ARMS =
  /меч|клинок|щит|кольчуг|латы|латн|доспех|кирас|наплечник|топор|секир|арбалет|(^|[^а-яё])лук|копь|кинжал|гарпун|булав|шпаг|рапир|сабл/i;

/** Whether a book's heroes carry arms: two of them at least are described with some. */
export const bearsArms = (descriptions: readonly string[]): boolean =>
  descriptions.filter((text) => ARMS.test(text)).length >= 2;

/**
 * Builds for a book's heroes, in the book's order: for each the build of its class its
 * description calls for most, and among heroes of one class no build twice while another is free.
 * A book without arms keeps each hero's weapons, and gives a shield only to one described with it.
 */
export function chooseBuilds(
  heroes: readonly {
    readonly key: string;
    readonly classId: string;
    readonly description: string;
    readonly weapons: readonly string[];
  }[],
): Record<string, BuildChoice> {
  const arms = bearsArms(heroes.map((hero) => hero.description));
  const taken = new Map<string, Set<string>>();
  const chosen = new Map<string, BuildChoice>();
  const idsOf = (classId: string) =>
    Object.keys(BUILDS).filter((id) => BUILDS[id]?.classId === classId);
  const signs = (hero: { description: string }, id: string) =>
    (BUILDS[id]?.signs ?? []).filter((s) => hero.description.toLowerCase().includes(s)).length;
  // Those whose description says most choose first; the others take what is left of the class.
  const order = [...heroes].sort(
    (x, y) =>
      Math.max(0, ...idsOf(y.classId).map((id) => signs(y, id))) -
      Math.max(0, ...idsOf(x.classId).map((id) => signs(x, id))),
  );
  for (const hero of order) {
    const ids = idsOf(hero.classId);
    if (!ids.length) continue;
    const used = taken.get(hero.classId) ?? new Set<string>();
    if (used.size >= ids.length) used.clear();
    const score = (id: string) => signs(hero, id);
    const free = ids.filter((id) => !used.has(id));
    const build = [...free].sort(
      (x, y) => score(y) - score(x) || ids.indexOf(x) - ids.indexOf(y),
    )[0];
    if (!build) continue;
    used.add(build);
    taken.set(hero.classId, used);
    const shown = /щит/i.test(hero.description);
    const has = BUILDS[build]?.shield ?? false;
    chosen.set(hero.key, {
      build,
      // Arms follow the picture: a shield where one is described; in a book without arms only there.
      ...(shown && !has && hero.classId !== 'wizard' && hero.classId !== 'rogue'
        ? { shield: true }
        : !arms && has && !shown
          ? { shield: false }
          : {}),
      ...(arms ? {} : { weapons: [...hero.weapons] }),
    });
  }
  // In the book's order.
  return Object.fromEntries(
    heroes.flatMap((hero) => {
      const choice = chosen.get(hero.key);
      return choice ? [[hero.key, choice] as const] : [];
    }),
  );
}

/**
 * The hero of a book who takes a new class (offline Stage 1632 on): one of the class it is taken
 * from, when the book has two at least and one stays; not a hero of the book's smallest party
 * (`core`), whose four trades a table of three or four keeps; the one whose description calls
 * for the class most, the later in the book's order among equals. Null when the book has none
 * to give.
 */
export function convert(
  heroes: readonly {
    readonly key: string;
    readonly classId: string;
    readonly description: string;
    readonly weapons: readonly string[];
  }[],
  classId: Build['classId'],
  core: readonly string[],
): { key: string; choice: BuildChoice } | null {
  const origin = ORIGIN[classId];
  const from = heroes.filter((hero) => hero.classId === origin);
  if (!origin || from.length < 2) return null;
  const ids = Object.keys(BUILDS).filter((id) => BUILDS[id]?.classId === classId);
  const score = (hero: { description: string }, id: string) =>
    (BUILDS[id]?.signs ?? []).filter((s) => hero.description.toLowerCase().includes(s)).length;
  const best = (hero: { description: string }) => Math.max(0, ...ids.map((id) => score(hero, id)));
  const able = from.filter((hero) => !core.includes(hero.key));
  const hero = [...able].reverse().sort((x, y) => best(y) - best(x))[0];
  if (!hero) return null;
  const build = [...ids].sort((x, y) => score(hero, y) - score(hero, x))[0];
  if (!build) return null;
  const arms = bearsArms(heroes.map((h) => h.description));
  const shown = /щит/i.test(hero.description);
  const has = BUILDS[build]?.shield ?? false;
  return {
    key: hero.key,
    choice: {
      build,
      ...(shown && !has ? { shield: true } : !arms && has && !shown ? { shield: false } : {}),
      ...(arms ? {} : { weapons: [...hero.weapons] }),
    },
  };
}
