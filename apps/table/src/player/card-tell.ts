import { soundOn } from '../sound.ts';
import { readTurn, wordFor, type RemoteTurn, type TurnWord } from '../remote/turn.ts';

/**
 * What the card does with the book's word (offline Stage 1550, ADR 0095). For now the fight's
 * turn: a line under the card's header that stays in view — «Ваш ход» loud and once felt (the
 * phone hums where it can), «Вы следующий» as a heads-up, else who acts and the round. The book
 * says the turn again every 20 seconds; a line not heard for 75 seconds is taken away, since a
 * phone that lost the table must not go on saying «Ваш ход».
 */
const STALE_MS = 75_000;

const WORDS: Readonly<Record<Exclude<TurnWord, 'none'>, (turn: RemoteTurn) => string>> = {
  yours: () => 'Ваш ход!',
  next: (turn) => `Вы следующий — ходит ${turn.name}`,
  other: (turn) => `Ходит ${turn.name}`,
};

function hum(): void {
  try {
    if (soundOn() && 'vibrate' in navigator) navigator.vibrate([140, 70, 140]);
  } catch {
    // A phone that refuses says it with the line alone.
  }
}

export function bindTell(
  root: HTMLElement,
  hero: string,
): {
  readonly heard: (word: {
    readonly kind: string;
    readonly body: Readonly<Record<string, unknown>>;
  }) => void;
  readonly stop: () => void;
} {
  const line = root.querySelector<HTMLElement>('.turn-line');
  let was: TurnWord = 'none';
  let stale = 0;
  const show = (turn: RemoteTurn | null) => {
    window.clearTimeout(stale);
    const word = turn ? wordFor(turn, hero) : 'none';
    if (line) {
      line.hidden = word === 'none' || !turn;
      line.dataset['turn'] = word;
      line.innerHTML = '';
      if (turn && word !== 'none') {
        const round = document.createElement('span');
        round.className = 'turn-round';
        round.textContent = `Раунд ${String(turn.round)}`;
        const text = document.createElement('b');
        text.textContent = WORDS[word](turn);
        line.append(text, round);
      }
    }
    if (word === 'yours' && was !== 'yours') hum();
    was = word;
    if (word !== 'none')
      stale = window.setTimeout(() => {
        show(null);
      }, STALE_MS);
  };
  return {
    heard: (word) => {
      if (word.kind !== 'turn') return;
      const turn = readTurn(word.body);
      if (turn) show(turn);
    },
    stop: () => {
      window.clearTimeout(stale);
    },
  };
}
