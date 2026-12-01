import type { Campaign } from '../data.ts';
import { h, icon, must, store, type Html } from '../html.ts';
import { onRoll, onState } from '../link.ts';
import { viewLabel } from '../tv/views.ts';
import { leafKey, whereOf } from './find.ts';
import {
  chapterStart,
  evenings,
  journalOf,
  lastEvening,
  spoken,
  summarize,
  write,
  type EveningSummary,
} from './journal.ts';
import type { Leaf } from './leaves.ts';
import { paceMarkup, paceOf } from './pace.ts';

/**
 * The evening's log in the DM's book (offline Stage 1380, ADR 0082): it listens to what the book
 * does (the spreads of the story opened, the TV, the rolls on the table), tells «в прошлый раз» when
 * a book is opened on a new evening, shows the log on a slip (the «Журнал» bookmark), and gives a
 * scene's spread its pace line.
 */
const when = (at: number): string =>
  new Date(at).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
const time = (at: number): string =>
  new Date(at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

function lastTimeMarkup(last: EveningSummary, leaves: readonly Leaf[]): Html {
  const stop = last.stopped ? leaves.findIndex((l) => leafKey(l) === last.stopped?.leaf) : -1;
  return h`<section class="last-time" aria-label="В прошлый раз">
    <h4>В прошлый раз <small>${when(last.start)} · ${spoken(last.minutes)}</small></h4>
    <ul>
      ${last.stopped ? h`<li><b>Остановились:</b> ${last.stopped.text}</li>` : ''}
      ${last.scenes.length ? h`<li><b>Сцены:</b> ${last.scenes.slice(-6).join(' → ')}</li>` : ''}
      ${last.fights.length ? h`<li><b>Бои:</b> ${last.fights.join('; ')}</li>` : ''}
      ${last.notes.length ? h`<li><b>Заметки:</b> ${last.notes.join('; ')}</li>` : ''}
      <li><b>На столе:</b> показано на ТВ — ${last.shown}, бросков — ${last.rolls}</li>
    </ul>
    ${stop >= 0 ? h`<button type="button" class="paper-btn is-primary" data-act="go" data-to="${stop}">Открыть, где остановились</button>` : ''}
  </section>`;
}

export function openJournal(
  dm: HTMLElement,
  campaign: Campaign,
  leaves: readonly Leaf[],
  opener: HTMLElement | null,
): void {
  dm.querySelector('.journal-slip')?.closest('.book-overlay')?.remove();
  const lines = journalOf(campaign);
  const all = evenings(lines).reverse();
  const last = lastEvening(lines);
  const layer = document.createElement('div');
  layer.className = 'book-overlay';
  layer.innerHTML =
    h`<div class="book-slip journal-slip" role="dialog" aria-modal="true" aria-labelledby="journal-title">
    <header class="slip-top"><h3 id="journal-title">Журнал вечеров</h3>
      <button type="button" class="slip-x" data-journal="close" aria-label="Закрыть">${icon('close')}</button></header>
    <div class="journal-body">
      ${last ? lastTimeMarkup(last, leaves) : ''}
      ${all.length === 0 ? h`<p class="muted">Журнал пуст. Книга сама запишет открытые сцены, показанное на телевизоре, броски на столе, бои и заметки.</p>` : ''}
      ${all.map((evening, i) => {
        const s = summarize(evening);
        return h`<details class="journal-evening" ${i === 0 ? 'open' : ''}>
          <summary>${icon('right')}<span><b>${when(s.start)}</b> · ${spoken(s.minutes)} · строк: ${evening.length}</span></summary>
          <ol>${evening.map((line) => h`<li data-kind="${line.kind}"><time>${time(line.at)}</time><span>${line.text}</span></li>`)}</ol>
        </details>`;
      })}
    </div>
    <p class="note-hint">Журнал видите только вы. Он хранится в этой книге на устройстве и попадает в файл состояния.</p>
  </div>`.text;
  const close = (refocus = true) => {
    layer.remove();
    window.removeEventListener('keydown', onKey, true);
    if (refocus && opener?.isConnected) opener.focus();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    close();
  };
  layer.addEventListener('click', (event) => {
    const target = event.target as Element;
    if (target.closest('[data-act="go"]')) {
      // The book's own press turns to the page; the slip goes after it.
      window.setTimeout(() => {
        close(false);
      }, 0);
      return;
    }
    if (target === layer || target.closest('[data-journal="close"]')) close();
  });
  window.addEventListener('keydown', onKey, true);
  dm.append(layer);
  must<HTMLElement>(layer, '.slip-x').focus();
}

/** Minutes the plan gives the scenes before `page` of a chapter. */
const plannedFrom = (campaign: Campaign, chapter: number, page: number): number =>
  campaign.chapters
    .find((c) => c.number === chapter)
    ?.pages.slice(0, page)
    .reduce((sum, p) => sum + (p.minutes ?? 0), 0) ?? 0;

/**
 * Where the count of this chapter's evening begins: «С этой минуты», else the first scene of the
 * chapter this evening, taken as on time (a table that goes on from the middle of a chapter is not
 * «ahead»).
 */
function startOf(campaign: Campaign, chapter: number, now: number): number | null {
  const kept = store.get<{ chapter: number; at: number } | null>(`pace:${campaign.id}`, null);
  if (kept && kept.chapter === chapter && now - kept.at < 12 * 60 * 60 * 1000) return kept.at;
  const begun = chapterStart(journalOf(campaign), chapter, now);
  return begun ? begun.at - plannedFrom(campaign, chapter, begun.page) * 60_000 : null;
}

export interface BookJournal {
  /** A spread opened: a story's spread is written, and its pace line comes back (or ''). */
  readonly visit: (leaf: Leaf) => string;
  /** «С этой минуты»: the evening's count begins so that this scene is on time. */
  readonly restart: (leaf: Leaf) => void;
  readonly stop: () => void;
}

export function bindJournal(
  campaign: Campaign,
  toast: (text: string, action?: { label: string; run: () => void }) => void,
  openLog: () => void,
): BookJournal {
  // «В прошлый раз» when the book opens on a new evening.
  const lines = journalOf(campaign);
  const lastAt = lines[lines.length - 1]?.at;
  const last = lastEvening(lines);
  if (last && lastAt !== undefined && Date.now() - lastAt >= 6 * 60 * 60 * 1000)
    toast(
      `Прошлый вечер за столом — ${when(last.start)}${last.stopped ? `, остановились: ${last.stopped.text}` : ''}.`,
      {
        label: 'В прошлый раз',
        run: openLog,
      },
    );
  const offState = onState((state) => {
    if (state.campaign !== campaign.id) return;
    if (state.view.kind === 'cover' || state.view.kind === 'black') return;
    write(campaign, 'tv', `На ТВ: ${viewLabel(campaign, state.view)}`);
  });
  const offRoll = onRoll((roll) => {
    const who = roll.who ? `${roll.who}: ` : '';
    write(
      campaign,
      'roll',
      `${who}${roll.title ?? roll.result.label} — ${String(roll.result.total)}`,
    );
  });
  const story = (leaf: Leaf): number | null =>
    leaf.kind === 'chapter' || leaf.kind === 'scene' || leaf.kind === 'ending'
      ? leaf.chapter
      : null;
  return {
    visit: (leaf) => {
      const chapter = story(leaf);
      if (chapter === null) return '';
      write(campaign, 'scene', whereOf(campaign, leaf), { leaf: leafKey(leaf), chapter });
      if (leaf.kind !== 'scene') return '';
      const now = Date.now();
      const started = startOf(campaign, chapter, now);
      const found = campaign.chapters.find((c) => c.number === chapter);
      return found && started !== null ? paceMarkup(paceOf(found, leaf.page, started, now)) : '';
    },
    restart: (leaf) => {
      if (leaf.kind !== 'scene') return;
      const from = plannedFrom(campaign, leaf.chapter, leaf.page);
      store.set(`pace:${campaign.id}`, { chapter: leaf.chapter, at: Date.now() - from * 60_000 });
    },
    stop: () => {
      offState();
      offRoll();
    },
  };
}
