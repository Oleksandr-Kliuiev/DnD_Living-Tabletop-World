import { describe, expect, it } from 'vitest';

import type { Campaign, Encounter } from '../data.ts';
import {
  changeHp,
  freshFight,
  gridOf,
  moveFighter,
  nextTurn,
  rollInitiative,
  withCurrentArt,
} from './fight-state.ts';

const sheet = (dex: number) => ({
  classes: [{ classId: 'fighter', level: 3 }],
  abilities: { str: 10, dex, con: 10, int: 10, wis: 10, cha: 10 },
  hitPoints: { max: 20, current: 20 },
  armorClass: 14,
  speedFt: 30,
  savingThrows: [],
  skills: { proficient: [], expertise: [] },
  spellSlots: { max: [] },
  spellcasting: [],
});
const statBlock = (hp: number, initiativeBonus: number) => ({
  armorClass: 12,
  hitPoints: { max: hp },
  speedFt: 30,
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  initiativeBonus,
  attacksPerAction: 1,
  attacks: [],
});

const campaign = {
  heroes: [
    { key: 'asya', name: 'Ася', sheet: sheet(14), img: null, mini: null },
    { key: 'finn', name: 'Финн', sheet: sheet(10), img: null, mini: null },
  ],
} as unknown as Campaign;

const encounter = {
  key: 'dock',
  battlefield: { width: 12, height: 8 },
  map: null,
  combatants: [
    { entity: 'asya', side: 'party', position: { x: 1, y: 1 } },
    { entity: 'finn', side: 'party', position: { x: 2, y: 1 } },
    { entity: 'keeper', side: 'hostile', position: { x: 9, y: 6 } },
  ],
  foes: { keeper: { key: 'keeper', name: 'Смотритель', statBlock: statBlock(10, 2), token: null } },
} as unknown as Encounter;

/** Words that roll the given d20 faces in turn. */
const faces = (...list: number[]) => {
  let i = 0;
  return () => (list[i++] ?? 1) - 1;
};

describe('a fight at the table', () => {
  it('starts with foes at full hit points and heroes’ hit points left to their players', () => {
    const state = freshFight(campaign, encounter);
    expect(state.fighters.map((f) => [f.id, f.hp])).toEqual([
      ['asya', null],
      ['finn', null],
      ['keeper', 10],
    ]);
    expect(gridOf(encounter)).toEqual([12, 8]);
  });

  it('shows a saved fight with the pictures the book has now, keeping the rest', () => {
    const saved = changeHp(freshFight(campaign, encounter), 'keeper', -4);
    const stale = {
      ...saved,
      fighters: saved.fighters.map((f) => (f.id === 'keeper' ? { ...f, img: 'img/old.webp' } : f)),
    };
    const fresh = freshFight(campaign, encounter).fighters.find((f) => f.id === 'keeper');
    const now = withCurrentArt(campaign, encounter, stale).fighters.find((f) => f.id === 'keeper');
    expect(now?.img).toBe(fresh?.img);
    expect(now?.hp).toBe(6);
  });

  it('orders by initiative; a tie goes to the higher bonus, then to the heroes', () => {
    // Ася +2 rolls 10 → 12; Финн +0 rolls 12 → 12; the keeper +2 rolls 10 → 12.
    const state = rollInitiative(campaign, encounter, faces(10, 1, 12, 1, 10, 1));
    expect(state.fighters.map((f) => [f.id, f.init])).toEqual([
      ['asya', 12],
      ['keeper', 12],
      ['finn', 12],
    ]);
  });

  it('passes over a fallen foe and counts rounds', () => {
    let state = freshFight(campaign, encounter);
    state = changeHp(state, 'keeper', -99);
    expect(state.fighters[2]?.hp).toBe(0);
    state = nextTurn(state);
    expect([state.turn, state.round]).toEqual([1, 1]);
    state = nextTurn(state);
    expect([state.turn, state.round]).toEqual([0, 2]);
  });

  it('keeps a foe between 0 and full, and leaves heroes alone', () => {
    let state = freshFight(campaign, encounter);
    state = changeHp(state, 'keeper', -4);
    state = changeHp(state, 'keeper', 10);
    expect(state.fighters[2]?.hp).toBe(10);
    state = changeHp(state, 'asya', -5);
    expect(state.fighters[0]?.hp).toBeNull();
  });

  it('keeps a moved figure on the grid', () => {
    const state = moveFighter(freshFight(campaign, encounter), [12, 8], 'finn', 40, -3);
    expect(state.fighters[1]).toMatchObject({ x: 11, y: 0 });
  });
});
