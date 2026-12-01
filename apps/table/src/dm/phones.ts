import type { Campaign } from '../data.ts';
import { h, must } from '../html.ts';
import { relayAvailable } from '../remote/relay.ts';

/**
 * The players' phones in the DM's book (offline Stage 1350): a badge on the TV's miniature with how
 * many heroes' cards were heard in the last minute and a half (a card says its hit points every 30
 * seconds), red while the book has no link to the relay, and the same in words in the miniature's
 * menu. A link lost after it was there, and found again, is said once in a toast. Only the web
 * version has the relay (ADR 0077); the native apps show nothing.
 */
const FRESH_MS = 75_000;
const LOST_AFTER_MS = 5_000;

export interface Phones {
  readonly link: (up: boolean) => void;
  readonly heard: (hero: string) => void;
  /** Someone at the table asks for a pause (offline Stage 1360): a notice until the DM answers it. */
  readonly pause: () => void;
  readonly stop: () => void;
}

/**
 * The call for a pause in the book: a quiet notice at the top of the book that stays until the DM
 * presses «Понятно», never on the TV and without a name (ADR 0080).
 */
function pauseNotice(root: HTMLElement): { readonly show: () => void; readonly stop: () => void } {
  let notice: HTMLElement | null = null;
  const show = () => {
    const at = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    if (!notice) {
      notice = document.createElement('div');
      notice.className = 'pause-call';
      notice.setAttribute('role', 'alert');
      root.append(notice);
    }
    notice.innerHTML =
      h`<div><b>Кто-то за столом просит паузу</b><span>${at}. Имя не передаётся: спросите стол, нужен ли перерыв или смена сцены.</span></div>
      <button type="button" class="paper-btn is-primary">Понятно</button>`.text;
    const ok = must<HTMLButtonElement>(notice, 'button');
    ok.addEventListener('click', () => {
      notice?.remove();
      notice = null;
    });
    ok.focus({ preventScroll: true });
  };
  return {
    show,
    stop: () => {
      notice?.remove();
    },
  };
}

export function bindPhones(
  root: HTMLElement,
  campaign: Campaign,
  toast: (text: string) => void,
): Phones {
  const calls = pauseNotice(root);
  if (!relayAvailable())
    return { link: () => undefined, heard: () => undefined, pause: calls.show, stop: calls.stop };
  const badge = must<HTMLElement>(root, '.monitor-phones');
  const count = must<HTMLElement>(badge, 'b');
  const help = must<HTMLElement>(root, '.monitor-phones-help');
  const heroes = new Set(campaign.heroes.map((hero) => hero.key));
  const seen = new Map<string, number>();
  let up: boolean | null = null;
  let everUp = false;
  let lost = 0;

  const paint = () => {
    const now = Date.now();
    const n = [...seen].filter(([hero, at]) => heroes.has(hero) && now - at < FRESH_MS).length;
    const state = up === false ? 'down' : n > 0 ? 'ok' : 'quiet';
    const words =
      state === 'down'
        ? 'Нет связи с телефонами игроков: их броски и хиты не придут — пусть называют их вслух.'
        : state === 'ok'
          ? `Телефоны на связи: слышно героев — ${String(n)} из ${String(heroes.size)}.`
          : 'Связь с телефонами есть, но карточки героев пока молчат. Игрок открывает свою по QR-коду со страницы «Герои».';
    badge.hidden = false;
    badge.dataset['state'] = state;
    count.textContent = state === 'down' ? '!' : String(n);
    badge.title = words;
    badge.setAttribute('aria-label', words);
    help.hidden = false;
    help.textContent = words;
  };
  const timer = window.setInterval(paint, 10_000);
  paint();
  return {
    link: (isUp) => {
      if (isUp) {
        window.clearTimeout(lost);
        lost = 0;
        if (up === false && everUp) toast('Связь с телефонами игроков снова есть.');
        up = true;
        everUp = true;
        paint();
        return;
      }
      if (lost || up === false) return;
      // The browser reconnects by itself after a short drop: only a drop that lasts is said.
      lost = window.setTimeout(() => {
        lost = 0;
        if (everUp)
          toast('Связь с телефонами игроков пропала: пусть называют броски и хиты вслух.');
        up = false;
        paint();
      }, LOST_AFTER_MS);
    },
    heard: (hero) => {
      seen.set(hero, Date.now());
      paint();
    },
    pause: calls.show,
    stop: () => {
      window.clearInterval(timer);
      window.clearTimeout(lost);
      calls.stop();
    },
  };
}
