# « Les Mauvais Coups », second version: the raid

The first version was tried: slow, too easy or too hard, not very interesting. Its loop (talk to the fence, take one job, walk
there, walk back) is dropped. No more quests to fetch, no menu that stops the game in the middle.

## One sentence
Rob the town: everything worth something can be taken at once, the more you carry the slower and the more hunted you are, put it
away in time, grow stronger, then break the great vault and leave.

## The loop (30 seconds, again and again)
See a target (its value floats over it) → get to it unseen → act with a short gesture of skill → bag heavier, combo up, the law
a bit warmer → take one more, or go put it away? → put away: money is safe, the meter of the next power fills.

## Targets (all open from the first second, shown on the ground, value over them)
From the blocks built, one gesture per kind of deck:
- **Passersby**: pickpocket: walk close behind, one tap (2 to 4 s of work, not more). Small.
- **Homes (Fête)**: burgle through the door: short ring; someone may be home (seen at the window).
- **Posts (Mission)**: a safe in a watched yard: **lock game**, a needle turns, tap in the green (3 taps). Big.
- **Stores and workshops (Livraison)**: a crate: heavy, big money, slows until put away.
- **Lairs (Donjon)**: a gang's loot, two thugs: knock them out from behind, or lure them away. Very big.
- **Burn (Incendie)**: light it: gives nothing but draws every gendarme near to it for a while. A tool of the map.
Targets refill after a while elsewhere, so the town is never empty. Always something within a few seconds of walking.

## Moving: brisk
Walk faster than before (at least like the other games of the demo), run faster still (noisy). A **dash** with a few seconds of
recharge. No long empty walks: several **hiding stashes** (put money away) spread over the town, not one hideout far away.

## The law: readable and fair
- Sight cones; a gauge fills over whoever sees you doing wrong (about 1 s before it counts): time to step out.
- Wanted 0 to 5 (red képis). It grows with each crime seen, and the number and speed of gendarmes grow with it, step by step.
- **There is always a way out**: break sight 2 s → they search where you were; enter a hiding place → wanted falls fast; dash;
  smoke. Gendarmes are slower than running, faster than walking with a full bag.
- Caught: the bag is lost, back at a stash, 3 lives (4 easy, 2 hard).
- Calm between storms: at wanted 0 the town is quiet and one can look and plan.

## Growing (what makes one go on)
- Each time the money put away passes a step (5 or 6 steps in a night), **pick 1 of 3 powers** (one tap, short words): bigger
  bag, silent run, quicker locks, wider green, two dashes, smoke bombs, sling, gendarme coat, see through walls the gendarmes,
  crates weigh less, passersby never notice, etc. Thrown from the seed, stackable where it makes sense.
- **Combo**: each take not seen raises the multiplier (x1 to x3); being seen resets it. Carried money at risk also multiplies
  when put away: big bag = big bonus.
- **Three dares** shown from the start (examples: 3 safes unseen, a lair without being seen, put away 500 at once): a star and
  money each, done in any order.

## The end
At the money goal (bar at the top) the **great vault** opens (the block farthest from the start): guards, lock game of 5 taps,
then carry it to any stash: that wins. Stars: won, two dares or more, no arrest. About 6 to 8 minutes. No clock.

## What is kept
Same arenas, same levels (easy, normal, hard, 3D = normal rules, camera behind, `shared/third.ts`), same menus, same best score
and stars (`cityNight`), same look. One action button; 3D: drag turns, tap acts.

## Third pass, after the raid was tried
The person said: burglary too easy; few who can spot you, or one does not get far enough to see it grow; steps far too long
(a night would take 20 minutes); repetitive; the risk is not felt; the cover given by passersby is not seen; not enough
passersby; no places where people gather with hard but possible jobs; no different kinds of hunters.

- **Much shorter**: steps of power far closer (the first after 2 or 3 takes), the vault within reach: a person wins in 6 to 8
  minutes (the simulated player, much quicker than a person, in about 3).
