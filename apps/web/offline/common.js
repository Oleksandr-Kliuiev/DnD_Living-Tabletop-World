(() => {
  const icon = window.shelfIcon;
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const el = (id) => document.getElementById(id);
  const store = 'ltw:offline:lighthouse:1:';
  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(store + key));
    } catch {
      return null;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(store + key, JSON.stringify(value));
      return true;
    } catch {
      tell('Браузер разрешает хранить изменения только до закрытия окна.');
      return false;
    }
  }
  let timer;
  function tell(message) {
    const notice = el('panel')?.open ? el('panel').querySelector('.panel-feedback') : el('notice');
    clearTimeout(timer);
    notice.textContent = message;
    timer = setTimeout(() => {
      notice.textContent = '';
    }, 5500);
  }
  function panel(title, body) {
    const dialog = el('panel');
    dialog.innerHTML = `<header class="panel-head"><h2 id="panel-title">${esc(title)}</h2><button class="icon-button" aria-label="Закрыть" data-dismiss>${icon('close')}</button></header><div class="panel-body">${body}<p class="panel-feedback" role="status"></p></div>`;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-dismiss]').onclick = () => dialog.close();
    return dialog;
  }
  el('panel')?.addEventListener('click', (e) => {
    if (e.target === el('panel')) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        e.target.close();
    }
  });
  document.querySelectorAll('[data-glyph]').forEach((node) => {
    node.innerHTML = icon(node.dataset.glyph);
  });
  const signed = (n) => (n < 0 ? '−' + Math.abs(n) : '+' + n);
  el('panel')?.addEventListener('close', () => {
    if (!el('panel').open) el('panel').replaceChildren();
  });
  window.AtTable = { el, esc, icon, panel, tell, read, write, signed };
})();
