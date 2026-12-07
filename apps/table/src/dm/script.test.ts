import { describe, expect, it } from 'vitest';

import type { Campaign, Step } from '../data.ts';
import { script } from './script.ts';

/** The scene as a script (ADR 0110): what the DM reads, in order, and the book's data behind it. */
const campaign = {
  id: 'test',
  people: [
    {
      key: 'runa',
      name: 'Капитан Руна',
      voice: 'Короткие фразы.',
      want: 'Вернуть экипаж.',
      knows: ['Адрес Северина.'],
    },
  ],
  clues: [{ key: 'log', name: 'Журнал', appearance: 'Открытый журнал.', statement: 'Задержки.' }],
  handouts: [{ key: 'ticket', title: 'Билет', text: '' }],
} as unknown as Campaign;

const steps: Step[] = [
  {
    kind: 'enter',
    person: 'runa',
    when: 'Сразу.',
    look: 'Серебряные волосы.',
    line: '«Садитесь».',
    topics: [{ ask: 'Где?', say: '«В саду»' }],
    keep: 'О подписи молчит.',
  },
  { kind: 'enter', name: 'Пекарь', line: '«Пирог!»', optional: true, when: 'Если позовут.' },
  { kind: 'clue', clue: 'log', when: 'Если осмотрят.' },
  { kind: 'clue', handout: 'ticket', text: 'Покажите билет.' },
  { kind: 'roll', text: 'Внимательность Сл 10.' },
  { kind: 'end', when: 'Когда увидели.', bridge: 'Скрипят ворота.' },
];

describe('a scene as a script', () => {
  const html = String(script(campaign, 'p1', steps, 'Гармошка играет.', 'Пристань'));

  it('opens with the read-aloud and numbers every step after it', () => {
    expect(html.match(/<li class="step /g)).toHaveLength(steps.length + 1);
    expect(html.indexOf('Гармошка играет.')).toBeLessThan(html.indexOf('Садитесь'));
  });

  it('brings a person in with their look read aloud, their voice from the card and their line', () => {
    expect(html).toContain('data-act="person" data-key="runa"');
    expect(html).toContain('Как выглядит — вслух');
    expect(html).toContain('Короткие фразы.');
    expect(html).toContain('<p class="say">«Садитесь».</p>');
    expect(html).toContain('Если спросят');
    expect(html).toContain('Не скажет');
  });

  it('names a person without a card in plain bold, not as a link', () => {
    expect(html).toContain('<b>Пекарь</b>');
  });

  it('reads a find aloud from the clue, marks it, and casts a handout', () => {
    expect(html).toContain('Открытый журнал.');
    expect(html).toContain('data-act="clue" data-key="log"');
    expect(html).toContain('&quot;handout&quot;:&quot;ticket&quot;');
  });

  it('ends the scene with the bridge read aloud and a button to the next page', () => {
    expect(html).toContain('Переход — вслух');
    expect(html).toContain('data-act="step-next"');
    expect(html).toContain('Дальше: Пристань');
  });

  it('marks a step played only by the table’s press: none is played or current at first', () => {
    expect(html.match(/class="step-n"/g)).toHaveLength(steps.length + 1);
    expect(html).toContain('data-act="step-done" data-page="p1" data-n="0"');
    expect(html).not.toContain('is-done');
    expect(html).not.toContain('is-now');
  });

  it('sets a step the table may skip apart', () => {
    expect(html).toContain('step is-enter is-optional');
    expect(html).toContain('по ситуации');
  });

  it('gives the card’s wants and knowledge for a question the script did not foresee', () => {
    expect(html).toContain('Спросили о другом');
    expect(html).toContain('Вернуть экипаж.');
    expect(html).toContain('Адрес Северина.');
  });
});
