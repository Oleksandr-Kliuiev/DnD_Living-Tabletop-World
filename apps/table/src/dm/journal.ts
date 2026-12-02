import type { Campaign } from '../data.ts';
import { store } from '../html.ts';

/**
 * The evening's log (offline Stage 1380, ADR 0082): what the book did at the table, written by
 * itself — the scenes opened, what went on the TV, the rolls thrown on the table, the fights begun
 * and ended, the notes written. Kept on the device with the book's state, at most `MAX` lines, the
 * oldest dropped first. Evenings are told apart by a pause of six hours or more. The DM's secret
 * rolls and the book's text are never written here.
 */
export type JournalKind = 'scene' | 'tv' | 'roll' | 'fight' | 'note';

export interface JournalLine {
  /** When, in milliseconds since 1970. */
  readonly at: number;
  readonly kind: JournalKind;
  readonly text: string;
  /** The spread a scene line opens (`leafKey`) and its chapter, for the pace. */
  readonly leaf?: string;
  readonly chapter?: number;
}

export const MAX = 800;
export const EVENING_GAP_MS = 6 * 60 * 60 * 1000;
const SAME_WITHIN_MS = 2 * 60 * 1000;

const keyOf = (campaign: Campaign): string => `journal:${campaign.id}`;

export const journalOf = (campaign: Campaign): JournalLine[] =>
  store.get<JournalLine[]>(keyOf(campaign), []);

/** A line written now; the same line again within two minutes is not written twice. */
export function addLine(lines: readonly JournalLine[], line: JournalLine): JournalLine[] {
  const last = lines[lines.length - 1];
  if (
    last &&
    last.kind === line.kind &&
    last.text === line.text &&
    line.at - last.at < SAME_WITHIN_MS
  )
    return [...lines];
  return [...lines, line].slice(-MAX);
}

export function write(
  campaign: Campaign,
  kind: JournalKind,
  text: string,
  extra: { readonly leaf?: string; readonly chapter?: number } = {},
  now: number = Date.now(),
): void {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!clean) return;
  store.set(
    keyOf(campaign),
    addLine(journalOf(campaign), { at: now, kind, text: clean, ...extra }),
  );
}

/** The log cut into evenings: a pause of six hours or more starts a new one. Oldest first. */
export function evenings(lines: readonly JournalLine[]): JournalLine[][] {
  const out: JournalLine[][] = [];
  for (const line of lines) {
    const current = out[out.length - 1];
    const last = current?.[current.length - 1];
    if (!current || !last || line.at - last.at >= EVENING_GAP_MS) out.push([line]);
    else current.push(line);
  }
  return out;
}

export interface EveningSummary {
  readonly start: number;
  readonly end: number;
  readonly minutes: number;
  /** The scenes in the order they were opened, a scene once. */
  readonly scenes: readonly string[];
  /** The last scene opened: where the table stopped, and its spread. */
  readonly stopped: { readonly text: string; readonly leaf: string } | null;
  readonly fights: readonly string[];
  readonly shown: number;
  readonly rolls: number;
  readonly notes: readonly string[];
}

export function summarize(evening: readonly JournalLine[]): EveningSummary {
  const first = evening[0]?.at ?? 0;
  const lastAt = evening[evening.length - 1]?.at ?? first;
  const scenes: string[] = [];
  let stopped: EveningSummary['stopped'] = null;
  for (const line of evening) {
    if (line.kind !== 'scene') continue;
    if (!scenes.includes(line.text)) scenes.push(line.text);
    if (line.leaf) stopped = { text: line.text, leaf: line.leaf };
  }
  return {
    start: first,
    end: lastAt,
    minutes: Math.round((lastAt - first) / 60_000),
    scenes,
    stopped,
    fights: evening.filter((l) => l.kind === 'fight').map((l) => l.text),
    shown: evening.filter((l) => l.kind === 'tv').length,
    rolls: evening.filter((l) => l.kind === 'roll').length,
    notes: evening.filter((l) => l.kind === 'note').map((l) => l.text),
  };
}

/**
 * The evening before this one, when the last line is six hours old or more: what «в прошлый раз»
 * tells. Null on a book never played or while the evening goes on.
 */
export function lastEvening(
  lines: readonly JournalLine[],
  now: number = Date.now(),
): EveningSummary | null {
  const all = evenings(lines);
  const last = all[all.length - 1];
  const lastAt = last?.[last.length - 1]?.at;
  if (!last || lastAt === undefined || now - lastAt < EVENING_GAP_MS)
    return all.length > 1 ? summarize(all[all.length - 2] ?? []) : null;
  return summarize(last);
}

/**
 * When the table began this chapter in the evening now going on, and on which scene: the first
 * line of the chapter's story in the last evening (an opening counts as the first scene). Null
 * before then, or when the last evening is over.
 */
export function chapterStart(
  lines: readonly JournalLine[],
  chapter: number,
  now: number = Date.now(),
): { readonly at: number; readonly page: number } | null {
  const all = evenings(lines);
  const last = all[all.length - 1] ?? [];
  const lastAt = last[last.length - 1]?.at;
  if (lastAt === undefined || now - lastAt >= EVENING_GAP_MS) return null;
  const first = last.find((l) => l.kind === 'scene' && l.chapter === chapter);
  if (!first) return null;
  const page = /^scene:\d+:(\d+)$/.exec(first.leaf ?? '')?.[1];
  return { at: first.at, page: page === undefined ? 0 : Number(page) };
}

/** Minutes as the book says them: «45 мин», «2 ч 05 мин». */
export function spoken(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${String(m)} мин`;
  return `${String(Math.floor(m / 60))} ч ${String(m % 60).padStart(2, '0')} мин`;
}
