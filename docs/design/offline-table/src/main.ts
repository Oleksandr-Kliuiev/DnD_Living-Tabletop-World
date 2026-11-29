import './styles/fonts.css';
import './styles/base.css';
import './styles/start.css';
import './styles/book.css';
import './styles/pages.css';
import './styles/reference.css';
import './styles/tray.css';
import './styles/tv.css';
import './styles/board.css';
import './styles/player.css';
import './styles/picker.css';
import './styles/dice.css';
import './styles/throw.css';

import { CAMPAIGN_IDS, dress, loadCampaign, loadShelf, type ShelfBook } from './data.ts';
import { allowSound } from './dice-stage.ts';
import { mountBook } from './dm/book.ts';
import { h, icon, must } from './html.ts';
import { mountPicker, mountPlayer } from './player/card.ts';
import { mountTv } from './tv/screen.ts';

/**
 * The offline table demo (docs/OFFLINE_TABLE_PLAN.md): the DM's book, the TV and the player's
 * screen as three views of one page, chosen by a plain hash (#dm-<campaign>, #tv-<campaign>,
 * #player-<campaign>[-<hero>]). Nothing here talks to a server.
 */
const app = must<HTMLElement>(document, '#app');
let leave: (() => void) | null = null;

function route(): { screen: string; campaign: string | null; rest: string } {
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
  for (const screen of ['dm', 'tv', 'player']) {
    for (const id of CAMPAIGN_IDS) {
      const prefix = `${screen}-${id}`;
      if (hash === prefix) return { screen, campaign: id, rest: '' };
      if (hash.startsWith(`${prefix}-`))
        return { screen, campaign: id, rest: hash.slice(prefix.length + 1) };
    }
  }
  return { screen: 'start', campaign: null, rest: '' };
}

function bookTile(book: ShelfBook): string {
  return h`<article class="shelf-book" data-book="${book.id}">
    <div class="shelf-cover">${book.cover ? h`<img src="${book.cover.thumb ?? book.cover.src}" alt="" />` : ''}<span class="shelf-title">${book.title}</span></div>
    <div class="shelf-text"><p>${book.intent}</p><p class="muted">${book.duration.split('.')[0] ?? ''}</p></div>
    <div class="shelf-actions">
      <a class="primary" href="#dm-${book.id}">${icon('book')}<span>Книга мастера</span></a>
      <a class="cast is-wide" href="#tv-${book.id}">${icon('tv')}<span>Телевизор</span></a>
      <a class="cast is-wide" href="#player-${book.id}">${icon('people')}<span>Экран игрока</span></a>
    </div>
  </article>`.text;
}

async function start(): Promise<() => void> {
  document.title = 'Стол без сети';
  app.innerHTML = h`<div class="start">
    <header class="start-head">
      <span class="eyebrow">Living Tabletop World · демо</span>
      <h1>Стол без сети</h1>
      <p class="lede">Игра за одним столом, без интернета и без сервера. Мастер ведёт игру по книге, телевизор показывает столу картинки, карту, бой и кубики, у игроков на телефонах — карточки героев.</p>
    </header>
    <ol class="devices">
      <li><span class="device-icon">${icon('book')}</span><b>Книга мастера</b><span>Планшет или ноутбук: вся кампания — сценарий, описания, реплики, подсказки.</span></li>
      <li><span class="device-icon">${icon('tv')}</span><b>Телевизор</b><span>Второй экран того же устройства: кабель, AirPlay или трансляция. Показывает только то, что выводит мастер.</span></li>
      <li><span class="device-icon">${icon('dice')}</span><b>Кубики</b><span>Мастер бросает себе или на стол: 3D-кубики катятся по приглушённой картинке телевизора.</span></li>
      <li><span class="device-icon">${icon('people')}</span><b>Экран игрока</b><span>Карточка героя в стиле кампании и свои 3D-кубики.</span></li>
    </ol>
    <section class="shelf" aria-label="Книги"><p class="muted">Загружаем книги…</p></section>
    <p class="start-foot muted">Чтобы увидеть телевизор отдельно: откройте книгу мастера, а эту же страницу — во второй вкладке или окне с выбором «Телевизор» (перетащите окно на экран ТВ). Или в книге нажмите на маленький экран в углу → «Телевизор в этой вкладке».</p>
  </div>`.text;
  const shelf = must<HTMLElement>(app, '.shelf');
  try {
    const books = await loadShelf();
    shelf.innerHTML = books.map(bookTile).join('');
    for (const tile of shelf.querySelectorAll<HTMLElement>('.shelf-book')) {
      const book = books.find((b) => b.id === tile.dataset['book']);
      if (book) dress(tile, book);
    }
  } catch {
    shelf.innerHTML = '<p class="muted">Книги не загрузились. Обновите страницу.</p>';
  }
  return () => undefined;
}

async function render(): Promise<void> {
  leave?.();
  leave = null;
  const { screen, campaign: id, rest } = route();
  document.body.dataset['screen'] = screen;
  if (screen === 'start' || !id) {
    leave = await start();
    return;
  }
  app.innerHTML = '<div class="loading">Открываем книгу…</div>';
  const campaign = await loadCampaign(id);
  document.title = `${campaign.title} · ${screen === 'dm' ? 'книга мастера' : screen === 'tv' ? 'телевизор' : 'игрок'}`;
  if (screen === 'dm') {
    leave = mountBook(app, campaign);
  } else if (screen === 'tv') {
    const tv = mountTv(app, campaign.id, { embedded: false });
    leave = tv.destroy;
  } else {
    const hero = campaign.heroes.find((x) => x.key === rest);
    leave = hero ? mountPlayer(app, campaign, hero) : mountPicker(app, campaign);
  }
  window.scrollTo(0, 0);
}

allowSound();
window.addEventListener('hashchange', () => {
  void render();
});
void render();
