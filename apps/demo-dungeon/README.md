# Demo Dungeon

Six games for a phone, in the places of Iso game 2: « Donjon » (beat the monsters and the boss of one of seven dungeons), « Mission » (take what lies
about one of eight trading places without being seen), « Panique incendie » (save a research quarter and its people) and « Livraison chrono » (carry goods
against the clock), « La grande fête » (wake a quarter at night and lead it to the square) and « Ma belle ville » (build one of twenty-eight towns, card by card, and keep its photograph). Each game is a path of places that open one after the other; what one wins is kept in the browser (« The progress »).

## Run

- On this computer: `deno task start`, then open http://localhost:8090/demo-dungeon/
- On the web: https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/, written by `pages.ts` at each push on `noel-2026`
  (`.github/workflows/pages.yml`, branch `gh-pages`).
- Alone, also for a phone of the same wifi: `deno task demo-dungeon` (port 8097)

Each creation throws another seed, but on the map of the day. « C’est parti » puts the player before the south gate, even while the place still appears.
The game waits behind the pause (Escape), and by itself when the page is left. It runs as fast as the player of Iso game 2 does.
Keys: arrows or ZQSD; or hold a finger (or the mouse) and pull. Space, J, a short touch or the round button: strike; held, a charged
blow. Shift, K, the right button of the mouse or « Esquive »: dodge.
Wheel or two fingers: zoom. Difficulty, ground, size and time are chosen over the path of a game (or on the sheet of a place); how fine the pictures are, the sounds, and
« Tout débloquer » in the settings (the gear). « Tout débloquer » opens all and changes nothing of what was won.

## Files

- `web/js/pack.ts`: a dungeon of `libs/engine` made into one mesh and the grid one walks on (in `packWorker.ts`, seconds).
- `web/js/outpost.ts`: an outpost of `libs/engine` as such a scene, on its ground and its relief; its fence stops along a side of a tile (`Grid.walls`).
- `web/js/sites.ts` when each thing is built and its smoke, `web/js/clouds.ts` the smoke drawn: see « The appearing ».
- `web/js/walk.ts`: what stops a walker.
- `web/js/scene.ts`: the picture, by the graphics card (the dungeons are in no sheet of the game), the appearing, what is
  seen through before the player.
- `web/js/player.ts`: the player of the game, from the Voxel Rigger. `web/js/controls.ts`: keys and fingers.
- `web/js/beasts/`: the beasts. `catalog.ts` who lives where, their attack animations, emojis and colours; `field.ts` the
  distances to the player from every tile, spread once for all of them; `minds.ts` when and
  how each fights, `moves.ts` the library of what they do, `tools.ts` what both share; `arena.ts` where
  they are, shots, raised ground, blows; `hero.ts` the player in
  the fight, and the numbers of it (life, harm, difficulty, boosts); `figure.ts` and `effects.ts` what is drawn; `seals.ts` what holds the boss; `herd.ts` ties them to the scene.
- `web/js/stealth/`: the missions. `guards.ts` who keeps which place, how each notices the player, and all the numbers;
  `watch.ts` where they are, what they notice and do, and the player there; `light.ts` the light of the lamps, read by the
  rules and by the picture; `draw.ts` what is drawn.
- `web/js/fire/`: the fires. `quarters.ts` the config of the seven quarters, `stage.ts` grown and drawn, in `quarterWorker.ts`;
  `blaze.ts` the rules and their numbers, `gifts.ts` what is found, `draw.ts` what is drawn. `kits.ts` (server): the kits of the game, read only.
- `web/js/feast/`: the feasts. `places.ts` the seven quarters and the twist of each, `parade.ts` the rules and their numbers, `stage.ts` grown and drawn, in `feastWorker.ts`;
  `crowd.ts` many people drawn at once, `draw.ts` what is drawn, `panel.ts` the clock and what the line is worth. `web/js/doorstep.ts`: where one stands before a house (deliveries too).
