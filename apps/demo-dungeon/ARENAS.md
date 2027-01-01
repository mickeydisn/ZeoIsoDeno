# Decks, « Ma belle arène », « La Grande Arène »

The design of the decks and the arenas. The five action games win decks; decks build arenas; arenas are played in the last game, which mixes the five.
The shared shapes are in `web/js/decks/types.ts`: change them only if there is no other way, and say so.

## 1. Decks

- One deck for each place of the five action games (`DeckId` = its `PlaceId`): 36. A deck has a game, an age, about 8 pieces, and one **twist**: the mechanic of its place.
- A deck grows with the stars of its place: 0 star shut, 1 star `bronze` (the 4 basic pieces), 2 stars `silver` (all but the landmark), 3 stars `gold` (the landmark too, a gold card).
  **A star won once counts for good**, whatever the difficulty, the ground, the size or the view it was won on: no deck is shut by level or by ground.
  An arena has its ground and its largest size from the start, chosen before the decks; the difficulty is chosen each time it is played, among all of them. It is open once its decks have the stars its blocks ask for (`rights.ts`). The arenas that are thrown (of the day, surprise) take only decks one has; with decks of fewer than three games there are none, and the surprise sheet says which games to win first.
  No deck is given: each is won alone, in its own game, where one learns its mechanic. An arena needs 3 decks, of any games (the same game may come twice, two different decks of it).
- Each piece has a **role**, what it is for in the last game:
  `lair` (Donjon: monsters come from there), `post` (Mission: guards and a thing to take), `burn` (Incendie), `work` and `store` (Livraison), `home` (Fête), `decor`, `landmark`.
- Pieces are kinds of the quarters of the game (`grow/quarters/*.json`), drawn by its own kits; those of the Donjon and Mission decks are the own buildings of that dungeon or outpost (`decks/places.ts`). Two decks that may be together never use one name for two drawings.

## 2. « Mes belles arènes » (where arenas are built)

1. **The decks**: 3 or 4 different decks, of any games; two decks of one game are allowed, but never the same deck twice. Memory: never more than 18 kinds in an arena: 3 decks give 6 pieces each, 4 decks give 4 each, thrown by the seed ("Autres pièces" throws again), always with the pieces the deck cannot do without (`needs`). A surprise (thrown) takes half of the pieces of each deck, round up, its needs first, drawn by its seed; its goals are halved too (guests per home, the nests, guards, things to take, parcels, orders, fires, nooks; `grand/limits.ts`), and its night is half as long (`grand/contest.ts`).
2. **The ground**, three ways, that may be mixed at any time:
   - « Compléter au hasard »: one button; the arena goes up one size (petite, moyenne, grande), over all that stands already, and is complete. It is the only « au hasard » of the page: no size is asked anywhere;
   - « Par cartes »: three cards a turn, a touch builds the block where it fits best;
   - « À la main »: the flag, the centre of gravity of the town: a touch on the ground plants it, and the blocks one chooses gather about it, as near as there is room, until it is moved. So one draws the arena one wants: a quarter of monsters here, the homes there. If a block lands more than 6 tiles off, say so.
   Signs over the ground show what comes from where (monsters, boss, guests, hiding places, fires, guards, things to take, parcels, water, care): one sees the game while one builds it. A switch hides them.
   One step back takes the last block away, or all of the last throw.
   Streets come by themselves: each block brings its own, wide ones and small squares among them; the blocks of a dungeon stand far apart, those of a mission close together (`SPREAD`).
   At the top: how large it is (`SIZES_AT`: 8, 20 and 32 buildings, 48 at most; the size is what was put there), and for each game what one will meet: monsters, guards, fires, guests, orders (`grand/counts.ts`).
3. **Complete** when it is coherent (part 3), shown as a list with ticks, with a square and a way from the gate to all. Only a complete arena can be played.
4. **Éclat** (0 to 100): variety, good neighbours, landmarks, a balance of the decks, decor. It gives 1 to 3 stars (45, 70), and a factor of 1 to 2 on all points won there: the most beautiful arenas pay the most. An arena thrown at random is about 45, one in ten has 3 stars.
5. **Saved** as `ArenaSave` (seed, decks, pieces, blocks in their order with the tile asked for): never the mesh. The same save always grows the same arena. At most 24, with a small photograph. The player finds them again in « Mes belles arènes »: a new one, play, change, rename, delete.

