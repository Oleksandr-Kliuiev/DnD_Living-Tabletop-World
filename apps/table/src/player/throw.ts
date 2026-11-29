import { playImpacts } from '@ltw/sound';
import { soundOn } from '../sound.ts';
import { esc, icon } from '../html.ts';
import type { RollResult } from '../roll.ts';
import { paletteOf } from './dice3d/faces.ts';
import type * as Stage from './dice3d/stage.ts';
import type { DieSpec, Thrown } from './dice3d/stage.ts';

/**
 * The throw on the player's card, as Astra made it for the Lighthouse's player sheet
 * (`apps/web/offline/rolls.js` and `dice.css`, commit f285e9b5): the card stays under a dark veil,
 * the hero and what is rolled stand at the top, each die tumbles across its own stretch of the
 * table, and when every die is still the total rises at the foot with its sum. «Закрыть» or Esc
 * puts the card back.
 */
export interface ThrowRequest {
  readonly campaign: string;
  /** The small line above: who rolls (and what kind of roll). */
  readonly who: string;
  /** The large line: what is rolled. */
  readonly title: string;
  readonly result: RollResult;
}

/**
 * How the throw sits on its screen. The player's card and the DM's book: a dialog over the page,
 * «Закрыть» or Esc. The TV: nobody presses there, so no button, nothing made inert, and the throw
 * goes by itself `hold` ms after the dice are still.
 */
export interface ThrowOptions {
  readonly closable?: boolean;
  readonly hold?: number;
  /** A denser veil, for a light page (the DM's book) or a busy picture (the TV). */
  readonly deep?: boolean;
}

let generation = 0;
let open: {
  host: HTMLElement;
  stages: Thrown[];
  restore: Element | null;
  inert: HTMLElement[];
  closable: boolean;
} | null = null;
let holdTimer = 0;

/** The dice as thrown: a d100 is a tens die and a units die; `shown` is a die's face as a figure. */
type Physical = DieSpec & { readonly dropped: boolean; readonly shown: string };

function physical(result: RollResult): Physical[] {
  return result.dice.flatMap((die): Physical[] => {
    const dropped = die.dropped ?? false;
    if (die.sides === 100) {
      const units = die.value % 10;
      const tens = die.value === 100 ? 0 : (die.value - units) / 10;
      return [
        { kind: 'd10', label: tens, tens: true, dropped, shown: `${String(tens)}0` },
        { kind: 'd10', label: units, tens: false, dropped, shown: String(units) },
      ];
    }
    const kind = `d${String(die.sides)}` as DieSpec['kind'];
    const label = die.sides === 10 ? die.value % 10 : die.value;
    return [{ kind, label, tens: false, dropped, shown: String(die.value) }];
  });
}

function sum(result: RollResult): string {
  const [only] = result.dice;
  if (result.dice.length === 1 && only?.sides === 100 && result.modifier === 0) {
    // A percentile: the tens die and the units die read together.
    const units = only.value % 10;
    const tens = only.value === 100 ? 0 : only.value - units;
    return `${tens === 0 ? '00' : String(tens)} и ${String(units)}`;
  }
  const kept = result.dice.filter((d) => !d.dropped).map((d) => String(d.value));
  const dropped = result.dice.filter((d) => d.dropped).map((d) => String(d.value));
  const modifier =
    result.modifier === 0
      ? ''
      : ` ${result.modifier < 0 ? '−' : '+'} ${String(Math.abs(result.modifier))}`;
  const single = kept.length === 1 && !modifier && !dropped.length;
  let line = single
    ? 'Выпало на кубике'
    : `${kept.join(' + ')}${modifier} = ${String(result.total)}`;
  if (dropped.length) line += ` · не в счёт ${dropped.join(', ')}`;
  if (result.natural === 'twenty') line += ' · естественная 20';
  if (result.natural === 'one') line += ' · естественная 1';
  return line;
}

export function closeThrow(): void {
  generation += 1;
  window.clearTimeout(holdTimer);
  if (!open) return;
  const { host, stages, restore, inert } = open;
  open = null;
  for (const stage of stages) stage.dispose();
  for (const element of inert) element.inert = false;
  host.remove();
  if (restore instanceof HTMLElement) restore.focus({ preventScroll: true });
}

