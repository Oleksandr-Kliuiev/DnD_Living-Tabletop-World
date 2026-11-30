import type { Campaign, Encounter } from '../data.ts';
import { h, icon, raw, store, type Html } from '../html.ts';
import { current, show, type FightState } from '../link.ts';
import { fightBoard } from '../tv/views.ts';
import { damageType, signed } from '../words.ts';
import { castButton, dmText } from './cards.ts';
import {
  changeHp,
  freshFight,
  gridOf,
  moveFighter,
  nextTurn,
  rollInitiative,
  withCurrentArt,
} from './fight-state.ts';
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

function local(campaign: Campaign, encounter: Encounter): Local {
  // Per party size: a table of five fights other foes than a table of three (offline Stage 1300).
  const key = `${campaign.id}:${String(campaign.heroes.length)}:${encounter.key}`;
  let found = fights.get(key);
  if (!found) {
    const saved = store.get<Local | null>(`fight:${key}`, null);
    found = saved
      ? { ...saved, state: withCurrentArt(campaign, encounter, saved.state) }
      : { started: false, state: freshFight(campaign, encounter) };
    fights.set(key, found);
  }
  return found;
}

function save(campaign: Campaign, next: Local, cast: boolean): void {
  const key = `${campaign.id}:${String(campaign.heroes.length)}:${next.state.encounter}`;
  fights.set(key, next);
  store.set(`fight:${key}`, next);
  const tv = current();
  const onTv = tv?.view.kind === 'fight' && tv.view.fight.encounter === next.state.encounter;
  if (next.started && (cast || onTv)) show(campaign.id, { kind: 'fight', fight: next.state });
}

export function startFight(campaign: Campaign, key: string): void {
  const encounter = campaign.encounters.find((e) => e.key === key);
  if (!encounter) return;
  save(campaign, { started: true, state: rollInitiative(campaign, encounter) }, true);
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
            <button type="button" class="hp-big" data-act="fight-hp" data-id="${f.id}" data-delta="-5">−5</button>
            <button type="button" class="hp-big" data-act="fight-hp" data-id="${f.id}" data-delta="-10">−10</button></span>`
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
  if (act === 'fight-next') {
    save(campaign, { started, state: nextTurn(state) }, false);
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
    const next = changeHp(state, target.dataset['id'] ?? '', Number(target.dataset['delta'] ?? 0));
    save(campaign, { started, state: next }, false);
    return true;
  }
  if (act === 'fight-end') {
    save(campaign, { started: false, state: freshFight(campaign, encounter) }, false);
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
    if (!token || !board || !encounter) return;
    event.preventDefault();
    token.setPointerCapture(event.pointerId);
    token.classList.add('is-dragging');
    const [w, hgt] = gridOf(encounter);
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
      const moved = moveFighter(now.state, [w, hgt], token.dataset['token'] ?? '', p.cx, p.cy);
      save(campaign, { ...now, state: moved }, false);
      redraw();
    };
    token.addEventListener('pointermove', move);
    token.addEventListener('pointerup', up);
    token.addEventListener('pointercancel', up);
  });
}
