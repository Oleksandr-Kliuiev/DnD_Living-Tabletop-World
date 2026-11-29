(() => {
  const { el, esc, icon, panel, read, write, tell, signed } = window.AtTable;
  const heroes = window.LighthouseHeroes,
    rolls = window.TableRolls;
  const stored = read('hero');
  let id = Object.hasOwn(heroes, stored) ? stored : 'asya',
    displayActive = false;
  let pending = [];
  const linked = () => window.TableWindows.linked && window.opener && !window.opener.closed;
  const master = window.TableWindows.join('player', (p) => {
    if (p?.type === 'display-status') displayActive = p.active === true;
    if (p?.type === 'display-closed') {
      displayActive = false;
      tell('Телевизор уже закрыт. Бросок остался на листе.');
    }
  });
  const tv = window.TableWindows.host(['tv'], {
    ready() {
      tv.send('tv', { type: 'frame', frame: { kind: 'idle' } });
      for (const r of pending) tv.send('tv', { type: 'roll', roll: r });
      pending = [];
    },
  });
  function publish(roll) {
    if (linked()) return displayActive && master.send({ type: 'roll', roll });
    if (!tv.open('tv')) return false;
    if (!tv.send('tv', { type: 'roll', roll })) pending.push(roll);
    return true;
  }
  function dice() {
    rolls.composer({
      actor: id,
      publish,
      publicAvailable: !linked() || displayActive,
      why:
        linked() && !displayActive ? 'Для общего броска мастер открывает телевизор из книги.' : '',
    });
  }
  function choose() {
    const d = panel(
      'Выберите героя',
      `<div class="hero-options">${Object.entries(heroes)
        .map(
          ([key, h]) =>
            `<button data-hero="${key}" ${key === id ? 'aria-current="true"' : ''}><img src="art/portrait-${key}.webp" alt=""><span><strong>${esc(h.name)}</strong><small>${esc(h.role)} · ${esc(h.subtitle)}</small></span>${icon(key === id ? 'check' : 'chevron')}</button>`,
        )
        .join('')}</div>`,
    );
    d.querySelectorAll('[data-hero]').forEach(
      (b) =>
        (b.onclick = () => {
          id = b.dataset.hero;
          write('hero', id);
          d.close();
          render();
        }),
    );
  }
  function render() {
    const h = heroes[id],
      saved = read('hp-' + id);
    let hp = Number.isInteger(saved) && saved >= 0 && saved <= h.hp ? saved : h.hp;
    const card = el('hero-card');
    card.innerHTML = `<div class="hero-art"><img src="art/portrait-${id}.webp" alt="Портрет ${esc(h.name)}"><div class="hero-art-foot"><span class="small-star">✦</span><span>Экипаж «Чайника»</span></div></div>
      <div class="hero-paper"><div class="running"><span>Путевой лист</span><span class="running-line"></span><span>Уровень 3</span></div>
      <h1>${esc(h.name)}</h1><p class="hero-byline">${esc(h.role)} · ${esc(h.subtitle.split(' · ')[0])}</p><p class="hero-role">${esc(h.description)}</p>
      <div class="vitals"><div class="hp-stat"><span class="fine">Здоровье</span><div><button aria-label="Уменьшить здоровье" data-hp="-1">−</button><strong id="hero-hp"></strong><button aria-label="Восстановить здоровье" data-hp="1">+</button></div></div><div><span class="fine">Защита</span><strong>${h.ac}</strong></div><div><span class="fine">Скорость</span><strong>${h.speed} <small>фт</small></strong></div></div>
      <div class="ability-heading"><h2>Характеристики</h2><span>${icon('dice')}Проверка d20</span></div>
      <div class="abilities">${h.abilities.map((a) => `<button data-ability="${a.key}" aria-label="${rolls.abilities[a.key]}, бросить d20 ${signed(a.modifier)}"><span>${rolls.abilities[a.key]}</span><b>${a.score}</b><small>${signed(a.modifier)}</small></button>`).join('')}</div>
      <div class="player-lore"><details open><summary>О герое</summary><p>${esc(h.motive)}</p><p><b>При себе.</b> ${esc(h.keepsake)}.</p></details><details><summary>Что я могу сделать</summary><ul>${h.cues.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></details></div></div>`;
    function health() {
      el('hero-hp').textContent = hp + ' / ' + h.hp;
      card.querySelector('[data-hp="-1"]').disabled = hp === 0;
      card.querySelector('[data-hp="1"]').disabled = hp === h.hp;
    }
    health();
    card.querySelectorAll('[data-hp]').forEach(
      (b) =>
        (b.onclick = () => {
          hp = Math.max(0, Math.min(h.hp, hp + Number(b.dataset.hp)));
          write('hp-' + id, hp);
          health();
        }),
    );
    card.querySelectorAll('[data-ability]').forEach(
      (b) =>
        (b.onclick = () => {
          const a = h.abilities.find((v) => v.key === b.dataset.ability);
          void rolls.play(rolls.create(id, 20, 1, a.modifier, a.key));
        }),
    );
  }
  el('choose-hero').onclick = choose;
  el('dice-open').onclick = dice;
  render();
})();