## 3. What a block does

The heart of it: **nothing of the last game is thrown at random over the map. All that happens comes from a block that was built, and happens at that block.**
Each piece has effects (`does`, `Effect` in `decks/types.ts`), read as far as they can be in the rules of the game (iso-config/game-rules, as `town/book.ts` reads them): its beds, its recipe, its bonus, its role.

| What the rules say of the block | What it does in the arena |
|---|---|
| beds (homes) | so many `guests` sleep there, to be woken and led to the square; and `spark`: the more beds, the sooner a fire starts there |
| a recipe (workshops) | `makes`: orders are for its real goods, in and out; what works with fire (forge, kiln, boiler, glass) is a `spark` too |
| storage (stores) | `keeps`: parcels start there; `loot`: a thing to take for the mission |
| a bonus (knowledge, monuments) | `helps`: its bonus for the hero when one stands by it or once its trial is done (quicker, stronger, more water, more time) |
| decor (things, stones, statues, gardens) | `spawn`: monsters come from there, of the dungeon of the deck; or `hides`: shy guests hide there. Which one: by its deck |
| a place of rest, a well, a court | `water`, `heals`: one fills up there, and a heart lies there |
| posts | `guard`: guards of the people of the deck, whose round goes about the block and its neighbours |
| a landmark | `boss` for a Donjon deck; else a great `helps` or a great `loot` |

- A deck of the Donjon turns decor and centres of interest into places monsters come from; a deck of the Mission gives guards, and things to take, tied to its blocks; a deck of the Fête hides people behind its decor and its homes; and so on. Decks mix: monsters come out of the statues beside which guests hide and the loot lies.
- The card of a block says what it does, with signs and numbers ("4 invités, 1 risque de feu"). So one builds one's own game: more beds, more guests and more fires.
- **A coherent arena** (`needsOf`): each danger has its answer (fires: water in reach; monsters: a place that heals; guests: a square; loot: a guard; parcels: a place to bring them), each game of the decks has enough to do and not too much, and the dangers are not all in one corner. The page shows danger against reward.

## 4. « La Grande Arène » (the last game)

- Two pages, each with its button on the first page. « La Grande Arène » only plays: a first button « Arène surprise » opens a sheet where one picks the decks (up to four, several of one game allowed; none picked = all at random, fewer than three = completed at random), at the difficulty chosen there (`decks/daily.ts`), then one grid of one's saved arenas as square cells (decks, difficulties, trophy of the games won). The surprises are saved among them once played (one per surprise, the oldest thrown makes room). « Mes belles arènes » builds, in three parts: « Mes decks » (all of them, game by game, with their stars), « Nouvelle arène », and one's own. No deck is lent. The difficulty is chosen in the surprise sheet. With « Tout débloquer » on, it is thrown from all the decks; the switch changes those of the day at once, and each side keeps its own three with their scores. One sheet for an arena: what is there and the three levels; delete (pressed twice) in « La Grande Arène », and also change, rename in « Mes belles arènes ».
- Best scores are kept for each arena.
- **One game, not a row of games. No rounds, no phases, but not all at once** (`grand/pace.ts`). From the first second: the things to take, the hidden guests, the look-outs, the vault, what helps, one band of monsters (nearest nest) and one guard. All else arrives one at a time, from the seed: bands, homes whose people come out, orders, fires, guards, and the boss after three quarters of them; two of one kind not in a row when it can be helped. The next comes 4 s in, then when nothing is open or the last one is done (at least 6 s apart), else when due (all due by 60 % of the night), 3 open at most unless late by a tenth of the night. A message and the arrow show it for 4 s. What has not come counts as not done. The games that are there are those of the decks of the arena (3 or 4), each with the twist of its deck; two decks of one game share its one night, and all their blocks count. Each game's share of work (`grand/limits.ts`, `byDecks`) is multiplied by its number of decks in the arena (the caps: nests, guards, look-outs, things to take, guests, shy ones, orders, fires and burns); the map still holds only what its blocks can, so two decks give about 1.2 to 1.5 times the work, not always twice. One deck: unchanged. The second deck's twist is not applied (each game has one twist in its code).
- **One night**: one clock for all, 5 to 7 minutes by what was built. Goals for each deck, all shown from the start with their totals, done in any order.
- **Goals and helps** (`grand/goals.ts`, `grand/gifts.ts`): the goals are those of the Donjon and the Mission: clean the nests, bring down the boss, take the things. The other games make one stronger: a fire put out gives a shield, an order a weapon (speed when there is no dungeon), each four guests more life for the whole night. With no Donjon deck those games are goals too, and help all the same.
- **The great vault** (`grand/vault.ts`), in an arena with no Donjon: it is there what the boss and the monsters are elsewhere. Without it a small arena was over in 80 s. It stands from the first second at a block far from the gate (the guard with its key too), with one lock for each game, opened in any order and each by another gesture:
  - Mission: snatch the key from one guard (not while it is after you), bring it;
  - Livraison: the first order done is paid with a lever, bring it;
  - Fête: once a third of the guests (6 at most) are at the square they tell the password: three coloured slabs to step on in order, a wrong one and all is to do again;
  - Incendie: the lock is red hot, water cools it, it heats up again when one leaves.
  All open, its treasure comes out (and sets the nearest house alight). By the seed it is heavy and carried, or it runs and is to be caught twice, sooner out of breath each time. It goes to the square, or to the gate when there is no feast or the square is next door; guards come after who has it, guests in the line help to carry it, a blow makes it fall. The night is 45 s longer. The vault and the four games are all goals there.
