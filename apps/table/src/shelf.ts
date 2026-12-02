import { dress } from './data.ts';
import { h, icon, must, raw } from './html.ts';
import { ageOf } from './packs/families.ts';
import { PackError } from './packs/format.ts';
import { addBook, listBooks, removeBook, type ShelfBook } from './packs/library.ts';
import { findData, findMarkup, keepFromShelf, mountFind, paintKeeping } from './library-find.ts';
import { KEEPING_WORDS, keeping, markSaved, unsaved } from './keep.ts';
import { canScan, nativeApp, scanHero } from './native.ts';
import { loadState, peekState, saveState, StateFileError } from './packs/state-file.ts';

/**
 * The first screen (offline Stage 1210): the shelf of books on this table — the starter book the
 * app ships with and the books added from `.ltwbook` files — each opening as the DM's book, the
 * TV or a player's screen; adding and removing books; saving the table's state to a file and
 * reading it back.
 */
/** LTW Player is a player's app: its shelf opens only players' screens (offline Stage 1280). */
const playerOnly = () => nativeApp() === 'player';

function bookTile(book: ShelfBook): string {
  return h`<article class="shelf-book" data-book="${book.id}" ${raw(findData(book))}>
    <div class="shelf-cover">${book.cover ? h`<img src="${book.cover.thumb ?? book.cover.src}" alt="" />` : ''}${ageOf(book.audience) === null ? '' : h`<span class="shelf-age" aria-label="Возраст ${book.audience ?? ''}">${ageOf(book.audience)}+</span>`}<span class="shelf-title">${book.title}</span></div>
    <div class="shelf-text"><p>${book.intent}</p><p class="muted">${book.duration.split('.')[0] ?? ''}</p></div>
    <div class="shelf-actions">
      ${
        playerOnly()
          ? h`<a class="primary" href="#player-${book.id}">${icon('people')}<span>Экран игрока</span></a>`
          : h`<a class="primary" href="#dm-${book.id}">${icon('book')}<span>Книга мастера</span></a>
      <a class="cast is-wide" href="#tv-${book.id}">${icon('tv')}<span>Телевизор</span></a>
      <a class="cast is-wide" href="#player-${book.id}">${icon('people')}<span>Экран игрока</span></a>`
      }
      ${book.source === 'device' ? h`<button type="button" class="cast is-quiet" data-remove="${book.id}">${icon('close')}<span>Убрать с устройства</span></button>` : ''}
    </div>
    <div class="book-keep"></div>
  </article>`.text;
}

function download(name: string, text: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(link.href);
  }, 1000);
}

/** The reminder to save, shown while the table changed since its last save (offline Stage 1320). */
function paintKeepIn(app: HTMLElement): void {
  const box = app.querySelector<HTMLElement>('.keep-unsaved');
  if (box) box.hidden = !unsaved();
}

