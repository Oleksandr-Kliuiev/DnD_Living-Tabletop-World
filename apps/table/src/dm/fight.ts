import type { Campaign, Encounter } from '../data.ts';
import { h, icon, raw, store, type Html } from '../html.ts';
import { current, show, type FightState, type Fighter } from '../link.ts';
import { roll } from '../roll.ts';
import { initiative } from '../sheet.ts';
import { fightBoard } from '../tv/views.ts';
import { damageType, signed } from '../words.ts';
import { castButton, dmText } from './cards.ts';
import type { SpreadView } from './leaves.ts';

/**
 * A fight in the DM's book: how to run it and the foes on the left; the battle map, the order and
 * the foes' hit points on the right. Started, it goes to the TV: the map, the figures, whose turn —
 * never a number of hit points (a hurt foe shows as hurt).
 */
interface Local {
  readonly started: boolean;
  readonly state: FightState;
}

const fights = new Map<string, Local>();

function fresh(campaign: Campaign, encounter: Encounter): FightState {
  const fighters: Fighter[] = encounter.combatants.map((c) => {
    const hero = campaign.heroes.find((x) => x.key === c.entity);
    const foe = encounter.foes[c.entity];
    return {
      id: c.entity,
      name: hero?.name ?? foe?.name ?? c.entity,
      side: c.side,
      img: hero ? (hero.mini?.src ?? hero.img?.thumb ?? null) : (foe?.token?.src ?? null),
      x: c.position.x,
      y: c.position.y,
      init: 0,
      hp: foe ? foe.statBlock.hitPoints.max : null,
      maxHp: foe ? foe.statBlock.hitPoints.max : null,
      ac: foe ? foe.statBlock.armorClass : null,
    };
  });
  return { encounter: encounter.key, round: 1, turn: 0, fighters };
}

function local(campaign: Campaign, encounter: Encounter): Local {
  const key = `${campaign.id}:${encounter.key}`;
  let found = fights.get(key);
  if (!found) {
    found = store.get<Local | null>(`fight:${key}`, null) ?? {
      started: false,
      state: fresh(campaign, encounter),
    };
    fights.set(key, found);
  }
  return found;
}

function save(campaign: Campaign, next: Local, cast: boolean): void {
  const key = `${campaign.id}:${next.state.encounter}`;
  fights.set(key, next);
  store.set(`fight:${key}`, next);
  const tv = current();
  const onTv = tv?.view.kind === 'fight' && tv.view.fight.encounter === next.state.encounter;
  if (next.started && (cast || onTv)) show(campaign.id, { kind: 'fight', fight: next.state });
}

export function startFight(campaign: Campaign, key: string): void {
  const encounter = campaign.encounters.find((e) => e.key === key);
  if (!encounter) return;
  const state = fresh(campaign, encounter);
  const rolled = state.fighters.map((f) => {
    const hero = campaign.heroes.find((x) => x.key === f.id);
    const bonus = hero
      ? initiative(hero.sheet)
      : (encounter.foes[f.id]?.statBlock.initiativeBonus ?? 0);
    return {
      ...f,
      init: roll({ label: 'Инициатива', dice: [{ sides: 20, count: 1 }], modifier: bonus }).total,
    };
  });
  rolled.sort((a, b) => b.init - a.init);
  save(campaign, { started: true, state: { ...state, fighters: rolled } }, true);
}