- **What lies at the blocks**: hearts at the places of rest, speed and strength at the blocks with that bonus, weapons near the gate and at the stores and workshops. A weapon is kept until another is taken; hearts come back. A Donjon deck always has its boss: at its landmark, else at the farthest nest.
- **One sees what to do**: before the night a card with the goals and the helps; at the top a button for each, with its count and what it gives (a press leads there); one line that says what to do now and how far; a way of arrows and a sign over it on the map. With little life, the arrow leads to a heart. While one goes to take a thing, monsters attack, a house catches fire on the way and three guests follow behind.
- **It grows by itself**, by what is done and not by a timetable: a woken house makes noise and draws monsters; a thing taken puts the guards on the alert; an order done starts a workshop, and its sparks; monsters come again from a decor until it is cleansed.
- **Won** when all the goals (not the helps) are done, or at dawn with at least half of each; what is over at dawn counts. **Lost** when life is at zero (or when more than half of the houses burnt).
- **One hero**: one position, one life, one button. The conductor moves the hero, then gives its position to each game, so the real rules of the games run, not copies.
- **The button does what is of use where one stands**: take or leave a parcel, else spray a flame in reach, else throw the tool of the mission when a guard or a look-out is near and no monster is, else strike. The other one dodges.
- **The chain**: each thing done within some seconds of the last adds to the factor (up to 5), two if it is of another game: to mix pays.
- **Links** between the games:
  1. water puts out monsters that burn and slows the others;
  2. a monster that falls near a house may set it alight, one of fire always does;
  3. guards and monsters see each other: led to one another, they fight;
  4. guests in the line scare small monsters away, but a big one cuts the line;
  5. (left out: a lamp whose house burnt would not be seen enough);
  6. smoke hides the hero from the guards;
  7. parcels in the arms are dropped by a blow, not lost;
  8. guests brought to the square throw buckets: fires near it go out by themselves;
  9. a block that burns down does no more what it did: no more monsters from that decor, but no more guests, goods or loot either.