/** A seeded random source for the throw's shape (the value itself is already rolled). */
function seeded(): () => number {
  const seed = new Uint32Array(1);
  crypto.getRandomValues(seed);
  let n = seed[0] ?? 1;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

/** Loads the dice ahead of the first throw, so that one starts at once too. */
export function warmThrow(): void {
  void import('./dice3d/stage.ts').catch(() => null);
}

export async function openThrow(
  root: HTMLElement,
  request: ThrowRequest,
  options: ThrowOptions = {},
): Promise<void> {
  const closable = options.closable ?? true;
  closeThrow();
  const run = generation;
  const palette = paletteOf(request.campaign);
  const dice = physical(request.result);
  const host = document.createElement('section');
  host.className = options.deep ? 'throw is-deep' : 'throw';
  if (closable) {
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
  }
  host.setAttribute('aria-label', `Бросок: ${request.title}`);
  host.style.setProperty('--throw-near', palette.backdrop[0]);
  host.style.setProperty('--throw-far', palette.backdrop[1]);
  host.innerHTML = `<div class="throw-caption"><span class="fine pale">${esc(request.who)}</span><h2>${esc(request.title)}</h2></div>
    <div class="throw-field" data-count="${String(dice.length)}">${dice
      .map(
        () =>
          '<div class="dice-stage" data-state="loading"><span class="ground-shadow" aria-hidden="true"></span><canvas aria-hidden="true"></canvas><span class="stage-sample" aria-hidden="true"></span></div>',
      )
      .join('')}</div>
    <div class="throw-receipt" role="status"><span class="fine pale">${esc(request.result.formula)}</span><strong data-roll-result>…</strong><span class="arithmetic"></span></div>
    ${closable ? `<button type="button" class="plate-button end-throw" aria-label="Закрыть результат">${icon('close').text}Закрыть</button>` : ''}`;
  root.append(host);
  const inert = closable
    ? [...root.children].filter(
        (element): element is HTMLElement =>
          element !== host && element instanceof HTMLElement && !element.inert,
      )
    : [];
  for (const element of inert) element.inert = true;
  open = {
    host,
    stages: [],
    restore: closable ? document.activeElement : null,
    inert,
    closable,
  };
  const button = host.querySelector<HTMLButtonElement>('.end-throw');
  button?.addEventListener('click', closeThrow);
  button?.focus({ preventScroll: true });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = seeded();
  const surfaces = [...host.querySelectorAll<HTMLElement>('.dice-stage')];
  // The stage must be laid out before a die is sized to it.
  await new Promise(requestAnimationFrame);
  let engine: typeof Stage | null = null;
  try {
    engine = await import('./dice3d/stage.ts');
  } catch {
    engine = null;
  }
  if (run !== generation) return;
  const prepared = await Promise.all(
    surfaces.map(async (surface, index) => {
      const die = dice[index];
      if (!die || !engine) return null;
      try {
        return await engine.prepareThrow(surface, die, palette, random);
      } catch {
        return null;
      }
    }),
  );
  // `open` may have been closed while the dice loaded; TypeScript cannot see that across awaits.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (run !== generation || !open) {
    for (const stage of prepared) stage?.dispose();
    return;
  }
  open.stages = prepared.filter((stage): stage is Thrown => stage !== null);
  if (soundOn())
    playImpacts(
      prepared.flatMap((stage) => stage?.hits ?? []),
      0.8,
    );
  await Promise.all(
    prepared.map(async (stage, index) => {
      const surface = surfaces[index];
      if (stage) {
        await stage.play(reduced);
        return;
      }
      // No 3D here: the value as a large figure, as Astra's sheet falls back.
      if (surface) {
        surface.dataset['state'] = 'static';
        const sample = surface.querySelector('.stage-sample');
        if (sample) sample.textContent = dice[index]?.shown ?? '';
      }
    }),
  );
  if (run !== generation) return;
  surfaces.forEach((surface, index) => {
    if (dice[index]?.dropped) surface.classList.add('is-dropped');
  });
  const total = host.querySelector<HTMLElement>('[data-roll-result]');
  if (total) {
    total.textContent = String(request.result.total);
    total.dataset['natural'] = request.result.natural ?? '';
  }
  const arithmetic = host.querySelector('.arithmetic');
  if (arithmetic) arithmetic.textContent = sum(request.result);
  host.classList.add('is-done');
  if (options.hold !== undefined) {
    holdTimer = window.setTimeout(() => {
      if (run === generation) closeThrow();
    }, options.hold);
  }
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && open?.closable) {
    event.preventDefault();
    closeThrow();
  }
});
