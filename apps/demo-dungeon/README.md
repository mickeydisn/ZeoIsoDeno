# Demo Dungeon

Five games for a phone, the arena one builds with what they win and « La Grande Arène » where all are played at once, in the places of Iso game 2: « Donjon » (beat the monsters and the boss of one of seven dungeons), « Mission » (take what lies
about one of eight trading places without being seen), « Panique incendie » (save a research quarter and its people) and « Livraison chrono » (carry goods
against the clock), « La grande fête » (wake a quarter at night and lead it to the square), then « Mes belles arènes » and « Jeux d’arène » (below; design in `ARENAS.md`). Each of the five games is a path of places that open one after the other; what one wins is kept in the browser (« The progress »).

## Run

- On this computer: `deno task start`, then open http://localhost:8090/demo-dungeon/
- On the web: https://mickeydisn.github.io/ZeoIsoDeno/demo-dungeon/, written by `pages.ts` on the branch `gh-pages`,
  only when the user asks: [how](../../agent-tools/skills/publish-dungeon-page.md).
- For a phone of the same Wi-Fi: `bash agent-tools/dungeon/dungeonWifi.sh` (port 8098, [how](../../agent-tools/skills/demo-dungeon.md)). Alone: `deno task demo-dungeon` (port 8097)

Each creation throws another seed. Once the place is made and while it still appears, the button says « Finir le terrain » and shows all of it at once; then the same button says « C’est parti » and puts the player before the south gate.
The game waits behind the pause (Escape), and by itself when the page is left. It runs as fast as the player of Iso game 2 does.
Keys: arrows or ZQSD; or hold a finger (or the mouse) and pull. Space, J, a short touch or the round button: strike; held, a charged
blow. Shift, K, the right button of the mouse or « Esquive »: dodge.
Wheel or two fingers: zoom; over the menus the wheel turns the page, and the row of cards sideways (`web/js/wheel.ts`). Difficulty, ground, size and time are chosen over the path of a game (or on the sheet of a place); how fine the pictures are, the sounds, and
« Tout débloquer » in the settings (the gear). At first the picture is in pixel art (`web/js/pixels.ts`: no soft edge, the colours of the game) and « Effets » is off (smoke of what is built, shaking, fireworks). « Tout débloquer » opens all and changes nothing of what was won.

## Files