function foeBlocks(encounter: Encounter): Html {
  return h`${Object.values(encounter.foes).map((foe) => {
    const s = foe.statBlock;
    return h`<article class="statblock">
      <header>${foe.token ? h`<img src="${foe.token.src}" alt="" />` : ''}<div><h4>${foe.name}</h4>
      <p class="statline"><span>КД <b>${s.armorClass}</b></span><span>Хиты <b>${s.hitPoints.max}</b></span><span>Скорость <b>${s.speedFt}</b> фт</span><span>Иниц. <b>${signed(s.initiativeBonus)}</b></span></p></div></header>
      <p class="muted">${foe.description}</p>
      <ul class="attacks">${s.attacks.map((a) => {
        const dmg = `${String(a.damage.count)}к${String(a.damage.sides)}${a.damage.bonus ? signed(a.damage.bonus).replace('−', '-') : ''}`;
        return h`<li><b>${a.name}</b> ${signed(a.bonus)} к попаданию, ${dmg.replace('-', '−')} ${damageType(a.damage.type)}
          <span class="attack-rolls"><button type="button" class="ref roll" data-act="roll" data-formula="1к20${signed(a.bonus).replace('−', '-')}" data-label="${foe.name}: ${a.name}">атака</button>
          <button type="button" class="ref roll" data-act="roll" data-formula="${dmg}" data-label="${foe.name}: урон">урон</button></span></li>`;
      })}${s.attacksPerAction > 1 ? h`<li class="muted">Атак за действие: ${s.attacksPerAction}</li>` : ''}</ul>
    </article>`;
  })}`;
}

export function fightPanel(campaign: Campaign, key: string): Html {
  const encounter = campaign.encounters.find((e) => e.key === key);
  if (!encounter) return raw('');
  const { started, state } = local(campaign, encounter);
  const order = started
    ? h`<ol class="order">${state.fighters.map((f, index) => {
        const down = f.hp !== null && f.hp <= 0;
        return h`<li class="${index === state.turn ? 'is-turn' : ''} side-${f.side} ${down ? 'is-down' : ''}">
          <button type="button" class="order-who" data-act="fight-turn" data-index="${index}">
            ${f.img ? h`<img src="${f.img}" alt="" />` : ''}<span>${f.name}</span></button>
          <span class="order-init" title="Инициатива">${f.init}</span>
          ${
            f.hp !== null
              ? h`<span class="hp"><button type="button" data-act="fight-hp" data-id="${f.id}" data-delta="-1" aria-label="Минус хит">${icon('minus')}</button>
            <b>${f.hp}</b><small>/${f.maxHp ?? ''}</small>
            <button type="button" data-act="fight-hp" data-id="${f.id}" data-delta="1" aria-label="Плюс хит">${icon('plus')}</button>
            <button type="button" class="hp-big" data-act="fight-hp" data-id="${f.id}" data-delta="-5">−5</button></span>`
              : h`<span class="muted small">хиты у игрока</span>`
          }
        </li>`;
      })}</ol>`
    : h`<p class="muted">Бой ещё не начат. «Начать бой» бросит инициативу всем (героям — по их Ловкости) и выведет карту на телевизор.</p>`;
  return h`<div class="fight-board-wrap">${fightBoard(campaign, state, true)}</div>
    <p class="muted small">Фигуры можно переставлять пальцем или мышью — телевизор повторит.</p>
    <div class="cast-row">${
      started
        ? h`<span class="round">Раунд <b>${state.round}</b></span>
          <button type="button" class="primary" data-act="fight-next">${icon('next')}<span>Следующий ход</span></button>
          ${castButton({ kind: 'fight', fight: state }, 'Бой на ТВ', 'is-wide')}
          <button type="button" class="cast is-wide is-quiet" data-act="fight-end">${icon('close')}<span>Закончить</span></button>`
        : h`<button type="button" class="primary" data-act="start-fight" data-key="${key}">${icon('sword')}<span>Начать бой</span></button>`
    }</div>
    ${order}`;
}

export function fightSpread(campaign: Campaign, key: string): SpreadView {
  const encounter = campaign.encounters.find((e) => e.key === key);
  if (!encounter) return { head: 'Бои', left: raw(''), right: raw('') };
  return {
    head: `Бой · ${encounter.title}`,
    left: h`<span class="eyebrow">Бой · ${campaign.places[encounter.location]?.name ?? ''}</span>
      <h2 class="scene-title">${encounter.title}</h2>
      <section class="how"><h3>Как вести бой</h3>${dmText(encounter.trigger)}</section>
      <section><h3>Противники</h3>${foeBlocks(encounter)}</section>`,
    right: h`<div class="fight-panel" data-encounter="${key}">${fightPanel(campaign, key)}</div>`,
  };
}

