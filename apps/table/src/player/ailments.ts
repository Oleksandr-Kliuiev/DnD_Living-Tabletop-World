import { CONDITION_IDS, CONDITIONS, type ConditionId } from '../fight/conditions.ts';
import { speedNow } from '../fight/rules.ts';
import type { Kept } from './hero-state.ts';

/**
 * The conditions on the hero's card (offline Stage 1360, ADR 0080): the player marks what the DM
 * says, and the card applies what the SRD 5.2.1 makes certain to the card's own rolls — Exhaustion
 * takes 2 a level from every d20 roll and 5 feet a level from the speed; Blinded, Frightened,
 * Poisoned, Prone and Restrained give the hero's attacks disadvantage, Invisible advantage;
 * Poisoned and Frightened give ability checks disadvantage. Advantage and disadvantage together
 * cancel. The DM's fight keeps its own conditions on the figures (ADR 0078).
 */
export const CARD_CONDITIONS: readonly ConditionId[] = CONDITION_IDS.filter(
  (id) => id !== 'exhaustion',
);
export const MAX_EXHAUSTION = 6;

export type RollKind = 'attack' | 'check' | 'other';
export type Mode = 'advantage' | 'disadvantage' | null;

const marked = (kept: Kept): readonly ConditionId[] => kept.conditions ?? [];

export const exhaustionOf = (kept: Kept): number =>
  Math.max(0, Math.min(MAX_EXHAUSTION, Math.round(kept.exhaustion ?? 0)));

/** What every d20 roll of the card loses to Exhaustion. */
export const d20Penalty = (kept: Kept): number => -2 * exhaustionOf(kept);

export function speedOf(kept: Kept, speedFt: number): number {
  const stopped = speedNow(
    speedFt,
    marked(kept).map((id) => ({ id, rounds: null })),
  );
  return Math.max(0, stopped - 5 * exhaustionOf(kept));
}

const CHECKS_AT_DISADVANTAGE: readonly ConditionId[] = ['poisoned', 'frightened'];

/** The mode of a roll from what the player chose and what the conditions give, with the reasons. */
export function rollMode(kept: Kept, kind: RollKind, chosen: Mode): { mode: Mode; why: string[] } {
  const why: string[] = [];
  let adv = chosen === 'advantage';
  let dis = chosen === 'disadvantage';
  for (const id of marked(kept)) {
    const rule = CONDITIONS[id];
    if (kind === 'attack' && rule.attacks === 'disadvantage') {
      dis = true;
      why.push(rule.name);
    } else if (kind === 'attack' && rule.attacks === 'advantage') {
      adv = true;
      why.push(rule.name);
    } else if (kind === 'check' && CHECKS_AT_DISADVANTAGE.includes(id)) {
      dis = true;
      why.push(rule.name);
    }
  }
  return { mode: adv && dis ? null : adv ? 'advantage' : dis ? 'disadvantage' : null, why };
}

/** The line under the tags: what the marked conditions do to this card, in a sentence or none. */
export function effectLine(kept: Kept): string {
  const parts: string[] = [];
  const attack = rollMode(kept, 'attack', null).mode;
  const check = rollMode(kept, 'check', null).mode;
  if (attack === 'disadvantage') parts.push('атаки с помехой');
  if (attack === 'advantage') parts.push('атаки с преимуществом');
  if (check === 'disadvantage') parts.push('проверки с помехой');
  const n = exhaustionOf(kept);
  if (n > 0) parts.push(`к20 ${String(d20Penalty(kept)).replace('-', '−')}`);
  if (marked(kept).some((id) => CONDITIONS[id].failsStrDex))
    parts.push('спасброски Силы и Ловкости проваливаются');
  if (n >= MAX_EXHAUSTION) return 'Шесть степеней истощения: герой погибает.';
  return parts.length ? `Карточка учитывает: ${parts.join(', ')}.` : '';
}

export function toggleCondition(kept: Kept, id: ConditionId): Kept {
  const list = marked(kept);
  return {
    ...kept,
    conditions: list.includes(id) ? list.filter((c) => c !== id) : [...list, id],
  };
}

export const setExhaustion = (kept: Kept, level: number): Kept => ({
  ...kept,
  exhaustion: Math.max(0, Math.min(MAX_EXHAUSTION, Math.round(level))),
});