export async function mountShelf(app: HTMLElement): Promise<() => void> {
  const paintKeep = () => {
    paintKeepIn(app);
  };
  document.title = 'Стол без сети';
  app.innerHTML = h`<div class="start">
    <header class="start-head">
      <span class="eyebrow">Living Tabletop World</span>
      <h1>Стол без сети</h1>
      <p class="lede">Игра за одним столом, без интернета и без сервера. Мастер ведёт игру по книге, телевизор показывает столу картинки, карту, бой и кубики, у игроков на телефонах — карточки героев.</p>
    </header>
    ${
      canScan()
        ? h`<section class="shelf-scan" aria-label="Код героя"><button type="button" class="primary" data-scan>${icon('people')}<span>Сканировать код героя</span></button><p class="muted">Мастер показывает QR-код героя в своей книге — наведите камеру, и откроется карточка с кубиками.</p></section>`
        : ''
    }
    <section class="shelf-keep" aria-label="Сохранность стола">
      <div class="keep-unsaved" hidden><p><b>Стол изменился с последнего сохранения.</b> Сохраните состояние в файл: если браузер или устройство сотрёт данные, из файла всё вернётся.</p><button type="button" class="primary" data-save>${icon('flag')}<span>Сохранить сейчас</span></button></div>
      <p class="keep-line muted"></p>
    </section>
    <section class="shelf" aria-label="Книги"><p class="muted">Загружаем книги…</p></section>
    <section class="shelf-tools" aria-label="Книги и состояние на этом устройстве">
      <label class="cast is-wide file-button">${icon('book')}<span>Добавить книгу из файла</span><input type="file" accept=".ltwbook" data-add hidden /></label>
      <button type="button" class="cast is-wide" data-save>${icon('flag')}<span>Сохранить состояние в файл</span></button>
      <label class="cast is-wide file-button">${icon('flag')}<span>Загрузить состояние из файла</span><input type="file" accept=".json,application/json" data-load hidden /></label>
      <p class="shelf-note muted" role="status" aria-live="polite"></p>
    </section>
    <ol class="devices">
      <li><span class="device-icon">${icon('book')}</span><b>Книга мастера</b><span>Планшет или ноутбук: вся кампания — сценарий, описания, реплики, подсказки.</span></li>
      <li><span class="device-icon">${icon('tv')}</span><b>Телевизор</b><span>Второй экран того же устройства: кабель, AirPlay или трансляция. Показывает только то, что выводит мастер.</span></li>
      <li><span class="device-icon">${icon('dice')}</span><b>Кубики</b><span>Мастер бросает себе или на стол: 3D-кубики катятся по приглушённой картинке телевизора.</span></li>
      <li><span class="device-icon">${icon('people')}</span><b>Экран игрока</b><span>Карточка героя в стиле кампании и свои 3D-кубики.</span></li>
    </ol>
  </div>`.text;
  const shelf = must<HTMLElement>(app, '.shelf');
  const note = must<HTMLElement>(app, '.shelf-note');
  const tell = (text: string) => {
    note.textContent = text;
  };

  let books: ShelfBook[] = [];
  /** A state file chosen and read, waiting for the DM's «Загрузить». */
  let waiting: string | null = null;
  let unfind: () => void = () => undefined;
  const paint = async () => {
    books = await listBooks();
    unfind();
    shelf.innerHTML = books.length
      ? findMarkup(books) +
        h`<div class="shelf-grid">${raw(books.map(bookTile).join(''))}</div>`.text
      : '<p class="muted">На этом устройстве пока нет книг. Добавьте книгу из файла.</p>';
    for (const tile of shelf.querySelectorAll<HTMLElement>('.shelf-book')) {
      const book = books.find((b) => b.id === tile.dataset['book']);
      if (book) dress(tile, book);
    }
    unfind = mountFind(shelf);
    void paintKeeping(shelf, books);
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target as Element;
    const remove = target.closest<HTMLElement>('[data-remove]');
    const keep = target.closest<HTMLElement>('[data-keep]');
    if (keep) {
      const book = books.find((b) => b.id === keep.dataset['keep']);
      if (book) void keepFromShelf(keep, book);
    } else if (target.closest('[data-scan]')) {
      scanHero();
    } else if (remove) {
      // Asked first (offline Stage 1460): the second press within a few seconds takes the book off.
      if (remove.dataset['armed'] !== '1') {
        remove.dataset['armed'] = '1';
        const words = remove.querySelector('span');
        const was = words?.textContent ?? '';
        if (words) words.textContent = 'Нажмите ещё раз — книга сотрётся с устройства';
        window.setTimeout(() => {
          if (!remove.isConnected) return;
          delete remove.dataset['armed'];
          if (words) words.textContent = was;
        }, 5000);
        return;
      }
      const id = remove.dataset['remove'] ?? '';
      void removeBook(id).then(async () => {
        tell('Книга убрана с этого устройства.');
        await paint();
      });
    } else if (target.closest('[data-load-yes]') && waiting) {
      const text = waiting;
      waiting = null;
      try {
        const count = loadState(localStorage, text);
        tell(`Состояние загружено: ${String(count)} записей.`);
      } catch (error) {
        tell(error instanceof StateFileError ? error.message : 'Файл не прочитался.');
      }
      paintKeep();
    } else if (target.closest('[data-load-no]')) {
      waiting = null;
      tell('Состояние стола осталось как было.');
    } else if (target.closest('[data-save]')) {
      const day = new Date().toISOString().slice(0, 10);
      markSaved();
      download(`стол-${day}.json`, JSON.stringify(saveState(localStorage)));
      tell('Состояние стола сохранено в файл.');
      paintKeep();
    }
  };
  const onChange = (event: Event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (input.matches('[data-add]')) {
      tell('Добавляем книгу…');
      void addBook(file)
        .then(async (book) => {
          tell(`Книга «${book.title}» добавлена на это устройство.`);
          await paint();
        })
        .catch((error: unknown) => {
          tell(error instanceof PackError ? error.message : 'Книга не добавилась.');
        });
    } else if (input.matches('[data-load]')) {
      // Asked first (offline Stage 1460): a file's state takes the place of what the table has now.
      void file.text().then((text) => {
        try {
          const { count, saved } = peekState(text);
          waiting = text;
          const day = saved ? ` от ${new Date(saved).toLocaleDateString('ru')}` : '';
          note.innerHTML =
            h`<span>В файле ${count} записей${day}. Они заменят состояние стола на этом устройстве: открытые страницы, бои, заметки.</span> <button type="button" class="cast is-quiet" data-load-yes>Загрузить</button> <button type="button" class="cast is-quiet" data-load-no>Оставить как есть</button>`.text;
        } catch (error) {
          tell(error instanceof StateFileError ? error.message : 'Файл не прочитался.');
        }
      });
    }
  };
  // The network came or went: each book says again whether it opens without one.
  const onNetwork = () => {
    void paintKeeping(shelf, books);
  };
  window.addEventListener('online', onNetwork);
  window.addEventListener('offline', onNetwork);
  app.addEventListener('click', onClick);
  app.addEventListener('change', onChange);
  paintKeep();
  void keeping().then((state) => {
    must<HTMLElement>(app, '.keep-line').textContent = KEEPING_WORDS[state];
    app.querySelector<HTMLElement>('.shelf-keep')?.setAttribute('data-keeping', state);
  });
  try {
    await paint();
  } catch {
    shelf.innerHTML = '<p class="muted">Книги не загрузились. Обновите страницу.</p>';
  }
  return () => {
    unfind();
    window.removeEventListener('online', onNetwork);
    window.removeEventListener('offline', onNetwork);
    app.removeEventListener('click', onClick);
    app.removeEventListener('change', onChange);
  };
}