- `web/js/town/`: the towns. `towns.ts` the twenty-eight (four families, seven ages), `book.ts` what the rules of the game say of each block, `town.ts` the
  cards, the points and their numbers, `stage.ts` how it grows (in `townWorker.ts`), `shots.ts` the picture of a block, `life.ts` strollers, flag and fireworks, `panel.ts` the cards and the postcard.
- `web/img/`: the pictures of the places, written by `agent-tools/pictures/demo-dungeon.ts`.

- `web/js/growths.ts`: how far each kind of place grows by size (`STEPS`), and how the seed turns and mixes its steps.
- `web/js/meta/`: what holds the six games together. `places.ts` the places in their order, `progress.ts` all that is won and its numbers,
  `badges.ts` the nine badges of a place, `tally.ts` the goals and the points of a game while it is played, `relic.ts` what is hidden, `album.ts` the photographs of the towns, `app.ts` the menus.
- `web/js/ui.ts` what lies over a game, `ending.ts` the card at its end, `howto.ts` how each is played, `noise.ts` the sounds and the shaking of the phone.
- `web/styles/`: `demo.css` the games, `app.css` the menus and the cards, `glyphs.css` the signs.
  What is pressed is at least 56 px each way and 14 px from an edge (`--top` … in `demo.css`).

## The progress

- Three goals for each place (`ASKED` in `tally.ts`; the third changes from a place to the next), a star each, that may be won in several runs. The stars of a game open its next places (`OPENS`).
- Nine badges for each place (`badges.ts`): three difficulties, three grounds, three sizes. A won run gives the three of its choice. The menus show which one has.
- The hard difficulty of a game opens once one of its places was won in normal, and its points count half as much again (`WORTH`).
- The three best scores of each place are kept, and the best is to be beaten.
- A relic is hidden in each place but the towns, in a nook far from the gate; the gem at the right of the screen fills as one comes near. 36 to find.
- Experience (`XP`), levels, and the clothes they give (`OUTFITS`). Sixteen trophies in three steps (`TROPHIES`).
- Each day three challenges (`ASKS`), whose reward is to be taken, and a map that is the same for all, open even where the path is shut.

## The towns

Each turn, three cards: a touch builds the block for good, by the growing of Iso game 2 and its own rules (read only, `/api/town/:id.json`). 10, 14 or 18 turns by the size.

- Points: what the town makes, times its bonuses (at most as the rules cap them), less its lacks (`LACKS`: a decor for six blocks, a place of rest for eight), and its beauty: kinds, good neighbours, wishes.
- A block takes a place; the courts give more. A wish of the council that is met pays and gives one more « Autres cartes ». A gold card builds twice.
- A touch on the ground plants the flag: the town grows that way. A touch on the facts at the top opens the card of the town, with the whole count.
- Points asked for: the median of quick players on the same seed, by the difficulty (`town.ts`).
- At the end the evening falls, and the photograph goes to the album if the town is won and beats the one before.
- Opened by the other games (`keyOf` in `places.ts`): homes by the dungeons, stores by the missions, workshops by the deliveries, knowledge by the fires, each age by a star in the place of that rank. The first is always open.

## The sizes

`STEPS` in `growths.ts`. The seed changes the map at every start: the steps are turned, and where their order is free, mixed. The fires keep their order, for the rocket. The map of the day has its own seed.

## The appearing

First the ground, tile by tile. A place grows step by step up to its size: at each, a tile that already lay there never moves: only new
ones come. Once the ground lies, what is new or changed on it is built, site after site, in the beats and with the clouds of
the game (`generator/building/growEffect`): walls in three jumps, the roof, the smoke; what was there goes under it. The beasts
come last. All goes 1.3 times as fast as in the game (`PACE` in `scene.ts`). Once the last step is made one may start, and it is whole at once. A step that is ready too soon waits for the one before (`DungeonView.then`).

## The fight

- Dodge (`DODGE` in `hero.ts`): a short roll nothing touches. At the last moment, it stuns the one that struck and gives the
  next dodge at once; a boss is caught so every seven seconds at most.
