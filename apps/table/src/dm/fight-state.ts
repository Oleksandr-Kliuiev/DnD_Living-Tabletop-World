import type { Campaign, Encounter } from '../data.ts';
import type { FightState, Fighter } from '../link.ts';
import { roll, type Words, cryptoWords } from '../roll.ts';
import { initiative } from '../sheet.ts';

/**
 * A fight's rules at the table (offline Stage 1250), apart from the page so they are tested: who
 * stands where at the start, initiative rolled for everyone (heroes by their own bonus, foes by
 * theirs; a tie goes to the higher bonus, then to the heroes), turns that pass over a fallen foe and
 * count rounds, a foe's hit points kept between 0 and their maximum, a figure moved on the grid.
 * Heroes' hit points stay with their players.
 */
export function freshFight(campaign: Campaign, encounter: Encounter): FightState {
  const fighters: Fighter[] = encounter.combatants.map((c) => {
    const hero = campaign.heroes.find((x) => x.key === c.entity);
    const foe = encounter.foes[c.entity];
    return {
      id: c.entity,
      name: hero?.name ?? foe?.name ?? c.entity,
      side: c.side,
      img: hero ? (hero.mini?.src ?? hero.img?.thumb ?? null) : (foe?.token?.src ?? null),
      x: c.position.x,
      y: c.position.y,
      init: 0,
      hp: foe ? foe.statBlock.hitPoints.max : null,
      maxHp: foe ? foe.statBlock.hitPoints.max : null,
      ac: foe ? foe.statBlock.armorClass : null,
    };
  });
  return { encounter: encounter.key, round: 1, turn: 0, fighters };
}

/** A saved fight with every figure's picture taken from the book as it is now (a book's art can change). */
export function withCurrentArt(
  campaign: Campaign,
  encounter: Encounter,
  state: FightState,
): FightState {
  const art = new Map(freshFight(campaign, encounter).fighters.map((f) => [f.id, f.img]));
  return {
    ...state,
    fighters: state.fighters.map((f) => ({
      ...f,
      img: art.has(f.id) ? (art.get(f.id) ?? null) : f.img,
    })),
  };
}

/** The grid a fight is played on: its battle map's, or the battlefield's when there is no map. */
export function gridOf(encounter: Encounter): readonly [number, number] {
  return encounter.map?.grid ?? [encounter.battlefield.width, encounter.battlefield.height];
}

/** Rolls initiative for everyone and orders the fight by it. */
export function rollInitiative(
  campaign: Campaign,
  encounter: Encounter,
  words: Words = cryptoWords,
): FightState {
  const state = freshFight(campaign, encounter);
  const rolled = state.fighters.map((f) => {
    const hero = campaign.heroes.find((x) => x.key === f.id);
    const bonus = hero
      ? initiative(hero.sheet)
      : (encounter.foes[f.id]?.statBlock.initiativeBonus ?? 0);
    const init = roll(
      { label: 'Инициатива', dice: [{ sides: 20, count: 1 }], modifier: bonus },
      words,
    ).total;
    return { fighter: { ...f, init }, bonus };
  });
  rolled.sort(
    (a, b) =>
      b.fighter.init - a.fighter.init ||
      b.bonus - a.bonus ||
      Number(b.fighter.side === 'party') - Number(a.fighter.side === 'party'),
  );
  return { ...state, fighters: rolled.map((r) => r.fighter) };
}

const down = (f: Fighter | undefined) => f !== undefined && f.hp !== null && f.hp <= 0;

/** The next turn: past the fallen, a new round each time the order starts again. */
export function nextTurn(state: FightState): FightState {
  const count = state.fighters.length;
  if (count === 0) return state;
  let turn = state.turn;
  let round = state.round;
  for (let step = 0; step < count; step += 1) {
    turn = (turn + 1) % count;
    if (turn === 0) round += 1;
    if (!down(state.fighters[turn])) break;
  }
  return { ...state, turn, round };
}

/** A foe's hit points changed by `delta`, kept between 0 and the maximum; heroes are left alone. */
export function changeHp(state: FightState, id: string, delta: number): FightState {
  return {
    ...state,
    fighters: state.fighters.map((f) =>
      f.id === id && f.hp !== null
        ? { ...f, hp: Math.max(0, Math.min(f.maxHp ?? f.hp + delta, f.hp + delta)) }
        : f,
    ),
  };
}

/** A figure moved to a cell, kept on the grid. */
export function moveFighter(
  state: FightState,
  grid: readonly [number, number],
  id: string,
  x: number,
  y: number,
): FightState {
  const [w, h] = grid;
  const cx = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const cy = Math.max(0, Math.min(h - 1, Math.floor(y)));
  return {
    ...state,
    fighters: state.fighters.map((f) => (f.id === id ? { ...f, x: cx, y: cy } : f)),
  };
}
