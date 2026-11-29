(() => {
  const { esc, icon } = window.AtTable;
  const book = window.DMBook;
  const para = (s) => `<p>${esc(s)}</p>`;
  const list = (items) => `<ul>${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
  const block = (title, body) =>
    `<section class="read-block"><h3>${esc(title)}</h3>${body}</section>`;
  const fold = (title, body) =>
    `<details class="paper-fold"><summary>${esc(title)}</summary><div>${body}</div></details>`;
  const cast = (kind, id, label) =>
    `<button class="paper-action" data-cast="${kind}" data-id="${esc(id)}">${icon('monitor')}${esc(label)}</button>`;
  function paragraphs(text) {
    // The printed source sometimes stores a whole scene in one paragraph.
    // Break only at the end of a sentence, keeping Russian quotations intact.
    const sentences = text.match(/[^.!?…]+(?:[.!?…]+[»”)]?|$)/gu) ?? [text];
    const groups = [];
    let group = '',
      quoted = 0;
    for (const sentence of sentences) {
      group += sentence;
      quoted += (sentence.match(/«/g) ?? []).length - (sentence.match(/»/g) ?? []).length;
      if (group.length >= 260 && quoted <= 0) {
        groups.push(group.trim());
        group = '';
      }
    }
    if (group.trim()) groups.push(group.trim());
    return groups.map(para).join('');
  }
  function story(c, page, cue, scene) {
    return `<div class="voice-heading">${icon('quill')}<span class="fine">Прочитайте вслух</span></div>
      <div class="read-aloud">${paragraphs(scene === 0 ? c.readAloud : cue.line)}</div>
      ${scene === 0 ? block('Вступление к сцене', para(cue.line)) : ''}
      <div class="margin-note"><span class="fine">Ход мастера</span>${para(cue.prompt)}</div>`;
  }
  function guide(c, page, cue) {
    return (
      `<div class="voice-heading">${icon('lock')}<span class="fine">Только мастеру</span></div>` +
      block('Как вести сцену', paragraphs(page.text)) +
      block('Что могут сделать герои', list(page.choices)) +
      block(
        'Проверка',
        para(page.check.line) +
          (page.check.options.length
            ? `<button class="paper-action" data-dice>${icon('dice')}Открыть кубики</button>`
            : ''),
      ) +
      block('Как продолжить', para(page.failForward)) +
      fold('Замысел главы', para(c.goal) + para(c.dmNote)) +
      (cue.fight
        ? fold(
            'Возможная схватка',
            para(window.Lighthouse.fights[cue.fight].trigger) +
              cast('battle', cue.fight, 'Подготовить поле боя'),
          )
        : '')
    );
  }
  function person(id) {
    const p = book.people.find((p) => p.key === id);
    if (!p) return '';
    return `<details class="person"><summary><img src="art/portrait-${esc(id)}.webp" alt=""><span>${esc(p.name)}</span>${icon('down')}</summary><div>
      ${para(p.look)}${block('Голос и реплики', para(p.voice))}${block('Чего хочет', para(p.want))}${block('Что знает', list(p.knows) + para(p.boundary))}${block('Когда раскрыть тайну', para(p.secret) + para(p.reveal))}${para(p.offer)}${para(p.change)}
      ${cast('portrait', id, 'Подготовить портрет')}</div></details>`;
  }
  function materials(c) {
    const clues = book.clues.filter((q) => c.clues.includes(q.key));
    const cards = book.handouts.filter((p) => c.handouts.includes(p.key));
    const puzzle = c.puzzle;
    return (
      block('Действующие лица', c.people.map(person).join('')) +
      (cards.length
        ? block(
            'Раздатки',
            cards
              .map((h) =>
                fold(
                  h.title,
                  para(h.text) +
                    para(h.task) +
                    cast('event', h.key.replace('handout-', ''), 'Подготовить показ'),
                ),
              )
              .join(''),
          )
        : '') +
      (clues.length
        ? block(
            'Улики',
            clues.map((q) => fold(q.name, para(q.appearance) + para(q.statement))).join(''),
          )
        : '') +
      (puzzle
        ? fold(
            'Загадка и подсказки',
            para(puzzle.prompt) + list(puzzle.hints) + block('Решение', para(puzzle.solution)),
          )
        : '') +
      fold(
        'Пути через главу',
        list(c.spotlight) +
          c.consequences.map((p) => block(p.if, para(p.then))).join('') +
          (c.detour ? block(c.detour.choice, para(c.detour.result)) : '') +
          c.guide.map((p) => block(p.title, para(p.text))).join(''),
      ) +
      fold('Финал главы', paragraphs(c.ending) + block('Награды', list(c.reward)) + para(c.rest)) +
      (c.number === book.chapters.length ? campaignEndings() : '') +
      cast('map', '', 'Посмотреть карту мира')
    );
  }
  function campaignEndings() {
    const paths = book.routes;
    return fold(
      'Варианты финала кампании',
      para(paths.decision) +
        ['refusal', 'discovery', 'defeat']
          .map((key) => {
            const p = paths[key];
            return block(
              p.choice ?? p.cost,
              para(p.ending) + (p.followup ? para(p.followup.choice) : ''),
            );
          })
          .join(''),
    );
  }
  window.TableReading = { story, guide, materials };
})();
