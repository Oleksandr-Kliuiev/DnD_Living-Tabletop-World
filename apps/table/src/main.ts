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
import './styles/skills.css';
import './styles/picker.css';
import './styles/throw.css';

import { allowSound } from './sound.ts';
import { mountBook } from './dm/book.ts';
import { must } from './html.ts';
import { bookIds, openBook } from './packs/library.ts';
import { mountPicker, mountPlayer } from './player/card.ts';
import { mountShelf } from './shelf.ts';
import { mountTv } from './tv/screen.ts';
import { keepOffline } from './offline.ts';

/**
 * The local client (offline Stages 1210-1260, docs/OFFLINE_TABLE_PLAN.md): the shelf, then the
 * DM's book, the TV and the player's screen of a book, chosen by a plain hash (#dm-<book>,
 * #tv-<book>, #player-<book>[-<hero>]). Nothing here talks to a server.
 */
const app = must<HTMLElement>(document, '#app');
let leave: (() => void) | null = null;

async function route(): Promise<{ screen: string; campaign: string | null; rest: string }> {
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''));
  // Longest first: one book's id may begin another's.
  const ids = (await bookIds()).sort((a, b) => b.length - a.length);
  for (const screen of ['dm', 'tv', 'player']) {
    for (const id of ids) {
      const prefix = `${screen}-${id}`;
      if (hash === prefix) return { screen, campaign: id, rest: '' };
      if (hash.startsWith(`${prefix}-`))
        return { screen, campaign: id, rest: hash.slice(prefix.length + 1) };
    }
  }
  return { screen: 'start', campaign: null, rest: '' };
}

async function render(): Promise<void> {
  leave?.();
  leave = null;
  // LTW DM's TV window loads `/display` until the DM opens a book (offline Stage 1230): a quiet
  // screen, never the shelf.
  if (location.pathname.endsWith('/display')) {
    document.body.dataset['screen'] = 'tv';
    app.innerHTML =
      '<div class="tv-idle"><span>Living Tabletop World</span><b>Стол без сети</b></div>';
    return;
  }
  const { screen, campaign: id, rest } = await route();
  document.body.dataset['screen'] = screen;
  if (screen === 'start' || !id) {
    leave = await mountShelf(app);
    return;
  }
  app.innerHTML = '<div class="loading">Открываем книгу…</div>';
  const campaign = await openBook(id);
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
keepOffline();
window.addEventListener('hashchange', () => {
  void render();
});
void render();
