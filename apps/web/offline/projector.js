(() => {
  const { el, esc, icon, panel, tell } = window.AtTable;
  const { people, fights, places, handouts } = window.Lighthouse;
  const frames = window.PublicFrames,
    rolls = window.TableRolls;
  const kinds = {
    place: 'Сцена',
    map: 'Карта мира',
    battle: 'Бой',
    portrait: 'Портрет',
    event: 'Событие',
  };
  const symbols = {
    place: 'pin',
    map: 'map',
    battle: 'swords',
    portrait: 'people',
    event: 'quill',
  };
  const enemies = {
    'dock-keeper-a': 'Смотритель причала',
    'dock-keeper-b': 'Помощник смотрителя',
    repairer: 'Латунный ремонтник',
    'repeat-guardian': 'Страж повторения',
  };
  let current = { kind: 'idle' },
    pending = [];
  try {
    const saved = JSON.parse(sessionStorage.getItem('ltw:offline:projected'));
    if (frames.valid(saved)) current = saved;
  } catch {
    // With storage disabled this window still owns the selected frame.
  }
  const windows = window.TableWindows.host(['tv', 'player'], {
    ready(role) {
      if (role !== 'tv') return;
      windows.send('tv', { type: 'frame', frame: current });
      for (const item of pending)
        if (Date.now() - item.time < 15000) windows.send('tv', { type: 'roll', roll: item.roll });
      pending = [];
    },
    message(role, p) {
      if (role === 'player' && p?.type === 'roll' && rolls.valid(p.roll) && p.roll.actor !== 'dm') {
        if (windows.active('tv')) sendRoll(p.roll);
        else windows.send('player', { type: 'display-closed' });
      }
    },
    changed() {
      const active = windows.active('tv');
      el('tv-status').textContent = active
        ? 'На ТВ · ' + (current.title ?? 'Ожидание')
        : 'ТВ закрыт';
      windows.send('player', { type: 'display-status', active });
    },
  });
  function show(frame) {
    if (!frames.valid(frame) || !windows.open('tv')) return false;
    current = frame;
    try {
      sessionStorage.setItem('ltw:offline:projected', JSON.stringify(current));
    } catch {
      // A frame selected in memory can still be shown.
    }
    windows.send('tv', { type: 'frame', frame });
    el('tv-status').textContent = 'На ТВ · ' + (frame.title ?? 'Ожидание');
    return true;
  }
  function sendRoll(roll) {
    if (!windows.send('tv', { type: 'roll', roll })) {
      pending = pending.filter((p) => Date.now() - p.time < 15000);
      pending.push({ roll, time: Date.now() });
    }
  }
  function publish(roll) {
    if (!windows.open('tv')) return false;
    sendRoll(roll);
    return true;
  }
  const place = (chapter) => ({
    kind: 'place',
    art: chapter.place,
    title: places[chapter.place].name,
  });
  function battle(key) {
    const entry = fights[key];
    if (current.kind === 'battle' && current.art === entry.map) return current;
    const pieces = entry.actors.map(({ id, x, y }) => ({
      x,
      y,
      name: people[id]?.name ?? enemies[id],
      portrait: people[id]?.portrait ?? 'automaton',
    }));
    return { kind: 'battle', title: entry.title, art: entry.map, round: 1, turn: 0, pieces };
  }
  function controls(chapter, page, cue, initial = 'place', selected) {
    let kind = initial;
    const plates = window.Lighthouse.plates.filter((p) => p.chapter === chapter.number);
    const picks = {
      battle: chapter.encounters[0] ?? Object.keys(fights)[0],
      portrait: chapter.people[0],
      event: plates.length ? 'plate/' + plates[0].art : '',
    };
    if (selected && Object.hasOwn(picks, kind)) picks[kind] = selected;
    function selection() {
      if (kind === 'map') return { kind, title: 'Архипелаг Между Ветрами' };
      if (kind === 'portrait') {
        const p = people[picks.portrait];
        return { kind, art: p.portrait, title: p.name };
      }
      if (kind === 'battle') return battle(picks.battle);
      if (kind === 'event') {
        const plate = plates.find((p) => 'plate/' + p.art === picks.event);
        if (plate) return { kind: 'illustration', title: plate.title, art: plate.art };
        const card = handouts[picks.event];
        return {
          kind,
          art: chapter.place === 'forge' ? 'moment' : chapter.place,
          title: card?.title ?? page.title,
          text: card?.text ?? cue.line,
        };
      }
      return place(chapter);
    }
    const dialog = panel(
      'Телевизор',
      `<p class="panel-intro">Перетащите окно показа на телевизор в режиме второго дисплея и нажмите «Во весь экран».</p>
      <div class="cast-kinds">${Object.entries(kinds)
        .map(
          ([key, label]) =>
            `<button class="cast-kind" data-kind="${key}">${icon(symbols[key])}${label}</button>`,
        )
        .join('')}</div>
      <div id="cast-select"></div><div class="cast-preview" aria-label="Предпросмотр" id="cast-preview"></div>
      <div class="cast-actions"><button class="solid" data-project>${icon('monitor')}Показать на ТВ</button><button class="subtle" data-turn hidden>Следующий ход</button><button class="subtle" data-idle>Скрыть показ</button></div>`,
    );
    function draw() {
      const f = selection();
      const options =
        kind === 'portrait'
          ? chapter.people.map((id) => [id, people[id].name])
          : kind === 'battle'
            ? Object.entries(fights).map(([id, p]) => [id, p.title])
            : kind === 'event'
              ? [
                  ['', page.title],
                  ...plates.map((p) => ['plate/' + p.art, p.title]),
                  ...chapter.handouts.map((id) => [
                    id.replace('handout-', ''),
                    handouts[id.replace('handout-', '')].title,
                  ]),
                ]
              : [];
      el('cast-select').innerHTML = options.length
        ? `<label class="cast-label">${kinds[kind]}<select>${options.map(([id, label]) => `<option value="${esc(id)}" ${picks[kind] === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>`
        : '';
      const select = el('cast-select').querySelector('select');
      if (select)
        select.onchange = () => {
          picks[kind] = select.value;
          draw();
          el('cast-select').querySelector('select').focus();
        };
      dialog
        .querySelectorAll('[data-kind]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
      el('cast-preview').innerHTML = frames.markup(f);
      dialog.querySelector('[data-turn]').hidden = !(
        windows.active('tv') &&
        kind === 'battle' &&
        current.kind === 'battle' &&
        current.art === f.art
      );
      dialog.querySelector('[data-idle]').disabled =
        !windows.active('tv') || current.kind === 'idle';
    }
    dialog.querySelectorAll('[data-kind]').forEach(
      (b) =>
        (b.onclick = () => {
          kind = b.dataset.kind;
          draw();
        }),
    );
    dialog.querySelector('[data-project]').onclick = () => {
      const f = selection();
      if (show(f)) {
        tell('На телевизоре · ' + f.title);
        draw();
      }
    };
    dialog.querySelector('[data-idle]').onclick = () => {
      show({ kind: 'idle' });
      draw();
    };
    dialog.querySelector('[data-turn]').onclick = () => {
      const f = selection(),
        turn = (f.turn + 1) % f.pieces.length;
      show({ ...f, turn, round: f.round + (turn === 0 ? 1 : 0) });
      draw();
    };
    draw();
  }
  el('player-open').onclick = () => {
    if (windows.open('player')) windows.focus('player');
  };
  window.TableProjector = { controls, place, show, publish };
})();
