// The TV receives one already-revealed frame and never loads the campaign book.
(() => {
  const { esc, icon } = window.AtTable;
  const places = [
    'harbor',
    'ship',
    'orchard',
    'library',
    'market',
    'forge',
    'observatory',
    'bells',
    'winter',
    'lighthouse',
  ];
  const portraits = [
    'runa',
    'spool',
    'pom',
    'saffra',
    'vey',
    'ilyr',
    'omb',
    'kanto',
    'severin',
    'automaton',
    'asya',
    'finn',
    'tess',
    'mika',
  ];
  const short = (value, max = 100) =>
    typeof value === 'string' && value.length > 0 && value.length <= max;
  const inRange = (n, max) => Number.isInteger(n) && n >= 0 && n < max;
  function valid(f) {
    if (!f) return false;
    if (f.kind === 'idle') return true;
    if (!short(f.title)) return false;
    if (f.kind === 'map') return true;
    if (f.kind === 'place') return places.includes(f.art);
    if (f.kind === 'portrait') return portraits.includes(f.art);
    if (f.kind === 'illustration')
      return ['notebook', 'seed', 'mirror', 'bridge', 'tuning', 'dawn'].includes(f.art);
    if (f.kind === 'event')
      return (places.includes(f.art) || f.art === 'moment') && short(f.text, 4000);
    return (
      f.kind === 'battle' &&
      ['harbor', 'forge', 'lighthouse'].includes(f.art) &&
      Array.isArray(f.pieces) &&
      f.pieces.length > 0 &&
      f.pieces.length <= 10 &&
      f.pieces.every(
        (p) =>
          p &&
          short(p.name) &&
          portraits.includes(p.portrait) &&
          inRange(p.x, 10) &&
          inRange(p.y, 8),
      ) &&
      inRange(f.turn, f.pieces.length) &&
      Number.isSafeInteger(f.round) &&
      f.round > 0
    );
  }
  const asset = (f) =>
    'art/' +
    {
      map: 'archipelago',
      battle: 'map-' + f.art,
      portrait: 'portrait-' + f.art,
      place: 'place-' + f.art,
      illustration: 'event-' + f.art,
      event: f.art === 'moment' ? 'moment' : 'place-' + f.art,
    }[f.kind] +
    '.webp';
  function markup(f) {
    if (!valid(f) || f.kind === 'idle')
      return `<div class="frame-idle"><span class="idle-seal">${icon('compass')}</span><h1>Экран стола</h1><p>Мастер выбирает, что показать.</p></div>`;
    if (f.kind === 'battle') {
      const tokens = f.pieces
        .map(
          (p, i) =>
            `<span class="battle-token ${i === f.turn ? 'active' : ''}" style="left:${(p.x + 0.5) * 10}%;top:${(p.y + 0.5) * 12.5}%" title="${esc(p.name)}"><img src="art/portrait-${p.portrait}.webp" alt="${esc(p.name)}"></span>`,
        )
        .join('');
      return `<div class="battle-view"><div class="battle-caption"><span class="fine pale">Раунд ${f.round}</span><h1>${esc(f.title)}</h1><span>Ходит ${esc(f.pieces[f.turn].name)}</span></div><div class="battle-space"><div class="battle-field"><img class="battle-art" src="${asset(f)}" alt=""><i class="battle-grid"></i>${tokens}</div></div></div>`;
    }
    const type = {
      place: 'Место действия',
      portrait: 'Персонаж',
      map: 'Карта мира',
      event: 'За игровым столом',
      illustration: 'Событие',
    }[f.kind];
    return `<div class="public-frame frame-${f.kind}"><img class="frame-art" src="${asset(f)}" alt="${esc(f.title)}"><div class="frame-caption"><span class="fine pale">${type}</span><h1>${esc(f.title)}</h1>${f.kind === 'event' ? `<p>${esc(f.text)}</p>` : ''}</div></div>`;
  }
  window.PublicFrames = { valid, markup, asset };
})();