- `web/js/pack.ts`: a dungeon of `libs/engine` made into one mesh and the grid one walks on (in `packWorker.ts`, seconds).
- `web/js/outpost.ts`: an outpost of `libs/engine` as such a scene, on its ground and its relief; its fence stops along a side of a tile (`Grid.walls`).
- `web/js/sites.ts` when each thing is built and its smoke, `web/js/clouds.ts` the smoke drawn: see « The appearing ».
- `web/js/walk.ts`: what stops a walker.
- `web/js/city/`: « Les Mauvais Coups » (`CITY.md`). Rules, pure: `heist.ts`, `people.ts`, `table.ts`. On the screen: `view.ts` (people, sights, targets, places, fire, arrows), `panel.ts` (hud, values over the town, lock dial, powers, what is off screen), `ending.ts`; `web/styles/city.css`; wired by `main.ts`, `ui.ts` and `scene.ts`.
- `web/js/docs/`: « Documentation », from « Mes belles arènes », under « Mes decks »: `book.ts` one list of what the games have of their own (weapons, monsters, tools, gifts, rules), each once with all its places and its other names, read from the data of the nine games; `album.ts` sorts it (by deck, by family, in the arenas, search), `yours.ts` says which of one's arenas have a thing and in which game, and which deck would give it; `page.ts` draws it. A game more: a line in `PLACED` and `OWN`, or in `AGELESS` and `APART`. Why it is sorted so, and what was changed in the games: `MECHANICS.md`.
- `web/js/others/`: the games with a page of their own (« La Fonderie », « Sept âges », « Dernier métro »): `types.ts` all that the page and such a game know of each other, `play.ts` puts one over the page and keeps its best scores. `foundry/` (« La Fonderie »): parcels on roller-coaster tracks, changed by stations to fit the doors of the workshops. `types.ts` the words of it (read first); pure rules: `plant.ts`, `place.ts`, `deal.ts` (the one chain of orders: raw things in by the entry gate, products taken again by later orders, out by the exit gate), `needs.ts` (the Frisson, Force, Nausée and Pep a door asks), `money.ts` (what one earns, what the pieces cost), `track.ts`, `route.ts`, `ground.ts`, `save.ts`, `speed.ts` (the speed by energy all along a track, and where a wagon stops), `ride.ts` (the test ride: speed, G, drops, thrill), `run.ts`; picture: `view.ts`, `camera.ts` (iso and from above), `shape.ts`, `figure.ts` (loop, twist, hill and falls at their true size), `solid.ts`, `stations.ts`, `parcels.ts`, `marks.ts`, `ghosts.ts`, `shells.ts` (clear cubes on what is chosen and on the ways in and out), `cursor.ts`, `boom.ts` (what bursts or falls off a track), `chain.ts` (an order as numbered lines, each from one place to another: what stands, what waits), `status.ts` (how each track stands, the ways proposed), `looks.ts` and `tracks.ts` (colours and style, the card of a line), `score.ts` (the score of a map, shown where an arena is chosen), `glyphs.ts`; the cursor and all changes of a track: `drive.ts` (pure); ready-made bits of track, shared with `foyers/` and `rempart/`: `kits.ts` (pure: the built-in ones, copy, turn, place), `kitBench.ts` (their panel), `kitGlyph.ts` (their picture, drawn from the data), `kitGhosts.ts` (on the map); hands: `mod.ts`, `acts.ts`, `cross.ts`, `panel.ts` (narrow, folds away), `arrows.ts` (the four arrows of the shape: one touch, two, none), `fingers.ts`, `picks.ts` (the menu of pieces), `report.ts` (the test ride in the panel), `orders.ts` (the panel one always comes back to: the orders, their stars, the cut lines, the lines of the one chosen), `start.ts`; the arena is grown by `decks/arenaWorker.ts`, the recipes come from `api/foundry.json`. Each has its folder (`horde/`, `metro/`), its worker and its style sheet, and its own canvas.
- `web/styles/`: the window that stands first; `lying.css` moves the menus to the sides when it lies (phone on its side, computer). In a game: one thin line at the top (`.top-line`), what to do now at the bottom (`.now-line`).
- `web/js/scene.ts`: the picture, by the graphics card (the dungeons are in no sheet of the game), the appearing, what is
  seen through before the player.
