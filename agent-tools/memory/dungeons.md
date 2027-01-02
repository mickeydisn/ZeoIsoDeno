# Dungeons, outposts, demo games

Places outside the town, and small phone games published from them (`apps/demo-dungeon`, GitHub Pages).
Outposts ages 2 to 7; dungeons are tile-cut ruins grown like quarters. Tuning: `apps/demo-dungeon/web/js/stealth/`
(`guards.ts`, `lines.ts`). Boards: [make-pictures](../skills/make-pictures.md). Looks: [drawings](drawings.md).
How to change, show and publish the demo: [demo-dungeon](../skills/demo-dungeon.md).

- Decisions: patrols on fixed 90-degree routes so they can be learned; solid beams at eye height; fewer,
  slightly slower guards.
- Refused: turn-based combat, hide and seek, rooftop run, cat and painting games.
- Factory game (2027-01-01): « La Fonderie », one of the four games played in an arena, `web/js/foundry/`. Built from what the game has (arenas, items,
  buildings), never a separate empty game. Only linking buildings was refused as dull; the owner then asked for parcels to unwrap,
  repack, paint, stamp, ribbon and recycle (shapez), on coaster tracks that excite them (slide, launcher, trampoline, loop), three
  things in and one out, a view from above to place finely, and easy placing. Large arenas only. Balance (pep, stars) untuned.
  Words of the owner: the stations are the buildings, there already (where things start and end); what one builds is the track, and
  the machines are pieces of it (wash, join two things, unwrap = split in two, pack, paint...). Menu of pieces at the left, at the
  right « Construire », « Démolir » and a cross lying flat; the cross turns and moves, it never builds. A piece is a slope (up, level, down) put together
  with a way (left, right, long left, long right, ahead), never a grid of all the shapes. Above them, always in sight: all off,
  explain, done; « explain » shows the recipe step by step in place of the pieces. Machines and tricks: a list with names, only
  those unlocked. What is chosen stands in a clear cube, ways in (blue), ways out (orange), ends possible (green) too.
  He wants falls and fun, and the sums of RollerCoaster Tycoon once a track is done: speed, gravity, side and down force, drops
  (`ride.ts`, shown on linking). Thrill pays for each parcel; too strong halves it. A piece that cannot be laid says why in the list. It must look like a coaster: few wagons far apart, rails on sleepers, speed from
  the height lost (`speed.ts`), curves that climb and dive. Figures are to the scale of the wagon: 2 to 5 tiles long (`figure.ts`); two loops, one for a fall of 8 levels, one for 12.
  Every piece meets the next smoothly, slope and lean (a test throws dice over all pairs). On the screen: « voie », never « tapis »; nothing moves under the
  thumb; the button names what is left to do; the price is on « Construire ». A climb has a
  chain or none; where a wagon has not the speed it stops, rolls back, and nothing is delivered. Clear cubes stay small. No limit of length: a budget instead (`money.ts`), fed by what is made. Orders in
  signs, not words. Pause button as in the other games, and a button that hides every control to look at the works.
  Controls: refused are small marks to hit and a tap on a far tile that draws the way. Wanted: played sideways; one cursor on a tile,
  one cross to walk the grid and to drive a track forward and back, choosing the way or the piece (RollerCoaster Tycoon, OpenTTD);
  buildings are touched directly; start screens the same as the other games (title, « Construction… », « C’est parti »).
  Then (same day): one chain of up to 8 orders (entry gate, water to wash, products taken again, exit gate); a door may ask
  Frisson (min), Force and Nausée (max), Pep (min), shown green or red; 2 stars; a cut line is alerted in the list and on the map;
  the panel shut leaves nothing chosen.
- Open (2026-12-30): fights lack a defence, a goal on the map and a reward; feel and difficulty not judged by a
  person; whether to rework the city game.
- Nothing in the middle of the screen while playing (2027-01-01): what is said goes in one thin band under the top
  (lying phone, « Sept âges » and metro: bottom edge), one thing at a time; measure `audit/run.ts --only=centre`.
  Left on purpose: marks drawn on things of the world (turrets, factory ports) and the factory's command desk upright.
- Unlocking once for all (2027-01-01, owner): one win on any difficulty, ground, size or view opens the deck, the next
  place, the next world and every level, everywhere. Never add a lock by difficulty or ground again; the setup stays free
  to choose. Badges and records still tell the ways apart.
