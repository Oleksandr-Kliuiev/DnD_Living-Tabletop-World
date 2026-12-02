import { giveName, givenName } from '../hero-names.ts';
import { store } from '../html.ts';
import { sayNext } from './card-keep.ts';

/**
 * The table's word on the card (offline Stage 1490, ADR 0091): the level the DM's table has
 * reached and the name the DM gave this hero, heard from the book over the relay. The card follows
 * both, says once what changed, and from then on shows the level as the DM's — its own «−» and «+»
 * are for a table whose book it cannot hear.
 */
const ledKey = (campaign: string) => `leveltold:${campaign}`;

/** Whether the DM's book has told this phone the table's level. */
export const levelLed = (campaign: string): boolean => store.get<boolean>(ledKey(campaign), false);

interface Hooks {
  readonly root: HTMLElement;
  readonly campaign: string;
  readonly hero: string;
  /** The hero's name in its book, and the lowest level it is written at. */
  readonly bookName: string;
  readonly lowest: number;
  /** The level the card stands at, and where it is kept. */
  readonly level: number;
  readonly levelKey: string;
  readonly stateKey: string;
}

export function tableHeard(
  o: Hooks,
  heard: { readonly level: number; readonly name: string | null },
): void {
  const said: string[] = [];
  const first = !levelLed(o.campaign);
  if (first) store.set(ledKey(o.campaign), true);
  if (heard.level !== o.level && heard.level >= o.lowest) {
    store.set(o.levelKey, heard.level);
    said.push(`Мастер ведёт уровень стола: теперь ${String(heard.level)}.`);
  }
  const before = givenName(o.campaign, o.hero);
  giveName(o.campaign, o.hero, heard.name ?? '', o.bookName);
  const after = givenName(o.campaign, o.hero);
  if (after !== before) said.push(`Имя героя за этим столом: ${after ?? o.bookName}.`);
  if (said.length === 0) {
    // Nothing changed but who leads the level: said in place, without drawing the card again (a
    // throw or an open sheet is not cut short).
    if (first) {
      const row = o.root.querySelector<HTMLElement>('.player-level');
      for (const button of row?.querySelectorAll('[data-p="level"]') ?? []) button.remove();
      row
        ?.querySelector('b')
        ?.insertAdjacentHTML('afterend', '<small class="level-led">ведёт мастер</small>');
    }
    return;
  }
  sayNext(o.stateKey, said.join(' '));
  // The card is drawn again with the level and the name, as after its own level's change.
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
