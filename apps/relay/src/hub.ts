/**
 * The relay's rooms (ADR 0077): who listens in a room and how often a room or an address may post.
 * Nothing here is stored beyond the listeners that are connected and a minute of counts; a roll is
 * passed to the listeners and forgotten. Pure: the clock is given, so the limits are testable.
 */
export interface Listener {
  send(event: string, data: string): void;
}

export interface Limits {
  /** Listeners in one room: the DM's book, perhaps open in a second tab. */
  readonly listenersPerRoom: number;
  readonly listeners: number;
  readonly rooms: number;
  /** Posts in a minute from one address and into one room. */
  readonly postsPerAddress: number;
  readonly postsPerRoom: number;
}

export const LIMITS: Limits = {
  listenersPerRoom: 4,
  listeners: 1000,
  rooms: 1000,
  // A whole table posts from one home address: rolls and the heroes' statuses (ADR 0078).
  postsPerAddress: 150,
  postsPerRoom: 240,
};

/** A room is 128 random bits in base64url, made by the DM's device. */
export const ROOM = /^[A-Za-z0-9_-]{22}$/;

const MINUTE = 60_000;

export type Join = { readonly ok: true; readonly leave: () => void } | { readonly ok: false };
export type Post =
  { readonly ok: true; readonly heard: number } | { readonly ok: false; readonly reason: 'busy' };

export class Hub {
  readonly #limits: Limits;
  readonly #now: () => number;
  readonly #rooms = new Map<string, Set<Listener>>();
  readonly #counts = new Map<string, { start: number; n: number }>();
  #listeners = 0;

  constructor(limits: Limits = LIMITS, now: () => number = Date.now) {
    this.#limits = limits;
    this.#now = now;
  }

  get listeners(): number {
    return this.#listeners;
  }

  join(room: string, listener: Listener): Join {
    const set = this.#rooms.get(room);
    if (this.#listeners >= this.#limits.listeners) return { ok: false };
    if (set && set.size >= this.#limits.listenersPerRoom) return { ok: false };
    if (!set && this.#rooms.size >= this.#limits.rooms) return { ok: false };
    const members = set ?? new Set<Listener>();
    this.#rooms.set(room, members);
    members.add(listener);
    this.#listeners += 1;
    let left = false;
    return {
      ok: true,
      leave: () => {
        if (left) return;
        left = true;
        members.delete(listener);
        this.#listeners -= 1;
        if (members.size === 0) this.#rooms.delete(room);
      },
    };
  }

  /**
   * Passes `data` to the room's listeners as `event` (a roll, a hero's status: ADR 0078, or a call
   * for a pause: ADR 0080);
   * counts against the address and the room first.
   */
  post(room: string, address: string, data: string, event: RelayEvent = 'roll'): Post {
    if (
      !this.#count(`a:${address}`, this.#limits.postsPerAddress) ||
      !this.#count(`r:${room}`, this.#limits.postsPerRoom)
    )
      return { ok: false, reason: 'busy' };
    const members = this.#rooms.get(room);
    for (const listener of members ?? []) listener.send(event, data);
    return { ok: true, heard: members?.size ?? 0 };
  }

  #count(key: string, limit: number): boolean {
    const now = this.#now();
    if (this.#counts.size > 10_000) {
      for (const [k, v] of this.#counts) if (now - v.start >= MINUTE) this.#counts.delete(k);
    }
    const entry = this.#counts.get(key);
    if (!entry || now - entry.start >= MINUTE) {
      this.#counts.set(key, { start: now, n: 1 });
      return true;
    }
    if (entry.n >= limit) return false;
    entry.n += 1;
    return true;
  }
}

/**
 * What a post must look like before it is passed on: a small object with the roll's parts. The DM's
 * book checks every field again (it does not trust the relay); here only the shape and the sizes,
 * and the object is written anew so nothing else rides along.
 */
export function readPost(text: string): string | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const short = (x: unknown, max: number) => typeof x === 'string' && x.length <= max;
  if (v['v'] !== 1 || !short(v['campaign'], 80) || !short(v['who'], 120) || !short(v['title'], 120))
    return null;
  const result = v['result'];
  if (typeof result !== 'object' || result === null || Array.isArray(result)) return null;
  return JSON.stringify({
    v: 1,
    campaign: v['campaign'],
    who: v['who'],
    title: v['title'],
    result,
  });
}

/**
 * A hero's status from a card (ADR 0078): which hero, its hit points and death saving throws. Only
 * small whole numbers pass; the object is written anew. The book checks the hero against its book.
 */
export function readStatus(text: string): string | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const short = (x: unknown, max: number) =>
    typeof x === 'string' && x.length > 0 && x.length <= max;
  const small = (x: unknown, max: number) =>
    typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= max;
  const saves = v['saves'];
  if (typeof saves !== 'object' || saves === null) return null;
  const s = saves as Record<string, unknown>;
  if (
    v['v'] !== 1 ||
    !short(v['campaign'], 80) ||
    !short(v['hero'], 80) ||
    !small(v['hp'], 999) ||
    !small(v['max'], 999) ||
    !small(s['ok'], 3) ||
    !small(s['fail'], 3)
  )
    return null;
  return JSON.stringify({
    v: 1,
    campaign: v['campaign'],
    hero: v['hero'],
    hp: v['hp'],
    max: v['max'],
    saves: { ok: s['ok'], fail: s['fail'] },
  });
}

/** What the relay passes on: a roll, a hero's status (ADR 0078), a call for a pause (ADR 0080). */
export type RelayEvent = 'roll' | 'status' | 'pause';

/**
 * A call for a pause from a card (offline Stage 1360, ADR 0080): only the book it is for, never who
 * asked. The object is written anew so nothing else rides along.
 */
export function readPause(text: string): string | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  const campaign = v['campaign'];
  if (v['v'] !== 1 || typeof campaign !== 'string' || campaign.length === 0 || campaign.length > 80)
    return null;
  return JSON.stringify({ v: 1, campaign });
}