- Charged blow (`CHARGED`, `HEAVY`): the strike held about half a second, then let go. All round with the sword, farther,
  four times as strong; it breaks a shield and stuns all but a boss.
- Seals hold the boss (`seals.ts`), in any order: a camp to clear, an altar to hold 16 seconds while three waves come,
  an elite (a brute, larger, with a move of the boss) to bring down, a light to follow through four places before it goes out.
  Each gives some life back. Each dungeon has its own (`seals` in `FOLK`), a medium one has a camp more, a large one two.
- `harm` in `FOLK`: how hard they strike in that dungeon, to make one a bit harder than the one before.

What stops a walker is darker on the ground, in a dungeon as in a mission, once one walks (`blockedMap` in `walk.ts`).

## The missions

One takes all that lies about the place, then goes back out by the gate. By day all see farther; by night there are lamps.
What each guard covers is flat, at the height of its eyes, cut by walls and by higher ground (`sight.ts`: the rule and the picture are one), and fills as it gets sure. Then it runs after
the player and calls the others. Caught or shot: a life less, and one is back at the gate with what one took.

- Paler part of a view: one who is crouched is not seen there, unless a lamp lights it. Shift, K or « Discret »: crouched, slow, silent.
- F or « ×2 »: twice as fast, until the alarm or the end.
- Space, J, a short touch or « Caillou »: a pebble; all that hear it go and look.
- Seven senses (`SENSES`): eyes, wide, a long beam, all round, ears (steps), the ground (what moves), a nose (it follows the trail).
- Four ways to go about (`Gait`): a round, on the spot, in the air, asleep half of the time. All repeat the same at each try: the round
  goes at right angles along the squares (`route.ts`) and is a plain line on the ground (`lines.ts`), with arrows and a disc where it stops, faint but for the part before the guard; one on the spot has an arrow for each way it looks. And look-outs, which turn and shoot.
- Three animals of the rigger for each people (`POSTS`): change its line for another mission. How many: `COUNTS`; difficulty: `HARD`.

All that is taken makes them warier (`WARY`): they go about faster, on the same lines, and are sure sooner. Later places have
more guards and sharper ones (`RAMP`).

Escape holds a game; in the menus it goes one step back. At the end R plays again.

In all three games the player walks over the free corners of what stops it (`CUT` in `walk.ts`, marked so on the ground) and goes round posts by itself (`stroll`);
the beasts, the guards and the people do not.

## The fires

« Panique incendie » is played in the research quarters of the seven ages. Their kinds and drawings are those of the game; what grows,
in how many steps, the streets, drawn apart until they are four tiles wide (`fire/widen.ts`), and what everything is made of are in `fire/quarters.ts`, for this page
only: nothing of the game reads it, and a test checks that its quarters are left as they are.

All the fires must be out, those that start later too (a red light tells where, five seconds before).
They start sooner and sooner, then the last three at once (`FINALE`); each quarter has more of them than the one before (`RAMP`). It is lost with half of the houses burnt, more than half
of those who live there lost, or no life left. 

- Space, J or « Eau », held: the player stands still and the jet goes from flame to flame by itself; the arrows turn it. A pointer held on a flame goes there and
  sprays it, held beside one in reach it does too; the right button sprays where the mouse is. It wets too: what is wet does not catch for 16 seconds.
- The tank is filled at the wells (blue).
- Who calls (orange) comes out when one stands at the door, and follows to the gate (green), three at a time.
- Each flame put out by hand fills the yellow bar: full, E or « Vague » sends a great wave that drowns all within seven tiles (`WAVE`).
- Points (`POINTS`): each flame, up to five times as much in a row, each house saved, each person at the gate; then the quarter and the lives left.
- Red barrels stand against the houses: near a fire they burst after seven seconds and set off each other, unless they are wet.
- The wind (the arrow at the top) pushes the fire, and turns. Straw and grass burn faster than wood, wood faster than stone (`STUFF`).
- Dangers by stuff: oils, domes, boilers burst after a countdown unless cooled; books throw burning pages; machines strike who sprays them
  before the switch (yellow) is thrown; batteries start again unless sprayed twice; the rocket takes the whole quarter with it.
