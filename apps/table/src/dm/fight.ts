import type { Campaign } from '../data.ts';
import { CONDITIONS, isCondition } from '../fight/conditions.ts';
import {
  attackMode,
  attackRangeFt,
  closeCritical,
  coverBonus,
  damageFormula,
  distanceFt,
  freeCellNear,
  outcome,
} from '../fight/rules.ts';
import { h, icon, raw } from '../html.ts';
import { show, type FightState } from '../link.ts';
import { parse, roll, type RollResult, type RollSpec } from '../roll.ts';
import { dmText } from './cards.ts';
import { critFrom } from '../player/subclass.ts';
import {
  addCondition,
  damage,
  delay,
  gridOf,
  heal,
  isDown,
  join,
  keepHeroHp,
  leave,
  nextTurn,
  removeCondition,
  setConcentration,
  setTemp,
  write,
} from './fight-state.ts';
import { fightSheet, foeBlocks } from './fight-sheet.ts';
import { foeOf } from './fight-slip.ts';
import { encounterOf, local, reset, save, start, type Local } from './fight-store.ts';
import { focus, ui, type Attempt } from './fight-ui.ts';
import { summary } from './fight-summary.ts';
import { write as writeJournal } from './journal.ts';
import type { SpreadView } from './leaves.ts';
import { fightBoard } from '../tv/views.ts';

/**
 * A fight in the DM's book (offline Stages 1250, 1340; ADR 0078). Before it starts: a spread — how
 * to run it and the foes on the left, the battle map and «Начать бой» on the right. Started: one
 * sheet across the book (`fight-sheet.ts`) where the book suggests and the DM decides — an attack
 * against armour class, damage in one press, conditions, creatures joining; ended: its summary.
 * Started, it goes to the TV: the map, the figures, whose turn, the last public line — never a
 * foe's hit points.
 */

/** The DM's own dice (the tray's, thrown for him only); a test or the spread before the book uses plain rolls. */
let roller: (spec: RollSpec) => RollResult = (spec) => roll(spec);
export function useRoller(fn: (spec: RollSpec) => RollResult): void {
  roller = fn;
}

export function fightSpread(campaign: Campaign, key: string): SpreadView {
  const encounter = encounterOf(campaign, key);
  if (!encounter) return { head: 'Бои', left: raw(''), right: raw('') };
  const found = local(campaign, encounter);
  const head = `Бой · ${encounter.title}`;
  if (found.started) {
    focus(key);
    return {
      head,
      left: raw(''),
      right: raw(''),
      sheet: fightSheet(campaign, encounter, found, ui),
    };
  }
  return {
    head,
    left: h`<span class="eyebrow">Бой · ${campaign.places[encounter.location]?.name ?? ''}</span>
      <h2 class="scene-title">${encounter.title}</h2>
      <div class="cast-row is-narrow-start"><button type="button" class="primary" data-act="start-fight" data-key="${key}">${icon('sword')}<span>Начать бой</span></button></div>
      <section class="how"><h3>Как вести бой</h3>${dmText(encounter.trigger)}</section>
      <section><h3>Противники</h3>${foeBlocks(encounter)}</section>`,
    right: h`<div class="fight-panel" data-encounter="${key}">
      <div class="fight-board-wrap">${fightBoard(campaign, found.state, true)}</div>
      <p class="muted small">Фигуры можно переставлять пальцем или мышью — телевизор повторит.</p>
      <div class="cast-row"><button type="button" class="primary" data-act="start-fight" data-key="${key}">${icon('sword')}<span>Начать бой</span></button></div>
      <p class="muted">«Начать бой» бросит инициативу всем (героям — по их Ловкости), разложит бой на весь лист книги и выведет карту на телевизор.</p>
    </div>`,
  };
}

/** The sheet of the fight now open, for a redraw without turning the page. */
export function fightSheetOf(campaign: Campaign, key: string): string | null {
  const encounter = encounterOf(campaign, key);
  if (!encounter) return null;
  const found = local(campaign, encounter);
  return found.started ? fightSheet(campaign, encounter, found, ui).text : null;
}

export function startFight(campaign: Campaign, key: string): void {
  const encounter = encounterOf(campaign, key);
  if (!encounter) return;
  // A new fight starts on its active figure with nothing half done.
  ui.encounter = null;
  focus(key);
  start(campaign, encounter);
}

function spec(formula: string, label: string, mode: RollSpec['mode'] = null): RollSpec {
  return { ...parse(formula, label), mode };
}

const fighter = (state: FightState, id: string | undefined) =>
  state.fighters.find((f) => f.id === id);

