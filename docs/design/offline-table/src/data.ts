/**
 * A campaign as the demo reads it: `generated/data/<id>.json`, cut from the repository by
 * `tools/build_data.py`. Every word is the campaign's own (its DM book and its table edition).
 */
export interface Picture {
  readonly src: string;
  readonly thumb?: string;
}

export interface Check {
  readonly line: string;
  readonly roll?: string;
  readonly options?: readonly {
    readonly check: { readonly kind: string; readonly skill?: string; readonly ability?: string };
    readonly dc?: number;
  }[];
}

export interface Page {
  readonly key: string;
  readonly title: string;
  readonly readAloud: string;
  readonly text: string;
  readonly minutes?: number;
  readonly choices?: readonly string[];
  readonly check?: Check | null;
  readonly failForward?: string;
  readonly people?: readonly { readonly person: string; readonly words: readonly string[] }[];
  readonly place: string;
  readonly encounters?: readonly string[];
}

export interface Chapter {
  readonly key: string;
  readonly number: number;
  readonly title: string;
  readonly place: string;
  readonly goal: string;
  readonly readAloud: string;
  readonly dmNote: string;
  readonly people: readonly string[];
  readonly clues: readonly string[];
  readonly handouts: readonly string[];
  readonly encounters: readonly string[];
  readonly spotlight?: readonly string[];
  readonly ending?: string;
  readonly consequences?: readonly { readonly if: string; readonly then: string }[];
  readonly guide?: readonly { readonly title: string; readonly text: string }[];
  readonly detour?: { readonly choice: string; readonly result: string } | null;
  readonly pages: readonly Page[];
}

export interface Person {
  readonly key: string;
  readonly name: string;
  readonly look?: string;
  readonly public?: string;
  readonly want?: string;
  readonly voice?: string;
  readonly knows?: readonly string[];
  readonly boundary?: string;
  readonly secret?: string;
  readonly reveal?: string;
  readonly description?: string;
  readonly img: Picture | null;
  readonly mini: Picture | null;
}

export interface Place {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly img: Picture | null;
}

export interface Item {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly img: Picture | null;
}

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export interface Sheet {
  readonly classes: readonly { readonly classId: string; readonly level: number }[];
  readonly abilities: Readonly<Record<Ability, number>>;
  readonly hitPoints: { readonly max: number; readonly current: number };
  readonly armorClass: number;
  readonly speedFt: number;
  readonly savingThrows: readonly Ability[];
  readonly skills: {
    readonly proficient: readonly string[];
    readonly expertise: readonly string[];
  };
  readonly spellSlots: { readonly max: readonly number[] };
  readonly spellcasting: readonly {
    readonly ability: Ability;
    readonly spells: readonly string[];
  }[];
}

export interface Hero {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly sheet: Sheet;
  readonly img: Picture | null;
  readonly mini: Picture | null;
  readonly weapons: readonly { readonly id: string; readonly art: Picture | null }[];
  readonly spells: readonly { readonly id: string; readonly art: Picture | null }[];
  readonly items: readonly Item[];
}

export interface StatBlock {
  readonly armorClass: number;
  readonly hitPoints: { readonly max: number };
  readonly speedFt: number;
  readonly abilities: Readonly<Record<Ability, number>>;
  readonly initiativeBonus: number;
  readonly attacksPerAction: number;
  readonly attacks: readonly {
    readonly name: string;
    readonly bonus: number;
    readonly reachFt?: number;
    readonly damage: {
      readonly count: number;
      readonly sides: number;
      readonly bonus: number;
      readonly type: string;
    };
  }[];
}

export interface Foe {
  readonly key: string;
  readonly name: string;
  readonly description: string;
  readonly statBlock: StatBlock;
  readonly token: Picture | null;
}

export interface Encounter {
  readonly key: string;
  readonly title: string;
  readonly location: string;
  readonly trigger: string;
  readonly battlefield: { readonly width: number; readonly height: number };
  readonly combatants: readonly {
    readonly entity: string;
    readonly side: 'party' | 'hostile' | 'neutral';
    readonly position: { readonly x: number; readonly y: number };
  }[];
  readonly map: (Picture & { readonly grid: readonly [number, number] }) | null;
  readonly foes: Readonly<Record<string, Foe>>;
}

