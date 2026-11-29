import { signed } from './words.ts';

/**
 * Dice arithmetic of the demo. Values come from the browser's cryptographic random source; the 3D
 * throw then lands on them (the product's engine relabels faces, `apps/web/src/dice/engine/`).
 */
export type Sides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export interface DieResult {
  readonly sides: Sides;
  readonly value: number;
  readonly dropped?: boolean;
}

export interface RollSpec {
  readonly label: string;
  readonly dice: readonly { readonly sides: Sides; readonly count: number }[];
  readonly modifier: number;
  readonly mode?: 'advantage' | 'disadvantage' | null;
}

export interface RollResult {
  readonly id: string;
  readonly label: string;
  readonly formula: string;
  readonly dice: readonly DieResult[];
  readonly modifier: number;
  readonly total: number;
  /** A single d20 showing 20 or 1 (after advantage or disadvantage). */
  readonly natural: 'twenty' | 'one' | null;
  readonly mode: 'advantage' | 'disadvantage' | null;
}

const SIDES: readonly Sides[] = [4, 6, 8, 10, 12, 20, 100];

function fair(sides: number): number {
  const buffer = new Uint32Array(1);
  const limit = Math.floor(0x1_0000_0000 / sides) * sides;
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0] ?? 0;
    if (value < limit) return (value % sides) + 1;
  }
}

/** "2к6 + 3", the way a Russian table writes it. */
export function formulaOf(spec: RollSpec): string {
  const dice = spec.dice
    .filter((d) => d.count > 0)
    .map((d) => `${d.count === 1 ? '' : String(d.count)}к${String(d.sides)}`)
    .join(' + ');
  const mode =
    spec.mode === 'advantage'
      ? ' с преимуществом'
      : spec.mode === 'disadvantage'
        ? ' с помехой'
        : '';
  const modifier = spec.modifier === 0 ? '' : ` ${signed(spec.modifier).replace(/^([+−])/, '$1 ')}`;
  return `${dice || 'к20'}${modifier}${mode}`;
}

export function roll(spec: RollSpec): RollResult {
  const dice: DieResult[] = [];
  const single20 = spec.dice.length === 1 && spec.dice[0]?.sides === 20 && spec.dice[0].count === 1;
  const mode = single20 ? (spec.mode ?? null) : null;
  if (mode) {
    const a = fair(20);
    const b = fair(20);
    const keepA = mode === 'advantage' ? a >= b : a <= b;
    dice.push({ sides: 20, value: a, dropped: !keepA }, { sides: 20, value: b, dropped: keepA });
  } else {
    for (const group of spec.dice) {
      for (let i = 0; i < group.count; i += 1)
        dice.push({ sides: group.sides, value: fair(group.sides) });
    }
  }
  const counted = dice.filter((d) => !d.dropped);
  const total = counted.reduce((sum, d) => sum + d.value, 0) + spec.modifier;
  const kept = counted.length === 1 && counted[0]?.sides === 20 ? counted[0].value : null;
  return {
    id: `${String(Date.now())}-${String(fair(1_000_000))}`,
    label: spec.label,
    formula: formulaOf(spec),
    dice,
    modifier: spec.modifier,
    total,
    natural: kept === 20 ? 'twenty' : kept === 1 ? 'one' : null,
    mode,
  };
}

/** Parses "1к8+3", "2d6 − 1", "к20". */
export function parse(formula: string, label: string): RollSpec {
  const dice: { sides: Sides; count: number }[] = [];
  let modifier = 0;
  const text = formula.replace(/\s+/g, '').replace(/−/g, '-').toLowerCase();
  for (const term of text.match(/[+-]?[^+-]+/g) ?? []) {
    const die = /^([+-]?)(\d*)[кd](\d+)$/.exec(term);
    if (die) {
      const sides = Number(die[3]) as Sides;
      if (SIDES.includes(sides)) dice.push({ sides, count: Number(die[2] || '1') });
    } else if (/^[+-]?\d+$/.test(term)) {
      modifier += Number(term);
    }
  }
  return { label, dice: dice.length ? dice : [{ sides: 20, count: 1 }], modifier };
}

/** What the plate says under the total: the dice counted, the modifier, a die not counted. */
export function breakdown(result: RollResult): string {
  const kept = result.dice.filter((d) => !d.dropped).map((d) => String(d.value));
  const dropped = result.dice.filter((d) => d.dropped).map((d) => String(d.value));
  const modifier =
    result.modifier === 0
      ? ''
      : ` ${result.modifier < 0 ? '−' : '+'} ${String(Math.abs(result.modifier))}`;
  const aside = dropped.length ? ` · не в счёт ${dropped.join(', ')}` : '';
  return `${kept.join(' + ')}${modifier}${aside}`;
}
