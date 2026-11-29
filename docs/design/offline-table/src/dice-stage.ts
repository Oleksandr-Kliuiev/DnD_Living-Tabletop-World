import ivoryUrl from '../../../../apps/web/src/assets/ui-kit/textures/dice-ivory.webp?url';
import obsidianUrl from '../../../../apps/web/src/assets/ui-kit/textures/dice-obsidian.webp?url';
import { listenForUnlock, playImpacts, type Impact } from '../../../../apps/web/src/dice/audio.ts';
import type { DiceEngine, DiceSet } from '../../../../apps/web/src/dice/engine/engine.ts';
import { esc, store } from './html.ts';
import { breakdown, type RollResult } from './roll.ts';

/**
 * A place where 3D dice fall (the DM's book, the TV, the player's card): the product's dice engine
 * (three.js and cannon-es, `apps/web/src/dice/engine/`) over a dimmed copy of what lies beneath,
 * its synthesized knocks, and a plate with the total. The players' dice are obsidian with gold
 * numerals, the DM's ivory (as in the product); the campaign's ornament is pressed into the faces.
 */
const STILL_TUMBLE: readonly Impact[] = [
  { time: 0, speed: 12, pan: 0.2, withDie: false },
  { time: 0.11, speed: 9, pan: 0.1, withDie: false },
  { time: 0.21, speed: 7, pan: -0.05, withDie: true },
  { time: 0.31, speed: 4, pan: -0.1, withDie: false },
];

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });

function webgl(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

async function picture(url: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

let unlocked = false;
/** Sound may start only after a press; the first press anywhere unlocks it. */
export function allowSound(): void {
  if (unlocked) return;
  unlocked = true;
  listenForUnlock();
}

export const soundOn = (): boolean => store.get('sound', true);
export const setSound = (on: boolean): void => {
  store.set('sound', on);
};

export interface StageOptions {
  readonly set: DiceSet;
  /** The campaign's table material, pressed faintly into the faces. */
  readonly ornament: string | null;
  /** How long the plate stays (ms), or 'tap' to stay until pressed. */
  readonly hold: number | 'tap';
  /** Where the plate sits: next to the dice, or large in the middle (the TV). */
  readonly plate: 'near' | 'center';
  readonly dim: 'soft' | 'deep';
}

export class DiceStage {
  readonly #layer: HTMLElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #plate: HTMLElement;
  readonly #options: StageOptions;
  #engine: Promise<DiceEngine | null> | null = null;
  #turn = 0;

  constructor(host: HTMLElement, options: StageOptions) {
    this.#options = options;
    this.#layer = document.createElement('div');
    this.#layer.className = `dice-layer dim-${options.dim} plate-${options.plate}`;
    this.#layer.hidden = true;
    this.#layer.innerHTML =
      '<div class="dice-dim"></div><canvas class="dice-canvas" aria-hidden="true"></canvas><div class="dice-plate" role="status" aria-live="polite"></div>';
    host.append(this.#layer);
    this.#canvas = this.#layer.querySelector('canvas') as HTMLCanvasElement;
    this.#plate = this.#layer.querySelector('.dice-plate') as HTMLElement;
    this.#layer.addEventListener('click', () => {
      this.hide();
    });
    window.addEventListener('resize', () => {
      void this.#engine?.then((engine) => engine?.resize());
    });
  }

  #load(): Promise<DiceEngine | null> {
    this.#engine ??= (async () => {
      if (!webgl()) return null;
      try {
        const [{ DiceEngine }, obsidian, ivory, ornament] = await Promise.all([
          import('../../../../apps/web/src/dice/engine/engine.ts'),
          picture(obsidianUrl),
          picture(ivoryUrl),
          picture(this.#options.ornament ?? ''),
          document.fonts.load('700 64px "Cormorant Garamond"').catch(() => []),
        ]);
        return new DiceEngine(this.#canvas, {
          obsidian: { surface: obsidian, ink: 'gold', ornament },
          ivory: { surface: ivory, ink: 'dark', ornament },
        });
      } catch {
        return null;
      }
    })();
    return this.#engine;
  }

  /** Loads the engine ahead of the first roll (it takes a moment the first time). */
  warm(): void {
    void this.#load();
  }

  /** Throws the dice of `result` and shows its total; a new roll replaces one still showing. */
  async show(result: RollResult, caption = result.label): Promise<void> {
    const turn = ++this.#turn;
    this.#plate.className = 'dice-plate';
    this.#plate.innerHTML = '';
    this.#layer.hidden = false;
    this.#layer.classList.remove('is-leaving');
    // The layer must be laid out before the engine reads its size.
    await new Promise(requestAnimationFrame);
    this.#layer.classList.add('is-shown');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
    const engine = still ? null : await this.#load();
    if (turn !== this.#turn) return;
    let at: { x: number; y: number; top: number; bottom: number } | null = null;
    if (engine) {
      engine.resize();
      const thrown = engine.throw(
        result.dice.map((d) => ({
          sides: d.sides,
          value: d.value,
          ...(d.dropped ? { dropped: true } : {}),
        })),
        this.#options.set,
      );
      if (soundOn()) playImpacts(thrown.hits, 0.8);
      at = await Promise.race([thrown.landed, wait(6000).then(() => null)]);
    } else {
      if (soundOn()) playImpacts(STILL_TUMBLE, 0.8);
      await wait(400);
    }
    if (turn !== this.#turn) return;
    this.#showPlate(result, caption, at);
    if (this.#options.hold === 'tap') return;
    await wait(this.#options.hold);
    if (turn === this.#turn) this.hide();
  }

  #showPlate(
    result: RollResult,
    caption: string,
    at: { x: number; y: number; top: number; bottom: number } | null,
  ): void {
    const plate = this.#plate;
    const nat =
      result.natural === 'twenty' ? ' is-twenty' : result.natural === 'one' ? ' is-one' : '';
    plate.className = `dice-plate is-up${nat}`;
    const note =
      result.natural === 'twenty'
        ? '<span class="dice-plate-nat">Естественная двадцатка</span>'
        : result.natural === 'one'
          ? '<span class="dice-plate-nat">Естественная единица</span>'
          : '';
    plate.innerHTML = `<span class="dice-plate-label">${esc(caption)}</span><strong class="dice-plate-total">${String(result.total)}</strong><span class="dice-plate-detail">${esc(result.formula)}: ${esc(breakdown(result))}</span>${note}`;
    if (this.#options.plate === 'center' || !at) {
      plate.style.left = '';
      plate.style.top = '';
      return;
    }
    const box = this.#layer.getBoundingClientRect();
    const above = at.top - box.top > 200;
    const x = Math.min(Math.max(at.x - box.left, 150), box.width - 150);
    plate.style.left = `${String(Math.round(x))}px`;
    plate.style.top = `${String(Math.round(above ? at.top - box.top - 16 : at.bottom - box.top + 16))}px`;
    plate.classList.add(above ? 'is-above' : 'is-below');
  }

  hide(): void {
    this.#turn += 1;
    if (this.#layer.hidden) return;
    this.#layer.classList.add('is-leaving');
    const turn = this.#turn;
    window.setTimeout(() => {
      if (turn !== this.#turn) return;
      this.#layer.hidden = true;
      this.#layer.classList.remove('is-shown', 'is-leaving');
      void this.#engine?.then((engine) => engine?.clear());
    }, 420);
  }
}
