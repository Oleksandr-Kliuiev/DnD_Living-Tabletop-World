import type { Campaign } from '../data.ts';
import type { TvView } from '../link.ts';
import { evening as eveningName } from '../words.ts';
import { evenings, spoken, type JournalLine } from './journal.ts';

/**
 * What the table is told of its own evenings (offline Stage 1610, ADR 0099): «В прошлый раз» when
 * an evening begins, «Итог вечера» when it ends and «Конец истории» after the book's last evening —
 * a card of words on the TV, made from the journal. Only what the table itself saw goes into it:
 * the scenes it played, the fights it fought, how long it sat and how many dice it threw. The DM's
 * notes, the fallen and anything the book only says to the DM stay in the journal.
 */
export type Told = Extract<TvView, { readonly kind: 'told' }>;

export const TOLD_LINES = 6;
export const TOLD_CHARS = 120;

const short = (text: string): string =>
  text.length > TOLD_CHARS ? `${text.slice(0, TOLD_CHARS - 1).trimEnd()}…` : text;

/** A scene's own name from its journal line (`Вечер первый · Тихий причал`); '' for an opening or a finale. */
function sceneName(text: string): string {
  const at = text.indexOf(' · ');
  const name = at < 0 ? '' : text.slice(at + 3);
  return name === 'финал' ? '' : name;
}

function scenesOf(lines: readonly JournalLine[]): string[] {
  const names: string[] = [];
  for (const line of lines) {
    const name = line.kind === 'scene' ? sceneName(line.text) : '';
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** The fights by name, each once, whatever the journal says of their rounds and the fallen. */
function fightsOf(lines: readonly JournalLine[]): string[] {
  const names: string[] = [];
  for (const line of lines) {
    const name = line.kind === 'fight' ? /^Бой «(.+?)»/.exec(line.text)?.[1] : undefined;
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

const rollsOf = (lines: readonly JournalLine[]): number =>
  lines.filter((line) => line.kind === 'roll').length;

/** Where an evening's last scene was: the chapter and the place whose picture stands behind the words. */
function whereOf(
  campaign: Campaign,
  lines: readonly JournalLine[],
): { title: string; place: string | null } {
  const last = [...lines].reverse().find((line) => line.kind === 'scene' && line.chapter);
  const chapter = campaign.chapters.find((c) => c.number === last?.chapter);
  if (!chapter) return { title: campaign.title, place: null };
  const page = /^scene:\d+:(\d+)$/.exec(last?.leaf ?? '')?.[1];
  const place = [
    page === undefined ? '' : (chapter.pages[Number(page)]?.place ?? ''),
    chapter.place,
  ].find((key) => key in campaign.places);
  return { title: `${eveningName(chapter.number)} · ${chapter.title}`, place: place ?? null };
}

const told = (mark: Told['mark'], title: string, place: string | null, lines: string[]): Told => ({
  kind: 'told',
  mark,
  title: short(title),
  place,
  lines: lines.filter(Boolean).slice(0, TOLD_LINES).map(short),
});

/** «В прошлый раз»: where the table went, whom it fought and where it stopped. */
export function toldLast(campaign: Campaign, evening: readonly JournalLine[]): Told {
  const scenes = scenesOf(evening);
  const fights = fightsOf(evening);
  const { title, place } = whereOf(campaign, evening);
  return told('last', title, place, [
    scenes.length > 1 ? `Побывали: ${scenes.slice(-5, -1).join(' → ')}` : '',
    fights.length ? `Бои: ${fights.join(', ')}` : '',
    scenes.length ? `Остановились: ${scenes[scenes.length - 1] ?? ''}` : '',
  ]);
}

/** «Итог вечера»: the same evening told as it ends. */
export function toldTonight(campaign: Campaign, evening: readonly JournalLine[]): Told {
  const scenes = scenesOf(evening);
  const fights = fightsOf(evening);
  const rolls = rollsOf(evening);
  const minutes = Math.round(
    ((evening[evening.length - 1]?.at ?? 0) - (evening[0]?.at ?? 0)) / 60_000,
  );
  const { title, place } = whereOf(campaign, evening);
  return told('tonight', title, place, [
    minutes >= 10 ? `За столом: ${spoken(minutes)}` : '',
    scenes.length ? `Сцены: ${scenes.slice(-5).join(' → ')}` : '',
    fights.length ? `Бои: ${fights.join(', ')}` : '',
    rolls ? `Бросков на столе: ${String(rolls)}` : '',
  ]);
}

/** «Конец истории»: every evening of the book together, and the heroes who played it. */
export function toldStory(campaign: Campaign, lines: readonly JournalLine[]): Told {
  const all = evenings(lines);
  const minutes = all.reduce(
    (sum, evening) =>
      sum + Math.round(((evening[evening.length - 1]?.at ?? 0) - (evening[0]?.at ?? 0)) / 60_000),
    0,
  );
  const scenes = scenesOf(lines).length;
  const fights = fightsOf(lines).length;
  const rolls = rollsOf(lines);
  return told('story', campaign.title, null, [
    all.length ? `Вечеров за столом: ${String(all.length)}` : '',
    minutes >= 10 ? `Времени в игре: ${spoken(minutes)}` : '',
    scenes ? `Сцен: ${String(scenes)}` : '',
    fights ? `Боёв: ${String(fights)}` : '',
    rolls ? `Бросков на столе: ${String(rolls)}` : '',
    campaign.heroes.length ? `Герои: ${campaign.heroes.map((hero) => hero.name).join(', ')}` : '',
  ]);
}

/** Read anew on a far screen (`remote/screen.ts`): a known mark, short words, a place by key or none. */
export const TOLD_MARKS: Readonly<Record<Told['mark'], string>> = {
  last: 'В прошлый раз',
  tonight: 'Итог вечера',
  story: 'Конец истории',
};
