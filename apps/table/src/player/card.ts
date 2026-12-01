import { dieFace, skillArt } from '../art.ts';
import { dress, type Campaign, type Hero } from '../data.ts';
import { setSound, soundOn } from '../sound.ts';
import { h, icon, must, paragraphs, raw, store, type Html } from '../html.ts';
import { parse, roll, type RollSpec, type Sides } from '../roll.ts';
import {
  abilityMod,
  initiative,
  level,
  passivePerception,
  proficiency,
  saveBonus,
  skillBonus,
  spellPower,
  weaponRoll,
} from '../sheet.ts';
import { ABILITIES, ABILITY, CLASSES, SKILLS, SPELLS, WEAPONS, signed } from '../words.ts';
import { closeThrow, openThrow } from './throw.ts';
import { atLevel, MAX_LEVEL } from '../levels.ts';
import type { RemoteRoll } from '../remote/message.ts';
import { sendRoll, sendStatus } from '../remote/relay.ts';
import { deathSave, hurtAtZero, type DeathSaves } from '../fight/rules.ts';
import { deathMarkup, NO_SAVES } from './death.ts';
import { joinedRoom, sendsToTv, setSendsToTv } from '../remote/room.ts';

/**
 * The player's screen (docs/OFFLINE_TABLE_PLAN.md §5): the hero's card in the campaign's style on
 * the player's own phone. Everything rolls with a press — the background dims and the obsidian
 * dice fall across the card. Hit points and spent spell slots stay on this phone; at 0 hit points
 * the card keeps death saving throws, and the hero's status goes to the table's book (ADR 0078).
 */
interface Kept {
  readonly hp: number;
  readonly slots: readonly number[];
  /** The maximum the hit points were kept against: a new level adds its gain (offline Stage 1310). */
  readonly max?: number;
  readonly saves?: DeathSaves;
}

const SIDES: readonly Sides[] = [4, 6, 8, 10, 12, 20, 100];

/** «На ТВ» on the card (ADR 0077): only when the phone joined a table's room. */
function tvToggle(campaign: Campaign): Html {
  if (!joinedRoom(campaign.id)) return raw('');
  const on = sendsToTv(campaign.id);
  return h`<button type="button" class="tool to-tv" data-p="totv" aria-pressed="${String(on)}" title="${on ? 'Броски видны на телевизоре' : 'Броски только на этом телефоне'}">${icon('tv')}<span>На ТВ</span></button>`;
}

