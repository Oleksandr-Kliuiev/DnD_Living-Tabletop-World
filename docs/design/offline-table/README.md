# The offline table: the demo (Stage 1200, 2026-11-29)

The demo for the DM and the player that the owner asked for on 2026-11-29
(`reviews/OWNER_OFFLINE_TABLE_2026-11-29.json`, `work-orders/STAGE_1200.md`,
`docs/OFFLINE_TABLE_PLAN.md`, ADR 0076 proposed). It is a page to look at and to play with, not the
product. The owner accepted it on 2026-11-29; the local client grows from its code in `apps/table`
(offline Stages 1210–1260), and this folder stays as the demo he saw.

- The page: the owner's private page, named in `reports/STAGE_1200_COMPLETION.md`.
- One page, three screens chosen by the address: `#start`, `#dm-<campaign>`, `#tv-<campaign>`,
  `#player-<campaign>` and `#player-<campaign>-<hero>`; campaigns `marrow-crown` and `lighthouse`.

## Run it

```bash
python3 -B docs/design/offline-table/tools/build_data.py
```

```bash
node_modules/.bin/vite build --config docs/design/offline-table/vite.config.ts
```

```bash
node_modules/.bin/vite preview --config docs/design/offline-table/vite.config.ts --port 4610
```

The first command cuts the data and pictures from the repository into `generated/` (not committed,
about 23 MB, a minute and a half the first time); the build writes `dist/`. `vite --config …`
serves it in development. Type check: `node_modules/.bin/tsc -p docs/design/offline-table`.

To see the TV apart from the book: open the DM's book, then this page again in a second window with
«Телевизор» (on a laptop with a TV on HDMI, «Открыть окно телевизора» in the book's corner opens it
on the other screen where the browser knows the screens). On one screen: the miniature in the
book's corner → «Телевизор в этой вкладке», or the corner preview that shows itself while no TV
window answers.

Published as the owner's Artifact: `tools/artifact_page.py <dir>` turns `dist/` into the page the
Artifact host wraps (its title, stylesheet, root and script) with every other file beside it; the
QR codes point at the published page when the build runs with `DEMO_LINK=<its address>`.

## What it shows

| Screen        | What is in it                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The start     | What the offline table is made of; two books on the shelf, each with its DM's book, its TV and its player's screen                                                                                                                                                                                                                                                                                                                            |
| The DM's book | The whole campaign: title page, contents, every evening (opening, a spread per scene, ending), World, People, Heroes (with the QR code for a player's phone), Fights (the board with figures to drag, initiative, foes' hit points, turns), Clues and handouts, Reference. Bookmarks in the campaign's icons, the ribbon, links in the text (people, dice, difficulties), the dice tray, the TV's miniature with its menu. Two styles.        |
| The TV        | Cover, an evening's title card, a place, a portrait, a found thing, the world map with "you are here", a handout in handwriting, a fight with figures and the order, a call to roll; cross-fades and a slow drift; the DM's public dice over the dimmed picture                                                                                                                                                                               |
| The player    | The hero's card in the campaign's style: portrait, armour class, hit points, initiative, abilities and saves, attacks with art, spells and slots, skills, things, "who you are"; every press rolls as Astra's Lighthouse sheet does (below): the card under a veil, who rolls and what at the top, each die tumbling across its own stretch, the total and its sum at the foot, «Закрыть»; free dice at the thumb; advantage and disadvantage |

`screens/` holds the states at 1440×900 (the book, the TV at 1280×720) and 390×844 (the phone),
taken from the published build: `start`, `dm-scene`, `dm-fight`, `dm-heroes`, `dm-lighthouse`,
`dm-corner-preview`, `tv-title`, `tv-scene`, `tv-portrait`, `tv-map`, `tv-handout`, `tv-fight`,
`tv-roll`, `player`, `player-lighthouse`, `player-roll` (the Lighthouse's lapis d20),
`player-roll-marrow` (the same throw in the Crown's enamel), `player-roll-wide` (advantage, two
d20, the one not counted dimmed).

## Where its parts come from

- **Text**: the campaigns' own — `fixtures/campaign-library/<id>/book.json` and the table edition
  (`campaigns/…/assets/table-editions/`: heroes, creatures, fights, the world map's pins). No model
  wrote a word of it; interface words are the session's.
- **Pictures**: the campaigns' runtime pictures, battle maps, world maps and miniatures, the book
  and table materials of `apps/web/public/`, and the UI kit's weapon, item and spell art, re-encoded
  by `tools/build_data.py`. Nothing was generated.
- **Dice of the DM and the TV**: the same throw as the player's (below), through
  `src/dice-stage.ts`; the owner found Astra's smoother than the product's full-screen engine
  (2026-11-29). The DM's book shows it as a dialog with «Закрыть» or Esc; the TV shows it without a
  button and lets it go 4.5 s after the dice are still. Both have a denser veil (`.throw.is-deep`),
  since the DM's page is light and the TV's picture busy. The knocks are the product's
  `apps/web/src/dice/audio.ts` (`src/sound.ts`).
- **The player's throw**: Astra's, from the Lighthouse demo the owner pointed to on 2026-11-29
  (commit `f285e9b5`, `apps/web/offline/rolls.js` and `dice.css`; its dice
  `docs/design/lighthouse-shelf/dice-3d/` from `f3c05a2e`), carried into `src/player/throw.ts`,
  `src/player/dice3d/` and `src/styles/throw.css`: the painted faces (`dice3d/art/`, Astra's two
  face pictures), the orthographic view, the lights, the gilt edges, the ground shadow, the throw
  from left to right, the veil, the caption, the total. Changed in carrying: every die of the card
  (d4, d8, d10, d12 and the percentile pair as well as Astra's d6 and d20) by the product's one
  label swap (`landing.ts`) instead of Astra's rotation by a symmetry, which only a d6 and a d20
  allow; the Crown of Others' Bones tints the same enamel marrow-red and smoked bone (the
  Lighthouse keeps lapis and emerald); a dark pool under the total; the knocks of the product.
- **Fonts**: Alegreya and Cormorant Garamond (`campaigns/interface/fonts/`), Bad Script for handouts
  (the web client's `@fontsource/bad-script`), inlined into the stylesheet.

## What is a demo's shortcut and must not be carried into the product

- Rendering is template strings into one root; the product keeps React and its components.
- The heroes' numbers, initiative and hit points are the demo's own arithmetic (`src/sheet.ts`,
  `src/dm/fight.ts`); the product uses its rules package.
- State lives in this browser's storage; the product keeps it on the device with export and import.
- The TV's messages go between windows of one browser (a window message and a broadcast channel);
  on the iPad the product's shell carries them to the external screen.
- The QR code opens this page on the phone; the product's code carries the hero itself.
- A place for a scene's picture is guessed from the first place the scene's text names
  (`tools/build_data.py`, `first_place`); the product's books should name it.
- Pages scroll when the text is long; the product divides a page (as Stage 920 does).
