(() => {
  const { el, tell } = window.AtTable;
  const frames = window.PublicFrames,
    rolls = window.TableRolls,
    queue = [];
  let busy = false;
  el('frame').innerHTML = frames.markup({ kind: 'idle' });
  function next() {
    if (!queue.length) {
      busy = false;
      return;
    }
    busy = true;
    void rolls.play(queue.shift(), { tv: true, done: next });
  }
  window.TableWindows.join('tv', (packet) => {
    if (packet?.type === 'frame' && frames.valid(packet.frame)) {
      el('frame').innerHTML = frames.markup(packet.frame);
      if (packet.frame.kind === 'idle') {
        queue.length = 0;
        rolls.clear();
        busy = false;
      }
    }
    if (packet?.type === 'roll' && rolls.valid(packet.roll)) {
      queue.push(packet.roll);
      if (!busy) next();
    }
  });
  const full = el('fullscreen');
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else if (document.documentElement.webkitRequestFullscreen)
        document.documentElement.webkitRequestFullscreen();
      else tell('Разверните окно через меню браузера «Вид → Во весь экран».');
    } catch {
      tell('Разверните окно через меню браузера «Вид → Во весь экран».');
    }
  };
  function describe() {
    const label =
      document.fullscreenElement || document.webkitFullscreenElement
        ? 'Выйти из полного экрана'
        : 'Во весь экран';
    full.setAttribute('aria-label', label);
    full.lastElementChild.textContent = label;
  }
  document.addEventListener('fullscreenchange', describe);
  document.addEventListener('webkitfullscreenchange', describe);
  let timeout;
  function reveal() {
    document.body.classList.remove('quiet');
    clearTimeout(timeout);
    timeout = setTimeout(() => document.body.classList.add('quiet'), 3000);
  }
  document.addEventListener('pointermove', reveal);
  document.addEventListener('pointerdown', reveal);
  reveal();
})();