/** An attack's outcome against the target, rolled by the book (a foe's) or heard (a hero's). */
function attempt(
  campaign: Campaign,
  found: Local,
  attackerId: string,
  targetId: string,
  attackIndex: number | null,
  heard?: { total: number; natural: 'twenty' | 'one' | null; face?: number | null },
): FightState {
  const encounter = encounterOf(campaign, found.state.encounter);
  let state = found.state;
  const a = fighter(state, attackerId);
  const t = fighter(state, targetId);
  if (!encounter || !a || !t) return state;
  const block =
    attackIndex === null ? null : foeOf(campaign, encounter, a)?.statBlock.attacks[attackIndex];
  const distance = distanceFt(a, t);
  const coverCell = (encounter.battlefield.cover ?? []).find((c) => c.x === t.x && c.y === t.y);
  const cover = coverBonus(coverCell?.level);
  const enemyClose = state.fighters.some(
    (f) =>
      f.side !== a.side &&
      !isDown(f) &&
      distanceFt(a, f) <= 5 &&
      !(f.conditions ?? []).some((c) => CONDITIONS[c.id].incapacitated),
  );
  const reasoned = attackMode({
    attack: block ?? { reachFt: 1000 },
    attacker: a.conditions ?? [],
    target: t.conditions ?? [],
    distance,
    enemyClose,
  });
  let total: number;
  let natural: 'twenty' | 'one' | null;
  const label = block?.name ?? 'Атака';
  if (block) {
    const result = roller(
      spec(
        `1к20${block.bonus < 0 ? '' : '+'}${String(block.bonus)}`,
        `${a.name}: ${block.name}`,
        reasoned.mode,
      ),
    );
    total = result.total;
    natural = result.natural;
  } else {
    total = heard?.total ?? 0;
    natural = heard?.natural ?? null;
  }
  const ac = (t.ac ?? 10) + cover;
  let verdict = outcome(total, natural, ac);
  // A Champion's 19 (18 from the 15th level) is a critical hit too (offline Stage 1410).
  const sheet =
    a.kind === 'hero' ? campaign.heroes.find((hero) => hero.key === a.source)?.sheet : null;
  const champion =
    sheet && natural !== 'twenty' && heard?.face && heard.face >= critFrom(sheet)
      ? heard.face
      : null;
  if (champion) verdict = 'critical';
  if (verdict === 'hit' && closeCritical(t.conditions ?? [], distance)) verdict = 'critical';
  const said =
    verdict === 'miss'
      ? `${a.name} промахивается по цели: ${t.name}`
      : verdict === 'critical'
        ? `${a.name}: критическое попадание по цели ${t.name}!`
        : `${a.name} попадает по цели: ${t.name}`;
  state = write(state, { text: said, public: true });
  ui.lastTarget.set(a.id, t.id);
  const tried: Attempt = {
    attacker: a.id,
    target: t.id,
    attack: block ? attackIndex : null,
    label,
    total,
    natural,
    ac,
    cover,
    outcome: verdict,
    ...(champion ? { champion } : {}),
    // A hero rolled already: the reasons are said, the mode was the player's.
    mode: block ? reasoned.mode : null,
    reasons: block
      ? [
          ...(reasoned.outOfReach
            ? [`цель дальше, чем достаёт атака (${String(distance)} фт)`]
            : []),
          ...reasoned.reasons,
        ]
      : [],
    damage: null,
    applied: false,
  };
  ui.mode = { kind: 'result', attempt: tried };
  ui.picked = a.id;
  return state;
}

/** Damage applied with its concentration check said on the slip. */
function hurt(state: FightState, target: string, amount: number, by?: string): FightState {
  const result = damage(state, target, amount, by);
  const t = fighter(result.state, target);
  ui.notice =
    result.concentration !== null && t
      ? `${t.name} держит концентрацию: спасбросок Телосложения, Сл ${String(result.concentration)}`
      : null;
  return result.state;
}

/**
 * The fight's own presses. Returns `redraw` when the sheet changed, `page` when the leaf must be
 * drawn again (the fight ended or closed), false when the press was not the fight's.
 */