- `web/js/player.ts`: the player of the game, from the Voxel Rigger. `web/js/controls.ts`: keys and fingers.
- `web/js/behind.ts`: the camera behind the player of the 3D games. Their places are packed with all their faces (`Wanted.whole`). How high and how far that camera is never change by themselves, only by a hand in the middle of the window, and are kept (`Sight`); `web/js/finish.ts` softens its edges and adds the soft shadows (a switch in the settings); what comes between is seen through (`FRAGMENT` in scene.ts). `web/js/shared/facing.ts`: where the right of the screen is on the ground, for the signs.
- 3D games (camera behind the player, to be reused by the next mini-games): `web/js/shared/third.ts` holds `THIRD_SCALE` (0.9: the hero and the beasts drawn smaller, their speeds, collision radius and blow reach multiplied by it, the arena's `scale`) and the `ThirdAction` interface: a game only gives the icon, the label, `can()` (can the action be done now; the button looks off when not) and `act()`, and sets `third.action` while it is played. The camera, the zoom, the drag on the button and the tap rule stay in scene.ts and ui.ts. Wired: « Livraison chrono » (the button takes, leaves or mends, `Round` takes `scale`), the dungeon and the fire (`Input.view`: the jet goes where the camera looks; water is held through `ThirdAction.hold`) and the feast (nothing to press, as in 2D: the button only turns the view; `Parade` takes `scale`).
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
- `web/js/decks/`: the decks and the arenas. `decks.ts` the 36 decks, `effects.ts` and `ruled.ts` what a block does, `signs.ts` the one table of signs and colours,
  `fill.ts`, `ground.ts`, `needs.ts`, `marks.ts` how an arena is dealt, grown (in `arenaWorker.ts`) and judged; `keep.ts` a played arena kept in the browser (the last 6, about 7 MB each), read the next time; `shots.ts` the picture of a block, `life.ts` strollers, flag and fireworks;
  `mine.ts` (screen A), `choose.ts` (screen B), `build.ts` with `panel.ts` (screen C), `hand.ts` its rules.
- `web/js/grand/`: « La Grande Arène ». Rules, pure: `contest.ts` the conductor that runs the classes of the five games, `ground.ts` and `plan.ts` what
  stands where, `setup.ts`, `steps.ts`, `night.ts` how it grows, `links.ts`, `goals.ts`, `button.ts`, `limits.ts`. Page: `view.ts` the pictures of the games
  in one set of cubes and one light (`light.ts`), `pose.ts`, `panel.ts` what lies over it, `ending.ts` its card.
- `web/img/`: the pictures of the places, written by `agent-tools/dungeon/demoPictures.ts`.

- `web/js/growths.ts`: how far each kind of place grows by size (`STEPS`), and how the seed turns and mixes its steps.
- `web/js/meta/`: what holds the games together. `places.ts` the places in their order, `progress.ts` all that is won and its numbers,
  `badges.ts` the nine badges of a place, `tally.ts` the goals and the points of a game while it is played, `relic.ts` what is hidden, `arenas.ts` the arenas that are kept, `app.ts` the menus.
- `web/js/ui.ts` what lies over a game, `ending.ts` the card at its end, `howto.ts` how each is played, `noise.ts` the sounds and the shaking of the phone.
- `web/styles/`: `demo.css` the games, `app.css` the menus and the cards, `arena.css` the arenas, `grand.css` « La Grande Arène », `glyphs.css` the signs.
  What is pressed is at least 56 px each way and 14 px from an edge (`--top` … in `demo.css`).

## The progress

- Three goals for each place (`ASKED` in `tally.ts`; the third changes from a place to the next), a star each, that may be won in several runs.
- Each place has worlds, numbered (`worlds.ts`): a number gives the same map each time, its size (medium or large), its ground (rough or steep) and how often each building comes (`varied` in `growths.ts`). The sheet lists the worlds not won, up to the tenth one not won (never further); a tap on the title shows all of them, and the list scrolls sideways around the chosen world. What was won and lost is kept by world and by difficulty, for display. **Unlocking is once for all**: one win, on any difficulty, ground, size or view, opens the next place, the next world, and the deck, everywhere.
- Ten badges for each place (`badges.ts`): three difficulties, two grounds, two sizes, and 1, 5 and 10 worlds won. The harder holds the easier.
- Every difficulty is open from the start; « Difficile » counts half as much again (`WORTH`).
- The three best scores of each place are kept, and the best is to be beaten.
- A relic is hidden in each place, in a nook far from the gate; the gem at the right of the screen fills as one comes near. 36 to find.
- Experience (`XP`), levels, and the clothes they give (`OUTFITS`). Fifteen trophies in three steps (`TROPHIES`).
- Each day three challenges (`ASKS`), whose reward is to be taken, and a map that is the same for all, open even where the path is shut.

## « Mes belles arènes »

- The stars of a place give its deck: one star bronze, two silver, three gold (`tierOf`), won on any way. The end card says so.
- Two pages: « La Grande Arène » to play (« Arène surprise » with the decks picked, then one's own as square cells), « Mes belles arènes » to build. A surprise is kept among one's arenas once played (`meta/arenas.ts` `played`), and can be deleted. Each arena counts what was won and lost, and has a badge for each difficulty won.
- Decks: 3 or 4, all different (two of one game allowed); 18 kinds at most are dealt. Those of the Donjon and the Mission bring the own buildings of their place (`places.ts`).
- Building: « Par cartes » (three a turn, one answers what is lacking) or « À la main » (all the pieces, to the flag one plants); « Compléter au hasard » takes
  the arena up one size over what stands. 8 to 48 buildings: small, medium from 20, large from 32. Complete once all is ticked, then « Terminer ».
  An arena left half way is kept as it is. Changing an arena clears its records, after asking.
- Éclat (`shineOf`): an arena thrown at random has about half of it and three stars once in ten; 80 and more is for who builds with care.

## « La Grande Arène »

3D is a difficulty of its own there (rules of normal), open like the others. One button (`grand/button.ts`) turns the view when drawn and acts when tapped; `grand/pins.ts` shows at the edges what is off screen.

- At the top of the first page, always open. An arena is chosen, then a level; the worker grows it and is stopped. Small arenas are easy, large ones hard.
- One game, all from the first second: the games of its 3 or 4 decks, each with the twist of its deck, one hero, one life, one button, one night.
  All that happens comes from a block that was built. Things done soon one after the other add to a factor (up to ×5), the more from one game to another.
- The goals are those of the Donjon and the Mission; the other games make one stronger (`grand/gifts.ts`): shield, weapons, more life. Hearts and weapons lie at the blocks.
- One light map, one set of cubes for all. The arrows, signs and bonuses are those of the five games (`shared/guide.ts`), each in its colour and shape. The best score of each level is kept by arena; it gives experience, no stars of a place.

## The twists

Each dungeon (`beasts/twists.ts`, `catalog.ts`): the dead rise once; a horn calls the next camp; golden masks take no blow from before; bells make monsters
faster for a while; embers stay where one fell; a current runs in bands; steam jets push. Each mission (`stealth/twists.ts`, `guards.ts`): tall reeds hide;
the wind turns and carries one's scent; under the blasts of the mine nothing is heard; salt cracks under one's feet; a sandstorm cuts their sight; showers of
sparks light; a radar wave sees who moves; each thing taken rings a jar a little later. In an arena, those of its decks play.

## What changes with the age

Each place asks for another way of playing; its data name the rule, one pure file by game holds the rules.

- Donjon (`FOLK` in `catalog.ts`, `WARDS` in `hero.ts`, `GROUPS`): its own blade in place of the sword, what the shield does there (`ward`), another form of an arm that an earlier dungeon had (`forms`), other groups of monsters. `boostName` says them.
- Mission (`POSTS` in `guards.ts`, `tools.ts`): what the button throws (pebble, honey, cracker, net, sand, smoke, jammer, decoy), and the look-out (how it turns, what it does once sure).
- Livraison (`hazards.ts`): a good way to follow, puddles and planks, hearths in a row, an order worth gold, steam jets, posts to light again, patrol lights. New deliveries (`orderOf`): a round, a gathering, a choice, a fragile one.
- Fête (`rules.ts`): hide and seek, the ball, the cart, the band, the lantern, the carpets; and ways to search: a riddle, footprints, bushes that snore, hot and cold. Four kinds of grump (`GRUMPS`), gifts of its own.

All of them run in « La Grande Arène », with those of its decks.

## The sizes

`STEPS` in `growths.ts`. The seed changes the map at every start: the steps are turned, and where their order is free, mixed. The fires keep their order, for the rocket.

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
- One picture shows where to go, with one way of blue arrows on the ground. Out of sight, it stays at the edge of the screen.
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
loses half as much life again at each blow. It is won when the boss falls. A way of arrows leads to the nearest seal, then to the boss. How many beasts there are goes by the size:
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