/** The fight's own presses; returns true when it handled one (the panel then redraws). */
export function fightAction(
  campaign: Campaign,
  target: HTMLElement,
  panelKey: string | null,
): boolean {
  const act = target.dataset['act'];
  const encounter = campaign.encounters.find((e) => e.key === panelKey);
  if (!encounter) return false;
  const { started, state } = local(campaign, encounter);
  if (!started) return false;
  const fighters = [...state.fighters];
  if (act === 'fight-next') {
    let turn = state.turn;
    let round = state.round;
    for (let step = 0; step < fighters.length; step += 1) {
      turn = (turn + 1) % fighters.length;
      if (turn === 0) round += 1;
      const f = fighters[turn];
      if (!f || f.hp === null || f.hp > 0) break;
    }
    save(campaign, { started, state: { ...state, turn, round } }, false);
    return true;
  }
  if (act === 'fight-turn') {
    save(
      campaign,
      { started, state: { ...state, turn: Number(target.dataset['index'] ?? 0) } },
      false,
    );
    return true;
  }
  if (act === 'fight-hp') {
    const id = target.dataset['id'];
    const delta = Number(target.dataset['delta'] ?? 0);
    const next = fighters.map((f) =>
      f.id === id && f.hp !== null
        ? { ...f, hp: Math.max(0, Math.min(f.maxHp ?? 999, f.hp + delta)) }
        : f,
    );
    save(campaign, { started, state: { ...state, fighters: next } }, false);
    return true;
  }
  if (act === 'fight-end') {
    save(campaign, { started: false, state: fresh(campaign, encounter) }, false);
    show(campaign.id, { kind: 'scene', place: encounter.location });
    return true;
  }
  return false;
}

/** Moves a figure on the DM's board; the TV follows. */
export function bindBoardDrag(campaign: Campaign, root: HTMLElement, redraw: () => void): void {
  root.addEventListener('pointerdown', (event) => {
    const token = (event.target as Element).closest<HTMLElement>('.fight-panel [data-token]');
    const board = token?.closest<HTMLElement>('.board');
    const panel = token?.closest<HTMLElement>('.fight-panel');
    const encounter = campaign.encounters.find((e) => e.key === panel?.dataset['encounter']);
    if (!token || !board || !encounter?.map) return;
    event.preventDefault();
    token.setPointerCapture(event.pointerId);
    token.classList.add('is-dragging');
    const [w, hgt] = encounter.map.grid;
    const box = board.getBoundingClientRect();
    const place = (e: PointerEvent) => {
      const x = Math.min(Math.max((e.clientX - box.left) / box.width, 0), 0.999);
      const y = Math.min(Math.max((e.clientY - box.top) / box.height, 0), 0.999);
      return { x, y, cx: Math.floor(x * w), cy: Math.floor(y * hgt) };
    };
    const move = (e: PointerEvent) => {
      const p = place(e);
      token.style.left = `${(p.x * 100).toFixed(2)}%`;
      token.style.top = `${(p.y * 100).toFixed(2)}%`;
    };
    const up = (e: PointerEvent) => {
      token.removeEventListener('pointermove', move);
      token.removeEventListener('pointerup', up);
      token.removeEventListener('pointercancel', up);
      const p = place(e);
      const now = local(campaign, encounter);
      const fighters = now.state.fighters.map((f) =>
        f.id === token.dataset['token'] ? { ...f, x: p.cx, y: p.cy } : f,
      );
      save(campaign, { ...now, state: { ...now.state, fighters } }, false);
      redraw();
    };
    token.addEventListener('pointermove', move);
    token.addEventListener('pointerup', up);
    token.addEventListener('pointercancel', up);
  });
}