export function fightAction(campaign: Campaign, target: HTMLElement): 'redraw' | 'page' | false {
  const act = target.dataset['act'] ?? '';
  const sheet = target.closest<HTMLElement>('.fsheet');
  const encounter = encounterOf(campaign, sheet?.dataset['encounter']);
  if (!encounter) return false;
  const found = local(campaign, encounter);
  if (!found.started) return false;
  focus(encounter.key);
  const id = target.dataset['id'] ?? '';
  let state = found.state;
  const mode = ui.mode;
  const commit = (next: FightState) => {
    save(campaign, { ...found, state: next }, false);
  };
  switch (act) {
    case 'fight-close':
      reset(campaign, encounter);
      return 'page';
    case 'fight-end': {
      save(campaign, { ...found, ended: true }, false);
      const after = summary(found.state);
      const fallen = after.fallen.length ? `, пали: ${after.fallen.join(', ')}` : '';
      writeJournal(
        campaign,
        'fight',
        `Бой «${encounter.title}» окончен: раундов ${String(after.rounds)}${fallen}`,
      );
      show(campaign.id, { kind: 'scene', place: encounter.location });
      ui.mode = { kind: 'idle' };
      return 'page';
    }
    case 'fight-end-ask':
      ui.mode = { kind: 'end' };
      return 'redraw';
    case 'fight-idle':
      ui.mode = { kind: 'idle' };
      ui.notice = null;
      return 'redraw';
    case 'fight-notes':
      ui.mode = { kind: 'notes' };
      return 'redraw';
    case 'fight-log':
      ui.mode = { kind: 'log' };
      return 'redraw';
    case 'fight-join-open':
      ui.mode = { kind: 'join' };
      return 'redraw';
    case 'fight-pick':
      return pick(campaign, found, id) ? 'redraw' : false;
    case 'fight-target':
      return pick(campaign, found, id) ? 'redraw' : false;
    case 'fight-next':
      commit(nextTurn(state));
      ui.picked = null;
      ui.mode = { kind: 'idle' };
      ui.notice = null;
      return 'redraw';
    case 'fight-delay':
      commit(delay(state));
      ui.picked = null;
      return 'redraw';
    case 'fight-leave':
      commit(leave(state, id));
      ui.picked = null;
      ui.mode = { kind: 'idle' };
      return 'redraw';
    case 'fight-attack':
      ui.picked = id;
      ui.mode = { kind: 'target', attacker: id, attack: Number(target.dataset['attack'] ?? 0) };
      return 'redraw';
    case 'fight-damage-roll': {
      if (mode.kind !== 'result') return false;
      const a = fighter(state, mode.attempt.attacker);
      const block =
        a && mode.attempt.attack !== null
          ? foeOf(campaign, encounter, a)?.statBlock.attacks[mode.attempt.attack]
          : null;
      if (!block) return false;
      const formula = damageFormula(block.damage, mode.attempt.outcome === 'critical');
      const result = roller(spec(formula, `${a?.name ?? ''}: урон`));
      ui.mode = { kind: 'result', attempt: { ...mode.attempt, damage: Math.max(0, result.total) } };
      return 'redraw';
    }
    case 'fight-apply': {
      if (mode.kind !== 'result' || mode.attempt.damage === null) return false;
      commit(hurt(state, mode.attempt.target, mode.attempt.damage, mode.attempt.attacker));
      ui.mode = { kind: 'result', attempt: { ...mode.attempt, applied: true } };
      return 'redraw';
    }
    case 'fight-keypad': {
      const purpose = target.dataset['purpose'] as 'damage' | 'heal' | 'temp' | 'attack' | 'hit';
      ui.mode = {
        kind: 'keypad',
        target: id,
        purpose,
        value: '',
        ...(mode.kind === 'result' && purpose === 'hit' ? { attempt: mode.attempt } : {}),
      };
      return 'redraw';
    }
    case 'fight-hero-damage':
      ui.mode = { kind: 'keypad', target: id, purpose: 'hit', value: '' };
      return 'redraw';
    case 'fight-hero-keep': {
      const key = fighter(state, id)?.source ?? id;
      const sheet = campaign.heroes.find((hero) => hero.key === key)?.sheet;
      if (!sheet) return false;
      commit(keepHeroHp(state, id, sheet.hitPoints.max));
      return 'redraw';
    }
    case 'fight-key': {
      if (mode.kind !== 'keypad') return false;
      const key = target.dataset['key'] ?? '';
      if (key === 'back') ui.mode = { ...mode, value: mode.value.slice(0, -1) };
      else if (/^\d$/.test(key) && mode.value.length < 3)
        ui.mode = { ...mode, value: (mode.value + key).replace(/^0+(?=\d)/, '') };
      else if (key === 'ok' && mode.value) {
        state = typed(state, mode, Number(mode.value));
        commit(state);
      }
      return 'redraw';
    }
    case 'fight-conditions':
      ui.mode = { kind: 'conditions', target: id, rounds: 1 };
      return 'redraw';
    case 'fight-rounds': {
      if (mode.kind !== 'conditions') return false;
      const r = target.dataset['rounds'];
      ui.mode = { ...mode, rounds: r === 'none' ? null : Number(r) };
      return 'redraw';
    }
    case 'fight-condition': {
      const condition = target.dataset['condition'] ?? '';
      if (mode.kind !== 'conditions' || !isCondition(condition)) return false;
      const has = (fighter(state, mode.target)?.conditions ?? []).some((c) => c.id === condition);
      commit(
        has
          ? removeCondition(state, mode.target, condition)
          : addCondition(state, mode.target, condition, mode.rounds),
      );
      ui.picked = mode.target;
      ui.mode = { kind: 'idle' };
      return 'redraw';
    }
    case 'fight-uncondition': {
      const condition = target.dataset['condition'] ?? '';
      if (!isCondition(condition)) return false;
      commit(removeCondition(state, id, condition));
      return 'redraw';
    }
    case 'fight-concentrate': {
      const f = fighter(state, id);
      if (!f) return false;
      commit(setConcentration(state, id, !(f.concentrating ?? false)));
      return 'redraw';
    }
    case 'fight-join': {
      const kind = target.dataset['kind'];
      const key = target.dataset['key'] ?? '';
      const [w, hgt] = gridOf(encounter);
      const cell = freeCellNear(
        { x: Math.floor(w / 2), y: Math.floor(hgt / 2) },
        w,
        hgt,
        state.fighters,
      );
      const foe = campaign.encounters
        .flatMap((e) => Object.values(e.foes))
        .find((f) => f.key === key);
      const person = campaign.people.find((p) => p.key === key);
      if (kind === 'foe' && foe) {
        const init = roll(
          spec(`1к20+${String(foe.statBlock.initiativeBonus)}`, 'Инициатива'),
        ).total;
        state = join(state, { kind: 'foe', foe }, cell, init);
      } else if (kind === 'person' && person) {
        state = join(
          state,
          { kind: 'person', person },
          cell,
          roll(spec('1к20', 'Инициатива')).total,
        );
      } else return false;
      commit(state);
      const added = state.fighters.find((f) => f.x === cell.x && f.y === cell.y);
      ui.picked = added?.id ?? null;
      ui.mode = { kind: 'idle' };
      return 'redraw';
    }
    default:
      return false;
  }
}