function cardMarkup(campaign: Campaign, hero: Hero, kept: Kept, lowest: number): Html {
  const s = hero.sheet;
  const classes = s.classes
    .map((c) => `${CLASSES[c.classId] ?? c.classId}, ${String(c.level)} уровень`)
    .join(' · ');
  const power = spellPower(s);
  const skills = Object.entries(SKILLS).sort((a, b) => a[1].name.localeCompare(b[1].name, 'ru'));
  return h`<div class="player-scroll">
    <header class="player-top">
      <a class="dm-home" href="#player-${campaign.id}" aria-label="Другой герой">${icon('left')}</a>
      <span class="player-campaign">${campaign.title}</span>
      <span class="player-tools">${tvToggle(campaign)}<button type="button" class="tool icon-only" data-p="sound" aria-label="Звук кубиков" aria-pressed="${String(soundOn())}">${icon(soundOn() ? 'sound' : 'mute')}</button></span>
    </header>
    <p class="tv-heard" role="status" aria-live="polite"></p>
    <div class="sheet"><div class="sheet-side">
    <section class="hero-plate">
      ${hero.img ? h`<img class="hero-art" src="${hero.img.src}" alt="" />` : ''}
      <div class="hero-name-plate"><span class="eyebrow">${classes}</span><h1>${hero.name}</h1></div>
    </section>
    <div class="player-level" role="group" aria-label="Уровень героя">
      <span>Уровень</span>
      <button type="button" data-p="level" data-delta="-1" aria-label="Уровень ниже" ${level(s) <= lowest ? 'disabled' : ''}>${icon('minus')}</button>
      <b>${level(s)}</b>
      <button type="button" data-p="level" data-delta="1" aria-label="Уровень выше" ${level(s) >= MAX_LEVEL ? 'disabled' : ''}>${icon('plus')}</button>
    </div>
    <section class="vitals">
      <div class="vital shield"><b>${s.armorClass}</b><span>КД</span></div>
      <div class="vital hp" aria-label="Хиты">
        <button type="button" data-p="hp" data-delta="-1" aria-label="Минус хит">${icon('minus')}</button>
        <div><b class="hp-now">${kept.hp}</b><small>из ${s.hitPoints.max}</small><span>Хиты</span></div>
        <button type="button" data-p="hp" data-delta="1" aria-label="Плюс хит">${icon('plus')}</button>
      </div>
      <div class="vital"><b>${s.speedFt}</b><span>футов</span></div>
      <button type="button" class="vital is-roll" data-p="roll" data-formula="1к20${signed(initiative(s)).replace('−', '-')}" data-label="Инициатива" data-d20="1"><b>${signed(initiative(s))}</b><span>Инициатива</span></button>
    </section>
    <div class="death-slot">${kept.hp === 0 ? deathMarkup(kept.saves ?? NO_SAVES) : ''}</div>
    <section class="abilities">${ABILITIES.map((a) => {
      const m = abilityMod(s, a);
      const save = saveBonus(s, a);
      const art = skillArt(campaign.ui, a);
      return h`<div class="ability">
        <button type="button" class="ability-check" data-p="roll" data-formula="1к20${signed(m).replace('−', '-')}" data-label="Проверка: ${ABILITY[a].name}" data-d20="1">
          ${art ? h`<img class="ability-icon" src="${art}" alt="" />` : ''}<span class="ability-name">${ABILITY[a].name}</span><b>${signed(m)}</b><small>${s.abilities[a]}</small></button>
        <button type="button" class="ability-save ${s.savingThrows.includes(a) ? 'is-proficient' : ''}" data-p="roll" data-formula="1к20${signed(save).replace('−', '-')}" data-label="Спасбросок: ${ABILITY[a].name}" data-d20="1">спас ${signed(save)}</button>
      </div>`;
    })}</section>
    <p class="player-note">Бонус мастерства ${signed(proficiency(s))} · Пассивная внимательность ${passivePerception(s)}</p>
    </div><div class="sheet-main">
    <section class="panel"><h2>Атаки</h2>${(s.attacksPerAction ?? 1) > 1 ? h`<p class="muted attacks-note">Атак за одно действие «Атака»: ${s.attacksPerAction ?? 1}</p>` : ''}<div class="weapons">${hero.weapons.map(
      (w) => {
        const r = weaponRoll(s, w.id);
        const weapon = WEAPONS[w.id];
        if (!r || !weapon) return raw('');
        return h`<article class="weapon">${w.art ? h`<img src="${w.art.src}" alt="" />` : ''}<div><h3>${weapon.name}</h3><p>${weapon.ranged ? 'дальнобойное' : 'рукопашное'} · ${weapon.type}</p></div>
        <button type="button" class="roll-pill" data-p="roll" data-formula="1к20${signed(r.attack).replace('−', '-')}" data-label="${weapon.name}: атака" data-d20="1">Атака ${signed(r.attack)}</button>
        <button type="button" class="roll-pill is-damage" data-p="roll" data-formula="${r.damage.replace('−', '-')}" data-label="${weapon.name}: урон">Урон ${r.damage}</button></article>`;
      },
    )}</div></section>
    ${
      hero.spells.length && power
        ? h`<section class="panel"><h2>Заклинания <small>атака ${signed(power.attack)} · Сл ${power.dc}</small></h2>
      <div class="slots">${s.spellSlots.max.map((max, level) =>
        max > 0
          ? h`<div class="slot-row"><span>${level + 1} круг</span>${Array.from({ length: max }, (_v, i) => h`<button type="button" class="slot ${i < (kept.slots[level] ?? 0) ? 'is-spent' : ''}" data-p="slot" data-level="${level}" data-i="${i}" aria-label="Ячейка ${level + 1} круга"></button>`)}</div>`
          : raw(''),
      )}</div>
      <div class="spells">${hero.spells.map((sp) => {
        const spell = SPELLS[sp.id];
        if (!spell) return raw('');
        const heal =
          sp.id === 'healing-word'
            ? h`<button type="button" class="roll-pill" data-p="roll" data-formula="1к4${signed(abilityMod(s, power.ability)).replace('−', '-')}" data-label="${spell.name}">Лечение 1к4${signed(abilityMod(s, power.ability))}</button>`
            : '';
        return h`<article class="spell">${sp.art ? h`<img src="${sp.art.src}" alt="" />` : ''}<div><h3>${spell.name} <small>${spell.level} круг</small></h3><p>${spell.line}</p></div>${heal}</article>`;
      })}</div>
      <button type="button" class="rest" data-p="rest">Долгий отдых: вернуть хиты и ячейки</button></section>`
        : ''
    }
    <section class="panel"><h2>Навыки</h2><ul class="skills">${skills.map(([id, skill]) => {
      const bonus = skillBonus(s, id);
      const mark = s.skills.expertise.includes(id)
        ? 'is-expert'
        : s.skills.proficient.includes(id)
          ? 'is-proficient'
          : '';
      const art = skillArt(campaign.ui, id);
      const status = mark === 'is-expert' ? 'экспертиза' : mark ? 'владение' : '';
      return h`<li><button type="button" class="${mark}" data-p="roll" data-formula="1к20${signed(bonus).replace('−', '-')}" data-label="${skill.name}" data-d20="1" aria-label="${skill.name} ${signed(bonus)}${status ? `, ${status}` : ''}">
        ${art ? h`<img src="${art}" alt="" />` : h`<i></i>`}<span class="skill-name">${skill.name}<small>${ABILITY[skill.ability].short}${status ? h`<span class="skill-status"> · ${status}</span>` : ''}</small></span><b>${signed(bonus)}</b></button></li>`;
    })}</ul></section>
    ${
      hero.items.length
        ? h`<section class="panel"><h2>Снаряжение</h2><div class="items">${hero.items.map(
            (item) =>
              h`<article class="item">${item.img ? h`<img src="${item.img.thumb ?? item.img.src}" alt="" />` : ''}<div><h3>${item.name}</h3>${item.description !== item.name ? h`<p>${item.description}</p>` : ''}</div></article>`,
          )}</div></section>`
        : ''
    }
    <section class="panel story"><h2>Кто ты</h2>${paragraphs(hero.description)}</section>
  </div></div>
  </div>
  <nav class="player-dice" aria-label="Кубики">
    <div class="player-mode" role="group" aria-label="Преимущество или помеха">
      <button type="button" data-p="mode" data-mode="advantage" aria-pressed="false">Преим.</button>
      <button type="button" data-p="mode" data-mode="disadvantage" aria-pressed="false">Помеха</button>
    </div>
    <div class="player-free">${SIDES.map((d) => h`<button type="button" class="die-button" data-p="roll" data-formula="1к${d}" data-label="к${d}" ${d === 20 ? raw('data-d20="1"') : ''}>${dieFace(campaign.ui, d)}</button>`)}</div>
  </nav>`;
}

