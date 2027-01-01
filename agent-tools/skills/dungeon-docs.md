---
name: dungeon-docs
description: Use to add or change a thing, a deck, a link between games or a family of the dungeon games, or to change their « Documentation » page (apps/demo-dungeon) - where each text lives, and how to keep it right.
---
# The documentation of the dungeon games

Use when a weapon, monster, tool, bonus or rule is added, renamed or changed; when a deck or a link between games
changes; or when the page « Documentation » does. For any work there, [demo-dungeon](demo-dungeon.md) too (Wi-Fi at the end).

## The thread
deck (a place of one of five games, won there) → its buildings → each carries things → a building standing in an
arena brings them → they are played in a game of that arena.
**Winning a deck** is its place (« Gagner ce deck », « Rejouer son lieu »). **Playing with a thing** is one's arenas
(« Joue avec, dans tes arènes » → the sheet of the arena, game chosen). Never « Jouer » for the first.

## One place for each text (paths under `apps/demo-dungeon/web/js/`)
| What | Where |
|---|---|
| names and words of a thing of a place | the data of its game: `beasts/catalog.ts`, `feast/`, `fire/`, `stealth/guards.ts`, `haul/places.ts`, `city/table.ts`, `horde/table.ts`, `shared/finds.ts`… |
| words the data lack, monster names, one text for one effect, a difference said | `docs/book.ts` (`OWN`, `APART`, `BEAST_NAMES`, `ONE`, `NOTES`) |
| families (kinds): name and sign; colour | `docs/book.ts` `KINDS`; `items/view.ts` `KIND_COLORS` |
| drawing of a thing found in several games | `shared/signs.ts` `SIGNS`, by its name |
| which building carries what | computed: `items/items.ts` (`LIKES`, `TURN`); never a list by hand |
| what a thing opens in « Les Mauvais Coups », « Sept âges » | `items/links.ts` (`CITY_LINKS`, `HORDE_LINKS`, `HORDE_KINDS`) |
| what La Grande Arène leaves out | `grand/finds.ts` `LEFT_OUT`; first deck of a game only: `docs/yours.ts` `firstOnly` |
| name and sign of a game | `meta/faces.ts` |

`docs/album.ts` sorts the lines (deck, family, games, search), `docs/yours.ts` says in which arena and game one has a
thing and which deck would give it, `docs/page.ts` only draws (`styles/docs.css`). The menus give the page its doors in
`meta/app.ts` (`new Docs(…)`); « Construire une arène » is `Shelf.startWith` in `decks/choose.ts`.

## Rule: same thing = same name, same drawing, same effect
The key of a thing is its kind and its name (`keyOf`). A thing is drawn only by `items/view.ts`, in menus, page and
games. A variant has another name and a link without `same`. If one name must differ between games, say how in `NOTES`.

## How
- **A thing**: put it in the data of its place; check that `book.ts` reads it (`OWN` or `APART`). A deck of that
  place then gives it to a building by itself. In several games: a sign in `SIGNS`, one text in `ONE` or a note.
- **A deck**: `decks/decks.ts` (its buildings, `needs`); the rule of the place goes to a building always dealt.
- **A link**: `items/links.ts`, names exactly as in the book; `same: true` only if the first name is that very thing.
- **A family**: `KINDS`, `KIND_COLORS`, `HORDE_KINDS`, `LIKES` and `TURN` (types fail until all have it), a sign in
  `styles/glyphs.css`.
- **A change of what an arena really holds** (grand, city, horde): mirror it in `docs/yours.ts`, or the page lies.

## Check (from `apps/demo-dungeon`)
```bash
deno check web/js/main.ts web/js/ui.ts
```
```bash
deno test -A --no-check --reporter=dot tests/docs_test.ts tests/items_test.ts tests/arenas_menu_test.ts
```
| Fails | Because |
|---|---|
| `items_test` « every building carries » | a building has nothing, or a thing of a place is on none |
| `items_test` « every name of the links » | a link names a thing the book does not have (renamed?) |
| `docs_test` « every place… » | a place or game told too little, an empty text, a line twice, a kind without sign |
| `docs_test` « one thing in several games » | one effect has two texts, a difference is not in `NOTES` |
| `docs_test` « leads to the arenas », « variant », « Grande Arène » | `yours.ts` no longer follows the arenas |

No test sees a missing drawing or a dead button: look at the page.

## The page, by hand or by script
Documentation is under « Mes belles arènes ». Upright phone, phone on its side, computer; with saved arenas and with
none; all open and nothing won. Paths: a thing → an arena → back to the thing → back to the page; no arena → « Construire »
→ back; « Gagner ce deck » → the place, closed → the thing. A script uses `Game` and `openSite` of
`agent-tools/dungeon/audit/game.ts` (saved arenas: `localStorage` `demo-dungeon:arenas`; `{ all: false }` in
`demo-dungeon:config` shuts all), in your scratchpad, with a bound on closing the browser.

## Report
What changed, the tests, what was looked at, the Wi-Fi address.