/** A number typed on the keypad, by what it was for. */
function typed(
  state: FightState,
  mode: Extract<typeof ui.mode, { kind: 'keypad' }>,
  n: number,
): FightState {
  switch (mode.purpose) {
    case 'damage':
      ui.mode = { kind: 'idle' };
      ui.picked = mode.target;
      return hurt(state, mode.target, n);
    case 'heal':
      ui.mode = { kind: 'idle' };
      ui.picked = mode.target;
      ui.notice = null;
      return heal(state, mode.target, n);
    case 'temp':
      ui.mode = { kind: 'idle' };
      ui.picked = mode.target;
      return setTemp(state, mode.target, n);
    case 'attack':
      ui.mode = {
        kind: 'target',
        attacker: mode.target,
        attack: null,
        heard: { total: n, natural: null },
      };
      return state;
    case 'hit': {
      if (mode.attempt) {
        ui.mode = { kind: 'result', attempt: { ...mode.attempt, damage: n } };
        return state;
      }
      // A hero's damage without an attack on this sheet: its last target, or ask for one.
      const last = ui.lastTarget.get(mode.target);
      if (last && fighter(state, last)) {
        ui.mode = { kind: 'idle' };
        ui.picked = last;
        return hurt(state, last, n, mode.target);
      }
      ui.mode = { kind: 'target', attacker: mode.target, attack: null, damage: n };
      return state;
    }
  }
}

/** A figure pressed on the board, in the order or in a list: its slip, or the target asked for. */
export function pick(campaign: Campaign, found: Local, id: string): boolean {
  const mode = ui.mode;
  if (!fighter(found.state, id)) return false;
  if (mode.kind === 'target' && id !== mode.attacker) {
    let state: FightState;
    if (mode.damage !== undefined) {
      state = hurt(found.state, id, mode.damage, mode.attacker);
      ui.lastTarget.set(mode.attacker, id);
      ui.mode = { kind: 'idle' };
      ui.picked = id;
    } else {
      const encounter = encounterOf(campaign, found.state.encounter);
      const a = fighter(found.state, mode.attacker);
      const t = fighter(found.state, id);
      const block =
        encounter && a && mode.attack !== null
          ? foeOf(campaign, encounter, a)?.statBlock.attacks[mode.attack]
          : undefined;
      // Out of reach: said first; the DM moves the figure or presses «всё равно».
      if (block && a && t && mode.far !== id && distanceFt(a, t) > attackRangeFt(block)) {
        ui.mode = { ...mode, far: id };
        return true;
      }
      state = attempt(campaign, found, mode.attacker, id, mode.attack, mode.heard);
    }
    save(campaign, { ...found, state }, false);
    return true;
  }
  ui.picked = id;
  ui.mode = { kind: 'idle' };
  ui.notice = null;
  return true;
}