export function mountPlayer(
  host: HTMLElement,
  campaign: Campaign,
  written: Hero,
  from = 0,
): () => void {
  // The hero's level: the code's or the table's, or what the player set on this phone, never below
  // the campaign's own (offline Stage 1310).
  const lowest = Math.max(level(written.sheet), Math.min(MAX_LEVEL, from));
  const levelKey = `herolevel:${campaign.id}:${written.key}`;
  const at = Math.min(MAX_LEVEL, Math.max(lowest, store.get<number>(levelKey, lowest)));
  const hero: Hero = { ...written, sheet: atLevel(written.sheet, at) };
  const max = hero.sheet.hitPoints.max;
  const key = `hero:${campaign.id}:${hero.key}`;
  const found = store.get<Kept>(key, { hp: max, slots: [], max });
  let kept: Kept =
    found.max === undefined || found.max === max
      ? { ...found, max }
      : { ...found, hp: Math.max(0, Math.min(max, found.hp + max - found.max)), max };
  store.set(key, kept);
  let mode: 'advantage' | 'disadvantage' | null = null;
  host.innerHTML = h`<div class="player">${cardMarkup(campaign, hero, kept, lowest)}</div>`.text;
  const root = must<HTMLElement>(host, '.player');
  dress(root, campaign);
  const save = (next: Kept) => {
    kept = next;
    store.set(key, kept);
  };
  // The hero's hit points and death saves to the table's book (ADR 0078): a moment after the last
  // change (ten presses of «−1» are one message: the whole table shares one address and the relay
  // counts posts by it) and every 30 seconds while the card is open, so a book opened later hears
  // them too.
  let pending = 0;
  const tellSoon = () => {
    window.clearTimeout(pending);
    pending = window.setTimeout(tellStatus, 700);
  };
  const tellStatus = () => {
    const room = joinedRoom(campaign.id);
    if (!room || document.visibilityState === 'hidden') return;
    void sendStatus(room, {
      v: 1,
      campaign: campaign.id,
      hero: hero.key,
      hp: kept.hp,
      max,
      saves: kept.saves ?? NO_SAVES,
    });
  };
  const paintHp = () => {
    must<HTMLElement>(root, '.hp-now').textContent = String(kept.hp);
    root.classList.toggle('is-down', kept.hp === 0);
    must<HTMLElement>(root, '.death-slot').innerHTML =
      kept.hp === 0 ? deathMarkup(kept.saves ?? NO_SAVES).text : '';
    tellSoon();
  };
  const beat = window.setInterval(tellStatus, 30_000);
  const onVisible = () => {
    tellStatus();
  };
  document.addEventListener('visibilitychange', onVisible);
  // A roll for the TV goes to the table's room; the line under the header says what became of it.
  const heard = must<HTMLElement>(root, '.tv-heard');
  let sent = 0;
  const tellTable = (message: RemoteRoll) => {
    const room = joinedRoom(campaign.id);
    if (!room || !sendsToTv(campaign.id)) return;
    const mine = (sent += 1);
    void sendRoll(room, message).then((count) => {
      if (mine !== sent) return;
      heard.textContent =
        count === null
          ? 'Нет связи со столом: назовите результат вслух'
          : count === 0
            ? 'Книга мастера сейчас закрыта: назовите результат вслух'
            : '';
      heard.dataset['state'] = count ? 'heard' : 'missed';
    });
  };
  const paintMode = () => {
    for (const b of root.querySelectorAll<HTMLElement>('[data-mode]')) {
      b.setAttribute('aria-pressed', String(b.dataset['mode'] === mode));
    }
  };
  root.addEventListener('click', (event) => {
    const target = (event.target as Element).closest<HTMLElement>('[data-p]');
    if (!target) return;
    const what = target.dataset['p'];
    if (what === 'roll') {
      const parsed = parse(
        target.dataset['formula'] ?? '1к20',
        target.dataset['label'] ?? 'Бросок',
      );
      const spec: RollSpec = target.dataset['d20'] ? { ...parsed, mode } : parsed;
      const { title, kind } = caption(spec.label);
      const who = kind ? `${hero.name} · ${kind}` : hero.name;
      const result = roll(spec);
      void openThrow(root, { campaign: campaign.id, who, title, result });
      tellTable({ v: 1, campaign: campaign.id, who, title, result });
      mode = null;
      paintMode();
    } else if (what === 'mode') {
      const wanted = target.dataset['mode'] as 'advantage' | 'disadvantage';
      mode = mode === wanted ? null : wanted;
      paintMode();
    } else if (what === 'hp') {
      const hp = Math.max(
        0,
        Math.min(hero.sheet.hitPoints.max, kept.hp + Number(target.dataset['delta'] ?? 0)),
      );
      // Any hit point back ends the dying: the saves start again from nothing.
      save({ ...kept, hp, saves: hp > 0 ? NO_SAVES : (kept.saves ?? NO_SAVES) });
      paintHp();
    } else if (what === 'death') {
      const result = roll({
        label: 'Спасбросок от смерти',
        dice: [{ sides: 20, count: 1 }],
        modifier: 0,
      });
      const d20 = result.dice[0]?.value ?? 1;
      const after = deathSave(kept.saves ?? NO_SAVES, d20);
      save(
        after.state === 'up'
          ? { ...kept, hp: 1, saves: NO_SAVES }
          : { ...kept, saves: after.saves },
      );
      const who = `${hero.name} · спасбросок`;
      paintHp();
      void openThrow(root, { campaign: campaign.id, who, title: 'От смерти', result });
      tellTable({ v: 1, campaign: campaign.id, who, title: 'От смерти', result });
    } else if (what === 'death-hurt') {
      save({ ...kept, saves: hurtAtZero(kept.saves ?? NO_SAVES, false) });
      paintHp();
    } else if (what === 'slot') {
      const level = Number(target.dataset['level'] ?? 0);
      const i = Number(target.dataset['i'] ?? 0);
      const slots = [...kept.slots];
      slots[level] = (slots[level] ?? 0) > i ? i : i + 1;
      save({ ...kept, slots });
      for (const slot of root.querySelectorAll<HTMLElement>(
        `.slot[data-level="${String(level)}"]`,
      )) {
        slot.classList.toggle('is-spent', Number(slot.dataset['i']) < (slots[level] ?? 0));
      }
    } else if (what === 'rest') {
      save({ hp: max, slots: [], max, saves: NO_SAVES });
      for (const slot of root.querySelectorAll('.slot')) slot.classList.remove('is-spent');
      paintHp();
    } else if (what === 'level') {
      store.set(levelKey, at + Number(target.dataset['delta'] ?? 0));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else if (what === 'totv') {
      const on = !sendsToTv(campaign.id);
      setSendsToTv(campaign.id, on);
      target.setAttribute('aria-pressed', String(on));
      target.title = on ? 'Броски видны на телевизоре' : 'Броски только на этом телефоне';
      heard.textContent = on ? '' : 'Броски только на этом телефоне';
    } else if (what === 'sound') {
      setSound(!soundOn());
      target.setAttribute('aria-pressed', String(soundOn()));
      target.innerHTML = icon(soundOn() ? 'sound' : 'mute').text;
    }
  });
  root.classList.toggle('is-down', kept.hp === 0);
  tellStatus();
  return () => {
    window.clearInterval(beat);
    window.clearTimeout(pending);
    document.removeEventListener('visibilitychange', onVisible);
    closeThrow();
  };
}

/** What the throw's caption says: «Сила» large and «проверка» small, as Astra's sheet does. */
function caption(label: string): { title: string; kind: string } {
  if (/^к\d+$/.test(label)) return { title: 'Бросок кубиков', kind: '' };
  const [first, second] = label.split(': ');
  if (!second || !first) return { title: label, kind: '' };
  return first === 'Проверка' || first === 'Спасбросок'
    ? { title: second, kind: first.toLowerCase() }
    : { title: first, kind: second };
}

export function mountPicker(host: HTMLElement, campaign: Campaign): () => void {
  host.innerHTML = h`<div class="picker">
    <header class="player-top"><a class="dm-home" href="#start" aria-label="К выбору книги">${icon('left')}</a><span class="player-campaign">${campaign.title}</span><span></span></header>
    <h1>Кто вы в этой истории?</h1>
    <p class="muted">Обычно мастер показывает QR-код героя из своей книги. Здесь можно выбрать самому.</p>
    <div class="picker-grid">${campaign.heroes.map(
      (hero) => h`<a class="picker-hero" href="#player-${campaign.id}-${hero.key}">
        ${hero.img ? h`<img src="${hero.img.thumb ?? hero.img.src}" alt="" />` : ''}
        <span class="picker-name">${hero.name}</span>
        <span class="picker-class">${hero.sheet.classes.map((c) => CLASSES[c.classId] ?? c.classId).join(', ')}</span></a>`,
    )}</div>
  </div>`.text;
  dress(must<HTMLElement>(host, '.picker'), campaign);
  return () => undefined;
}
