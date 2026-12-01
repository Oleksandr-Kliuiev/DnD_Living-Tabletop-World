import type { FightState } from '../link.ts';

/**
 * The fight's summary (ADR 0078 §6), read from its log: how many rounds, who fell, and the damage
 * each figure dealt and took. A figure that left the fight keeps its line by its log's name.
 */
export interface SummaryLine {
  readonly id: string;
  readonly name: string;
  readonly side: string;
  readonly dealt: number;
  readonly taken: number;
  readonly fell: boolean;
}

export interface Summary {
  readonly rounds: number;
  readonly lines: readonly SummaryLine[];
  readonly fallen: readonly string[];
}

export function summary(state: FightState): Summary {
  const log = state.log ?? [];
  const dealt = new Map<string, number>();
  const taken = new Map<string, number>();
  const fell = new Set<string>();
  for (const line of log) {
    if (line.amount !== undefined) {
      if (line.by) dealt.set(line.by, (dealt.get(line.by) ?? 0) + line.amount);
      if (line.to) taken.set(line.to, (taken.get(line.to) ?? 0) + line.amount);
    }
    if (line.fell) fell.add(line.fell);
  }
  const lines = state.fighters.map((f) => ({
    id: f.id,
    name: f.name,
    side: f.side,
    dealt: dealt.get(f.id) ?? 0,
    taken: taken.get(f.id) ?? 0,
    fell: fell.has(f.id) || (f.kind !== 'hero' && f.hp !== null && f.hp <= 0),
  }));
  return {
    rounds: state.round,
    lines,
    fallen: lines.filter((l) => l.fell).map((l) => l.name),
  };
}
