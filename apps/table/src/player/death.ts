import { h, type Html } from '../html.ts';
import { deathState, type DeathSaves } from '../fight/rules.ts';

/**
 * Death saving throws on the hero's card (ADR 0078 §3): shown while the hero is at 0 hit points —
 * three marks for successes, three for failures, the roll and «урон на нуле». Three successes: the
 * hero is stable; three failures: dead. Any healing clears them (the card does it).
 */
export const NO_SAVES: DeathSaves = { ok: 0, fail: 0 };

function marks(n: number, kind: 'ok' | 'fail'): Html {
  return h`${[0, 1, 2].map((i) => h`<i class="death-mark is-${kind} ${i < n ? 'is-on' : ''}"></i>`)}`;
}

export function deathWord(saves: DeathSaves): string {
  const state = deathState(saves);
  if (state === 'dead') return 'Герой погиб. Вернуть его может только магия.';
  if (state === 'stable')
    return 'Стабилен: без сознания, но больше не бросает. Очнётся через 1к4 часа.';
  return 'Без сознания. В начале своего хода бросьте спасбросок: 10 и выше — успех.';
}

export function deathMarkup(saves: DeathSaves): Html {
  const state = deathState(saves);
  return h`<section class="death" aria-label="Спасброски от смерти" data-state="${state}">
    <h2>Спасброски от смерти</h2>
    <div class="death-rows">
      <div class="death-row" aria-label="Успехи: ${saves.ok} из 3"><span>Успехи</span>${marks(saves.ok, 'ok')}</div>
      <div class="death-row" aria-label="Провалы: ${saves.fail} из 3"><span>Провалы</span>${marks(saves.fail, 'fail')}</div>
    </div>
    <p class="death-word">${deathWord(saves)}</p>
    <div class="death-actions">
      <button type="button" class="roll-pill" data-p="death" ${state === 'dying' ? '' : 'disabled'}>Бросить спасбросок</button>
      <button type="button" class="roll-pill is-damage" data-p="death-hurt" ${state === 'dead' ? 'disabled' : ''}>Урон на нуле</button>
    </div>
  </section>`;
}