export interface Clue {
  readonly key: string;
  readonly name: string;
  readonly place?: string;
  readonly appearance?: string;
  readonly statement?: string;
  readonly discovery?: string;
  readonly fallback?: string;
}

export interface Handout {
  readonly key: string;
  readonly title: string;
  readonly text: string;
}

export interface Campaign {
  readonly id: string;
  readonly title: string;
  readonly accent: string;
  readonly lettering: string;
  readonly brief: Readonly<Record<string, unknown>> & {
    readonly intent?: string;
    readonly setting?: string;
    readonly tone?: string;
    readonly duration?: string;
    readonly include?: readonly string[];
    readonly exclude?: readonly string[];
  };
  readonly world: { readonly worldName?: string; readonly opening?: string };
  readonly materials: Readonly<Record<string, string>>;
  readonly cover: Picture | null;
  readonly worldMap:
    (Picture & { readonly pins: readonly { place: string; x: number; y: number }[] }) | null;
  readonly places: Readonly<Record<string, Place>>;
  readonly people: readonly Person[];
  readonly heroes: readonly Hero[];
  readonly items: Readonly<Record<string, Item>>;
  readonly encounters: readonly Encounter[];
  readonly chapters: readonly Chapter[];
  readonly clues: readonly Clue[];
  readonly handouts: readonly Handout[];
  readonly pocket?: {
    readonly rumours?: readonly { text: string; truth: string; note?: string }[];
    readonly places?: readonly { name: string; text: string }[];
    readonly people?: readonly { name: string; look?: string; line?: string; knows?: string }[];
  };
}

export interface ShelfBook {
  readonly id: string;
  readonly title: string;
  readonly accent: string;
  readonly lettering: string;
  readonly cover: Picture | null;
  readonly materials: Readonly<Record<string, string>>;
  readonly intent: string;
  readonly duration: string;
  readonly heroes: readonly { key: string; name: string; img: Picture | null }[];
}

const cache = new Map<string, Promise<Campaign>>();

export function loadCampaign(id: string): Promise<Campaign> {
  let loading = cache.get(id);
  if (!loading) {
    loading = fetch(`data/${id}.json`).then((answer) => {
      if (!answer.ok) throw new Error(`campaign ${id}: ${String(answer.status)}`);
      return answer.json() as Promise<Campaign>;
    });
    cache.set(id, loading);
  }
  return loading;
}

export async function loadShelf(): Promise<readonly ShelfBook[]> {
  const answer = await fetch('data/shelf.json');
  if (!answer.ok) throw new Error(`shelf: ${String(answer.status)}`);
  return (await answer.json()) as ShelfBook[];
}

export const CAMPAIGN_IDS = ['marrow-crown', 'lighthouse'] as const;

/** A person of the book or a hero of the party, by key. */
export function anyone(campaign: Campaign, key: string): Person | Hero | undefined {
  return campaign.people.find((p) => p.key === key) ?? campaign.heroes.find((p) => p.key === key);
}

export const placeName = (campaign: Campaign, key: string): string =>
  campaign.places[key]?.name ?? key;

/** Applies the campaign's binding: accent, materials and lettering, as CSS custom properties. */
export function dress(element: HTMLElement, book: Campaign | ShelfBook): void {
  const m = book.materials;
  // Absolute: a relative url() inside a custom property resolves against the stylesheet using it.
  const url = (name: string) =>
    m[name] ? `url("${new URL(m[name], document.baseURI).href}")` : 'none';
  element.dataset['campaign'] = book.id;
  element.dataset['lettering'] = book.lettering;
  element.style.setProperty('--accent', book.accent);
  element.style.setProperty('--leather', url('cover'));
  element.style.setProperty('--paper', url('paper'));
  element.style.setProperty('--tray', url('tray'));
  element.style.setProperty('--ribbon', url('ribbon'));
  element.style.setProperty('--ornament', url('ornament'));
}
