import type { Campaign, Encounter } from '../data.ts';
import { store } from '../html.ts';
import { current, show, type FightState } from '../link.ts';
import {
  freshFight,
  heroStatus,
  rollInitiative,
  withCurrentArt,
  type HeroStatus,
} from './fight-state.ts';

/**
 * Where a fight lives on the DM's device (offline Stages 1250, 1340): per book, party size and
 * fight, in `store` (so the state file carries it), and what of it goes to the TV. Started, it is
 * played on the sheet; ended, its summary stays until the DM closes it.
 */
export interface Local {
  readonly started: boolean;
  /** Ended: the sheet shows the summary of `state` (ADR 0078 §6). */
  readonly ended?: boolean;
  readonly state: FightState;
}

const fights = new Map<string, Local>();

const keyOf = (campaign: Campaign, encounter: string) =>
  // Per party size: a table of five fights other foes than a table of three (offline Stage 1300).
  `${campaign.id}:${String(campaign.heroes.length)}:${encounter}`;

/** The newest status each hero's phone sent while the book was open (ADR 0078 §4). */
const heard = new Map<string, HeroStatus>();

export function encounterOf(campaign: Campaign, key: string | null | undefined): Encounter | null {
  return campaign.encounters.find((e) => e.key === key) ?? null;
}

/** A saved fight, read with the book's current pictures and the fields Stage 1340 added. */
export function local(campaign: Campaign, encounter: Encounter): Local {
  const key = keyOf(campaign, encounter.key);
  let found = fights.get(key);
  if (!found) {
    const saved = store.get<Local | null>(`fight:${key}`, null);
    found = saved
      ? {
          ...saved,
          state: {
            ...withCurrentArt(campaign, encounter, saved.state),
            fighters: withCurrentArt(campaign, encounter, saved.state).fighters.map((f) => ({
              ...f,
              kind: f.kind ?? (campaign.heroes.some((h) => h.key === f.id) ? 'hero' : 'foe'),
              source: f.source ?? f.id,
              conditions: f.conditions ?? [],
            })),
            log: saved.state.log ?? [],
            event: saved.state.event ?? null,
          },
        }
      : { started: false, state: freshFight(campaign, encounter) };
    fights.set(key, found);
  }
  return found;
}

/** What the TV gets: no log but its last public line (foes' numbers stay in the book). */
export function forTv(state: FightState): FightState {
  return {
    encounter: state.encounter,
    round: state.round,
    turn: state.turn,
    fighters: state.fighters,
    event: state.event ?? null,
  };
}

/**
 * Keeps the fight; `cast` sends it to the TV, and a TV already showing it follows every change.
 */
export function save(campaign: Campaign, next: Local, cast: boolean): void {
  const key = keyOf(campaign, next.state.encounter);
  fights.set(key, next);
  store.set(`fight:${key}`, next);
  const tv = current();
  const onTv = tv?.view.kind === 'fight' && tv.view.fight.encounter === next.state.encounter;
  if (next.started && !next.ended && (cast || onTv))
    show(campaign.id, { kind: 'fight', fight: forTv(next.state) });
}

/** Rolls initiative and starts; heroes' hit points the phones already sent are taken at once. */
export function start(campaign: Campaign, encounter: Encounter): Local {
  let state = rollInitiative(campaign, encounter);
  for (const status of heard.values()) state = heroStatus(state, status);
  const next = { started: true, state };
  save(campaign, next, true);
  return next;
}

/** The DM closes the summary: the fight is ready to be played again. */
export function reset(campaign: Campaign, encounter: Encounter): void {
  save(campaign, { started: false, state: freshFight(campaign, encounter) }, false);
}

/**
 * A hero's status from a phone: remembered, and taken into every started fight of this book and
 * party that has the hero. Returns whether a fight changed.
 */
export function takeStatus(campaign: Campaign, status: HeroStatus): boolean {
  heard.set(status.hero, status);
  let changed = false;
  for (const encounter of campaign.encounters) {
    const key = keyOf(campaign, encounter.key);
    const found =
      fights.get(key) ??
      (store.get<Local | null>(`fight:${key}`, null) ? local(campaign, encounter) : null);
    if (!found?.started || found.ended) continue;
    const state = heroStatus(found.state, status);
    if (state === found.state) continue;
    save(campaign, { ...found, state }, false);
    changed = true;
  }
  return changed;
}

/** The status a hero's phone sent last, if any. */
export const lastHeard = (hero: string): HeroStatus | undefined => heard.get(hero);