- **A burglary is a place, not one tap**: several things to take around one building (window, till, cellar, shed, safe), each
  worth more and more watched than the one before; leave when one likes with what one has; emptying it all pays a bonus.
  Watchers there: at the window, a dog, a watchman on a round; more of them as the night goes.
- **Risk one can see**: each target says its danger (who watches it); the bag, the multiplier and what would be lost on arrest
  are shown large; the pressure rises fast enough to be felt in the first two minutes.
- **Crowds**: many more passersby; gathering places (market, square, tavern door) with a crowd. **In a crowd one is covered**:
  clearly shown (the hero's look, a sign, gauges stop), and it breaks a chase. But a commotion (running, striking) there is
  seen by all.
- **Hard jobs in the crowds**: rich marks with bodyguards, the market till, a showcase watched from two sides: much money,
  hard but always possible, with a readable way to do it.
- **Kinds of hunters**, each with its own look and counter, coming one after the other: gendarme (walks, sees far), runner
  (fast, soon out of breath), dog (smells through hiding, fooled by crowd or lure), sentinel (stands, turns, long cone),
  plain clothes (looks like a passerby until close, marked once seen).

## Fourth pass: one thing after another, a clean screen
The person said: a bit better, with good crowds; but far too much on screen and too many things at once, everything blinks,
confusing at the start, no progression is felt, the line under the screen takes too much room when the phone lies.
This replaces « all targets open from the first second ».

- **Ranks**, five, climbed by money put away (the same steps as the powers). Only what the rank has opened is in the town and on
  the screen; a new rank brings **one or two new things**, announced once, shortly:
  1. Chapardeur: pockets, windows; one or two gendarmes.
  2. Monte-en-l'air: whole houses, crowds as cover, the dog.
  3. Perceur: safes (lock game), crates, the runner.
  4. Gros bonnet: lairs, hard jobs in the crowds with bodyguards, sentinel.
  5. Le Grand Coup: the vault, plain clothes.
  Early things are simple and little watched; later ones pay far more and are harder. Old ones stay but are fewer.
- **Progress shown**: at the top the rank, its bar to the next, and what it will open.
- **Quiet screen**: nothing blinks but what calls now (being seen, the vault). Value, danger and name only on the target one is
  near or follows; the others are a small still sign. Few at a time (about 6 to 10 targets alive, by rank). Dares shown when
  asked.
- **No long line under the screen**: what a press would do is on the action button (icon, two words); messages are short, small,
  one at a time, gone in 2 s, and never cover the middle. Upright and lying.
- **The notebook** (one button): the town waits; the kinds of jobs opened, each with what it pays and risks, a switch to show or
  hide it on the map, and « suivre » (the arrow leads to the nearest of that kind); the dares; what the next rank opens. The
  choice is kept.

## Fifth pass: tension, and passersby who matter
The person said: a bit better; one does not see the passersby's zones of sight (nor them switched off and on); one does not
see what a suspicious inhabitant does; the game lacks tension.

- **Passersby's sight is seen**: a small soft cone on those near the hero (not the whole town), pale when calm, orange when
  they doubt, red when they saw. A button (eye) switches the zones of sight off and on, all of them; the choice is kept and the
  change is plain to see.
- **A suspicious inhabitant acts**, and one sees each step: stops and stares (?), then shouts (a ring of noise: others turn),
  then runs to fetch a gendarme (a mark on them and off screen). One has a few seconds: get away, mix in a crowd, or stop them
  (which is seen too). A gendarme fetched comes to the spot and searches.
- **Tension of the quarter**, one gauge: calm, wary, alert, manhunt. It rises with what people see and with shouts, falls
  slowly when nothing happens, faster hidden or far. Each step is felt: wary = passersby see farther; alert = more patrols,
  they converge on the last place; manhunt = runners and dogs, some stashes watched, shutters on windows. The more tension, the
  more a take pays (x1.25, x1.5, x2): staying is a choice.
- **Felt without clutter**: the edge of the screen reddens with the step, a heartbeat that quickens with tension and when a
  gauge fills, a short sharp sound when seen. One message at each change of step.
