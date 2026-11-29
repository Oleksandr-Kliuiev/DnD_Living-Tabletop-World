(() => {
  const { el, esc, icon, panel, signed, tell } = window.AtTable;
  const dice = window.LighthouseDiceAssets;
  const actors = {
    dm: 'Мастер',
    asya: 'Ася Вереск',
    tess: 'Тэс Быстрый Стежок',
    finn: 'Финн Меднолист',
  };
  const abilities = {
    str: 'Сила',
    dex: 'Ловкость',
    con: 'Телосложение',
    int: 'Интеллект',
    wis: 'Мудрость',
    cha: 'Харизма',
  };
  let generation = 0,
    stages = [],
    timer,
    restore,
    inert = [];
  function valid(r) {
    return (
      r &&
      Object.hasOwn(actors, r.actor) &&
      (r.check === '' || Object.hasOwn(abilities, r.check)) &&
      [6, 20].includes(r.sides) &&
      Array.isArray(r.faces) &&
      (r.faces.length === 1 || (r.faces.length === 2 && r.sides === 6)) &&
      r.faces.every((v) => Number.isInteger(v) && v >= 1 && v <= r.sides) &&
      Number.isInteger(r.modifier) &&
      Math.abs(r.modifier) <= 20 &&
      Number.isInteger(r.seed) &&
      r.seed >= 0 &&
      r.seed <= 0xffffffff
    );
  }
  function create(actor, sides = 20, count = 1, modifier = 0, check = '') {
    return {
      actor,
      sides,
      modifier,
      check,
      faces: Array.from({ length: count }, () => dice.rollValue(sides)),
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    };
  }
  function clear() {
    generation++;
    clearTimeout(timer);
    stages.forEach((s) => s.dispose());
    stages = [];
    const host = el('throw');
    host.hidden = true;
    host.replaceChildren();
    inert.forEach((e) => {
      e.inert = false;
    });
    inert = [];
    restore?.focus();
    restore = null;
  }
  async function play(r, { tv = false, done } = {}) {
    if (!valid(r)) return;
    clear();
    const run = generation,
      host = el('throw'),
      total = r.faces.reduce((a, b) => a + b, r.modifier);
    const formula =
      (r.faces.length === 1 ? '' : r.faces.length) +
      'd' +
      r.sides +
      (r.modifier ? ' ' + signed(r.modifier) : '');
    host.hidden = false;
    host.innerHTML = `<div class="throw-caption"><span class="fine pale">${esc(actors[r.actor])}</span><h2>${esc(abilities[r.check] ?? 'Бросок кубиков')}</h2></div>
      <div class="throw-field" data-count="${r.faces.length}">${r.faces.map(() => dice.surface(r.sides)).join('')}</div>
      <div class="throw-receipt" role="status"><span class="fine pale">${formula}</span><strong data-roll-result>…</strong><span class="arithmetic"></span></div>
      ${tv ? '' : `<button class="plate-button end-throw" aria-label="Закрыть результат">${icon('close')}Закрыть</button>`}`;
    if (!tv) {
      restore = document.activeElement;
      inert = [...host.parentElement.children].filter(
        (e) => e !== host && e.id !== 'notice' && !e.inert,
      );
      inert.forEach((e) => {
        e.inert = true;
      });
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-modal', 'true');
      host.querySelector('button').onclick = clear;
      host.querySelector('button').focus();
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    async function toss(surface, index) {
      try {
        const engine = await dice.load();
        if (run !== generation) return;
        const stage = await engine.createStage(surface, r.sides, r.sides);
        if (run !== generation || !stage) {
          stage?.dispose();
          return;
        }
        stages.push(stage);
        await new Promise((settle) =>
          stage.roll(r.faces[index], null, reduced, settle, dice.randomSource(r.seed + index)),
        );
      } catch {
        if (run !== generation) return;
        surface.dataset.state = 'static';
        surface.querySelector('.stage-sample').textContent = r.faces[index];
      }
    }
    await Promise.all([...host.querySelectorAll('.dice-stage')].map(toss));
    if (run !== generation) return;
    const result = host.querySelector('[data-roll-result]');
    result.textContent = total;
    result.dataset.total = total;
    host.querySelector('.arithmetic').textContent =
      r.faces.length > 1 || r.modifier
        ? r.faces.join(' + ') + (r.modifier ? ' ' + signed(r.modifier) : '') + ' = ' + total
        : 'Выпало на кубике';
    if (tv)
      timer = setTimeout(() => {
        clear();
        done?.();
      }, 3100);
  }
  function composer({
    actor,
    publicAvailable = true,
    why = '',
    publish,
    check = '',
    modifier = 0,
  }) {
    const dialog = panel(
      'Кубики',
      `<form id="roll-form"><fieldset><legend>Набор кубиков</legend><div class="die-choices">${[
        ['d20', '20', 1],
        ['d6', '6', 1],
        ['2d6', '6', 2],
      ]
        .map(
          ([name, s, n]) =>
            `<label><input type="radio" name="die" value="${name}" data-sides="${s}" data-count="${n}" ${s === '20' ? 'checked' : ''}><span><img src="art/item-d${s}.webp" alt=""><b>${name}</b></span></label>`,
        )
        .join('')}</div></fieldset>
      <label class="mod-label">Модификатор<input type="number" name="modifier" value="${modifier}" step="1" min="-20" max="20" required></label>
      <fieldset><legend>Кто видит бросок</legend><div class="audience"><label><input type="radio" name="audience" value="self" checked> Только я</label><label><input type="radio" name="audience" value="table" ${publicAvailable ? '' : 'disabled'}> Всем на ТВ</label></div>${why ? `<p class="form-note">${esc(why)}</p>` : ''}</fieldset>
      <button class="solid" type="submit">${icon('dice')}Бросить</button></form>`,
    );
    const form = dialog.querySelector('form');
    form.onsubmit = (e) => {
      e.preventDefault();
      const die = form.querySelector('[name="die"]:checked');
      const receipt = create(
        actor,
        Number(die.dataset.sides),
        Number(die.dataset.count),
        Number(form.elements.modifier.value),
        check,
      );
      if (!valid(receipt)) return;
      if (form.elements.audience.value === 'table' && !publish(receipt)) {
        tell('Для общего броска откройте окно телевизора и повторите.');
        return;
      }
      dialog.close();
      void play(receipt);
    };
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !el('throw').hidden && el('throw').querySelector('.end-throw')) {
      e.preventDefault();
      clear();
    }
  });
  window.TableRolls = { abilities, valid, create, composer, play, clear };
})();
