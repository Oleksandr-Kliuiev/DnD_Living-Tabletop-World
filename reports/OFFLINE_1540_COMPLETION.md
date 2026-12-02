# Offline Stage 1540 — saving from the book, copies on the device, a word of an update: completion report

Authority: `reviews/OWNER_TABLE_SECOND_PASS_2026-12-02.json`, work order
`work-orders/OFFLINE_1540.md`, ADR 0094. Branch `claude/offline-1540-saving-and-updates` on
`claude/offline-1530-reading-ahead`. The last of the stack of Stages 1510–1540: this report holds
the stack's validation and layout audit.

## What changed

- **Saving from the book** (`keep-file.ts`, `dm/story.ts`): «Сохранить стол» on an evening's
  ending spread — whether the table changed since the last file, when that file was made, the
  button; «Вечер закончен» offers «Сохранить в файл» when the table changed. The shelf uses the
  same function.
- **The device's copies** (`packs/state-copies.ts`, `shelf-copies.ts`): a copy before an evening
  begins, before a state file is loaded and before a copy is brought back; the newest five in
  IndexedDB `ltw-table-copies`; none when the table holds nothing or is as the newest copy has it.
  The shelf's «Копии стола на этом устройстве: N» lists them with the reason and the count of
  entries; «Вернуть стол» asks, the second press puts the state back as it was. The words say a
  copy lives with the site's data and only a file outlives it. A loaded file says «Прежнее осталось
  среди копий стола» only when a copy was taken.
- **The book's place by the spread's key** (`dm/place.ts`): `pagekey:<book>` and
  `ribbonkey:<book>` beside the numbers.
- **A word of an update** (`offline.ts`): a page opened under a worker and replaced by the next
  one tells the book (a notice with «Открыть заново») and the shelf (a line that stays); a first
  visit is no update; the TV and a card say nothing.
- From the layout audit: the book's pages (`.page-body`) take the keyboard's focus, so a long page
  scrolls by keys; the log's slip clears the notices it would cover.

## Checks

- Unit tests: `packs/state-copies.test.ts` (the same table told from a changed one, the newest
  five, the state put back with what the copy lacks taken away and no key outside the table's
  own), `dm/place.test.ts` (the same spread found after the leaves moved, the number as the
  fallback).
- Journeys `tests/table/keeping.spec.ts`: the save card and the download from the book; a copy
  before an evening, the level changed, the copy brought back by two presses and the level as it
  was; the update's line on the shelf and notice in the book (Chromium: Playwright's WebKit runs
  no service worker). `tests/table/mend.spec.ts`: a copy before a state file is loaded.
- **The stack's validation** (`pnpm run validate` on this branch, 2026-12-02): format, lint,
  types, the context budget (338 files, none over the target), 386 unit tests in 42 files, the
  build, 137 journeys passed and 9 skipped by their own engine rules (Chromium and iPad WebKit).
- **The stack's layout audit** (`ui-layout-audit`, a temporary spec, removed): ten states — an
  evening's opening and its puzzle open, the refusal, a check's ways, the fight's card with the
  defeat, the ending's two pages, «Вечер не начат», the log's slip with an evening on, the
  shelf's copies — at 766 × 799, 1440 × 900, 1024 × 768 and 390 × 844. Outside the book's older
  shell it found, and this stage fixed: the notice «Вечер начат» under the slip's header, a long
  page no key could scroll, the update's floating panel over a heading (now a notice and a line),
  «Вернуть стол» too faint on the shelf (seen on the screenshot). Left as they were, all in the
  older shell: the bookmarks' stacked icons, the dice tray's plain buttons, four labels under
  12 px. Screens looked at: the ending at 1440 and 390, the shelf at 766, the opening, the check
  and the fight's card at 766.

## Not verified

- A real update of the live site under an open page (the journey sends the worker's event itself).
- IndexedDB refused by a browser (a private window): the code answers with no copies; not tried.
- Real phones, a real TV, an evening at a real table — as before.

## Limits

- Copies do not outlive the site's data; a cleared browser needs the file.
- A player's card and the TV say nothing of an update.
- The printed memo and the native apps are untouched by the stack; the apps carry the client they
  were built with.
