(() => {
  const { el, esc, icon, panel, read, write, tell } = window.AtTable;
  const { chapters } = window.DMBook;
  const { cue } = window.Lighthouse;
  const projector = window.TableProjector;
  const numerals = 'I II III IV V VI VII VIII IX X XI XII'.split(' ');
  const positions = chapters.flatMap((c, chapter) =>
    c.pages.map((_, scene) => ({ chapter, scene })),
  );
  const valid = (n) => Number.isInteger(n) && n >= 0 && n < positions.length;
  let mark = read('bookmark');
  if (!valid(mark)) mark = null;
  const last = read('last');
  let at = mark ?? (valid(last) ? last : 0),
    section = 'story';
  const chapterNumeral = (n) => numerals[n - 1] ?? String(n);
  function parts() {
    const pos = positions[at],
      chapter = chapters[pos.chapter];
    return { pos, chapter, page: chapter.pages[pos.scene], moment: cue(pos) };
  }
  function pageText() {
    const { pos, chapter, page, moment } = parts();
    const body = el('page-body');
    body.innerHTML = window.TableReading[section](chapter, page, moment, pos.scene);
    body.scrollTop = 0;
    el('leaf-tabs')
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.section === section)));
  }
  function drawMark() {
    const marked = mark === at,
      label = marked ? 'Убрать закладку' : 'Поставить закладку';
    el('bookmark').setAttribute('aria-label', label);
    el('bookmark').setAttribute('aria-pressed', String(marked));
    el('bookmark').title = label;
    el('return-mark').hidden = mark === null || marked;
    el('place-status').textContent = marked ? 'Здесь лежит закладка' : '';
  }
  function render() {
    const { pos, chapter, page } = parts();
    const num = chapterNumeral(chapter.number),
      location = window.Lighthouse.places[chapter.place].name;
    el('trail').textContent = 'Глава ' + num + ' · ' + chapter.title;
    el('scene-title').textContent = page.title;
    el('chapter-number').textContent = 'Глава ' + num;
    el('scene-number').textContent = `Сцена ${pos.scene + 1} из ${chapter.pages.length}`;
    el('place-art').src = 'art/place-' + chapter.place + '.webp';
    el('place-name').textContent = location;
    el('plate-folio').textContent = 'Лист ' + num;
    el('folio').textContent = `Разворот ${at + 1} из ${positions.length}`;
    el('prev').disabled = at === 0;
    el('next').disabled = at === positions.length - 1;
    drawMark();
    pageText();
  }
  function go(n) {
    if (!valid(n)) return;
    at = n;
    section = 'story';
    write('last', n);
    render();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el('scene-title').animate(
        [
          { opacity: 0.4, transform: 'translateX(5px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 200 },
      );
    if (matchMedia('(max-width: 720px)').matches) el('spread').scrollIntoView({ block: 'start' });
  }
  function contents() {
    let index = 0;
    const body = `<div class="toc">${chapters
      .map(
        (c) =>
          `<section><span class="fine">Глава ${chapterNumeral(c.number)}</span><h3>${esc(c.title)}</h3><ol>${c.pages
            .map((p) => {
              const n = index++;
              return `<li><button data-scene-link="${n}" ${at === n ? 'aria-current="page"' : ''}><span>${esc(p.title)}</span><small>${mark === n ? icon('bookmark') : ''}${n + 1}</small></button></li>`;
            })
            .join('')}</ol></section>`,
      )
      .join('')}</div>`;
    const d = panel('Оглавление', body);
    d.querySelectorAll('[data-scene-link]').forEach(
      (b) =>
        (b.onclick = () => {
          d.close();
          go(Number(b.dataset.sceneLink));
        }),
    );
    d.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest' });
  }
  const dice = () => window.TableRolls.composer({ actor: 'dm', publish: projector.publish });
  function cast(kind, id) {
    const { chapter, page, moment } = parts();
    projector.controls(chapter, page, moment, kind, id);
  }
  el('contents').onclick = contents;
  el('next').onclick = () => go(at + 1);
  el('prev').onclick = () => go(at - 1);
  el('cast-place').onclick = () => {
    if (projector.show(projector.place(parts().chapter))) tell('Сцена показана на телевизоре.');
  };
  el('tv-controls').onclick = el('show-status').onclick = () => cast('place');
  el('dice-open').onclick = dice;
  el('bookmark').onclick = () => {
    mark = mark === at ? null : at;
    const saved = write('bookmark', mark);
    drawMark();
    if (saved) tell(mark === null ? 'Закладка убрана.' : 'Закладка сохранена.');
  };
  el('return-mark').onclick = () => go(mark);
  el('leaf-tabs').onclick = (e) => {
    const b = e.target.closest('[data-section]');
    if (b) {
      section = b.dataset.section;
      pageText();
    }
  };
  el('page-body').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-dice')) dice();
    if (b.dataset.cast) cast(b.dataset.cast, b.dataset.id);
  };
  document.addEventListener('keydown', (e) => {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      el('panel').open ||
      !el('throw').hidden ||
      e.target.closest('input,select,textarea')
    )
      return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      go(at + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  render();
})();