- Each quarter has its own twist and three or four things to find among eleven (`GIFTS`). How many of all: `COUNTS`; difficulty: `HARD`.

## Deliveries

« Livraison chrono »: seven maps, one for each age, where workshops and stores of the game grow side by side (`web/js/haul/places.ts`).
The recipes are those of the rules (`iso-config/game-rules`), read by the server with the pictures of the goods (`kits.ts`, `api/haul/<id>`).

- One delivery after the other, each map in its own order (`order` in `places.ts`): parcels, a recipe (what it needs to the workshop, then what it made away), two at once. The last one counts double.
- One picture shows where to go, with one way of arrows on the ground: yellow to take, green to leave. Out of sight, it stays at the edge of the screen.
- One button for all (Space, Shift, a short touch, or the large round one): it takes or leaves after where one stands, all parcels at one press.
- Each delivery gives back time after how far it was to walk (`HARD`), never more than `most`, and less from a map to the next (`RAMP`); a quick one raises the points up to ×5, a warm or a gold one gives seconds besides.
- A twist by map: mud, warm goods, gold, coal besides, cuts of the current, a drone.

## The feast

« La grande fête »: homes of the game about a square, always by night. One only runs: no button.

- Who passes a door (`PAD`) wakes who sleeps behind it; they follow on the very way one took. A long house has several doors.
- At the square all of the line counts at once: 20 points each and 5 times their number squared (`worth`). Goal and seconds: `HARD`, `COUNTS`.
- Who crosses the own line (not its first `FREE` tiles) loses all behind; they wait some seconds, then go back to bed. Touched, they come along again.
- The grump strolls, goes to the line when it sees it, and sends to bed all from where it touches it.
- In the nooks: bushes that giggle (who hides, 150 points) and gifts (`GIFTS`: music, a chain nothing cuts, a cake that doubles, time).

## The beasts

Each dungeon has its own fight, put together in `catalog.ts` (`FOLK`) from a library:
- a stance (`minds.ts`): `pack` turns round the player and strikes one at a time, `stalk` comes straight at it, `keep` stays
  away and shoots, `hover` flies out of reach;
- moves (`moves.ts`), each with an animation of the rigger. Any beast can have any of them; a boss makes them larger. Each
  marks the ground before it strikes;
- traits: `shield` (blows from before do next to nothing), `trail` (bad ground behind it), `life`, `ring`.

To change a fight, change its line in `FOLK`. To add a move, add it to `moves.ts`: the tests play it by a monster and a boss.
With half its life gone (`RAGE`) a boss roars and takes its second list of moves; after three or four moves it is out of
breath.

Each gives up when the player is too far by the way, goes home and mends there. A beast that is stunned or out of breath
loses half as much life again at each blow. It is won when the boss falls. An arrow at the feet of the player points at the nearest seal, then at the boss. How many beasts there are goes by the size:
8, 13 or 20 with the boss (`GROUPS` in `catalog.ts`).

## Decorations and boosts

`libs/engine/generator/voxelBuilding/places/dungeonDressing.ts` lays small pieces of its age over a dungeon, for this demo only
(`kits/dungeons/dungeonsProps.ts`), and little courts with a boost in the middle: speed, damage, armour, life,
and two weapons. One court of each
in a small dungeon, two in a medium one, three in a large one, far from each other. A boost is taken from beside its
court's middle and is back after 14 to 20 seconds (`BACK`); a ring closes on the court just before.

The weapons (`WEAPONS` in `hero.ts`): the sword, always there, and nine others, two in each dungeon (`arms` in `FOLK`), held
15 seconds, one at a time: lance, staff, hammer (stuns, breaks shields), boomerang, knives, dagger (gives life back),
lightning (goes from one to the next), bombs, frost (slows).

The grounds (`reliefs`) are in `libs/engine/generator/building/grow/dungeons/_layout.json`; the sizes of the demo in `web/js/growths.ts`.
