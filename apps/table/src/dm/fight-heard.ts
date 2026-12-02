import type { Campaign } from '../data.ts';
import type { PublicRoll } from '../link.ts';
import type { HeroStatus } from './fight-state.ts';
import { encounterOf, local, takeStatus } from './fight-store.ts';
import { ui } from './fight-ui.ts';
import { keptD20 } from '../player/subclass.ts';

/**
 * A player's roll heard over the relay while a fight is on the sheet (ADR 0078 §2): a hero's attack
 * waits for its target, a hero's damage goes to the target of the outcome or the last one.
 * Returns whether the sheet changed.
 */
export function fightHeard(campaign: Campaign, heardRoll: PublicRoll): boolean {
  const encounter = encounterOf(campaign, ui.encounter);
  if (!encounter || !heardRoll.who) return false;
  const found = local(campaign, encounter);
  if (!found.started || found.ended) return false;
  const [name, kind] = heardRoll.who.split(' · ');
  // By the hero's key: a name the table gave since the fight started still finds its figure.
  const key = campaign.heroes.find((x) => x.name === name)?.key;
  const hero = found.state.fighters.find(
    (f) => f.kind === 'hero' && (key ? (f.source ?? f.id) === key : f.name === name),
  );
  if (!hero) return false;
  const { total, natural } = heardRoll.result;
  if (kind === 'атака') {
    ui.picked = hero.id;
    ui.mode = {
      kind: 'target',
      attacker: hero.id,
      attack: null,
      heard: { total, natural, face: keptD20(heardRoll.result) },
    };
    return true;
  }
  if (kind === 'урон') {
    const mode = ui.mode;
    if (
      mode.kind === 'result' &&
      mode.attempt.attacker === hero.id &&
      mode.attempt.damage === null
    ) {
      ui.mode = { kind: 'result', attempt: { ...mode.attempt, damage: Math.max(0, total) } };
      return true;
    }
    ui.picked = hero.id;
    ui.mode = { kind: 'target', attacker: hero.id, attack: null, damage: Math.max(0, total) };
    return true;
  }
  return false;
}

/** A hero's status from a phone; true when the open fight changed. */
export function fightStatus(campaign: Campaign, status: HeroStatus): boolean {
  return takeStatus(campaign, status);
}