- **Causes one can see**: what happens has a reason on the map. Guests hide because monsters are near their home, and come out once these are beaten; a house burns because a monster of fire went by or a workshop was at work.
- **Never a mess**: at most 3 things ask for the hero at the same time near it; at most 10 to 14 monsters and 2 or 3 fires awake at once, by the size (`grand/limits.ts`); one large way of arrows, to the goal chosen, else to the nearest, kept until another is clearly nearer; the other games only have a small sign when near; each game keeps its own colour and sign everywhere (card, ground, list of goals). When there is too much, what is far waits.
- **Learnt alone, known again there** (`shared/guide.ts`): the arrows (a shape and a colour for each game), the signs, the rings and the bonuses are the same in the five games and in the arena. A new one goes in both.
- **Room to play**: when it is played, an arena is drawn with its blocks farther apart than when it was built (`ROOMY` in `decks/ground.ts`), with wider ways; the same blocks, the same effects.
- **Never a wait**: the fewer goals are left, the sooner their next fire or band comes when nothing goes on (10 s with two goals left, 3 s with one: `hurries` in `grand/night.ts`); with only the fires left, the arrow leads to the next one before it starts.
- **What the decks bring** (README « What changes with the age »): the blade, shield and arms of the dungeon; the tool and the look-outs of the mission (`LIMITS.outs`, at its posts); what lies in the way of the deliveries, laid for the order one is at (`leads` in `grand/night.ts`; kept warm, by the good way or in the right order it pays half as much again), and orders that go to two stores where the map has rounds; the rules of the feast, whose bonuses are points of the night, and whose cart gives a heart, a shield, then speed. Left out: the choice between two offers and fragile parcels.
- **Points** = the points of all that is done x the chain x éclat x the level. Best score by arena and level; experience as for a game, no stars of a place.

## 5. From the decks to the games: one thread (2027-01-01)

1. **Five games win decks**: Donjon, Mission, Panique incendie, Livraison chrono, La grande fête.
2. **Each building of a deck carries a thing of the documentation** (weapon, monster, tool, bonus, rule…): `items/items.ts`. The rule of the place is on a building that is always dealt.
3. **Decks build arenas**, in « Mes belles arènes »: « Mes decks », then « Documentation », then « Nouvelle arène » and « Arène surprise », then one's arenas.
4. **Four games are played in an arena**: La Grande Arène, Les Mauvais Coups, La Fonderie, Sept âges. One picks the game on the sheet of the arena. Each arena keeps, for each game, the sites won and the best score; the card of a game counts the arenas and the sites won (`meta/won.ts`).

- **La Grande Arène** has exactly the things of the buildings that stand (`grand/finds.ts`), under the same names and with the same effects. Always there, whatever was built: the first sword, two weapons to fall back on, the hunters, the guards. Not there, as they make no sense in it: the bell of the belfry, « Seconde chance », the three later tools of the Mission, and the sword and ward of a second Donjon deck.
- **Les Mauvais Coups, Sept âges**: a bonus is the very same thing, or a variant; it is there only if a building carries one of the things that open it (`items/links.ts`). Five tricks of the thief have no source and are always there (`CITY_BASE`). In Sept âges a thing also gives by its sort (`HORDE_KINDS`), so that each building brings something.
- **La Fonderie**: its machines are not shut by the decks, or some orders could not be made; each comes with the first order that asks for it. Every arena plays the same chain of orders (up to 8, by its size), on a map and with things given by its seed and its buildings. « Dernier métro » has no arena: it is played without one. On the first page only the five games, « Mes belles arènes » and La Grande Arène; the others are on the tab « Autres jeux », where new ones go.
- **Views**: Les Mauvais Coups is always in 3D. Sept âges is from above or in 3D, at any level (`SideHost.third`); the best score is that of the level, in both views.
- **One look**: a thing is drawn only by `items/view.ts` (badge, card, short message when one gets it), in the menus, the documentation and the games.
- **The documentation** (`docs/album.ts`, `docs/page.ts`) is read by deck, by family, or by game of the arenas, with a search; the sheet of a thing says first which of one's arenas have it (a press opens the arena, the game chosen), else how to get one (build with a won deck, or win the deck), then which buildings carry it and what it opens (`docs/yours.ts`). Winning a deck and playing with a thing are never called the same.
- To add a thing or a building: `tests/items_test.ts` fails as long as a building carries nothing or a link names a thing that does not exist.

## 6. Rules for all of it

- Pure rules apart from drawing, tested without a browser. The same seed gives the same thing.
- One mesh, one worker, one set of kits at a time; what was shown before is freed.
- Texts of the page in French, simple words, « tu ». Buttons at least 56 px. The looks of the menus that are there.
- Nothing in `libs/`, `iso-config/` or `iso-saves/` is changed.
