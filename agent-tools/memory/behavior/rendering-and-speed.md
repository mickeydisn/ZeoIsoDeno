# Rendering, night and speed

## Measuring (12-30, smooth walking work)
1. Mean fps hides jerks: look at the gaps between pictures (p95, count over 25 ms) and at the change of
   step from one picture to the next.
2. Measure page and worker apart: a worker on time still jerks if the page sends the camera late.
3. Results vary with machine load: repeat, compare before and after in the same minute.
4. A trial draws a save on the default land, not its own: compare with and without your change.
5. Measure before rewriting: several guesses were wrong (a 120 ms freeze was the measuring tool; a
   one-line string-key fix beat a rewrite in numbers).
6. For speed work on rules or generators, compare a hash or the plan of the final state: results must not
   change.

## How the picture is built
- In light, medium and pixel art the picture is made of large px then slid by screen px. Anything snapped
  to large px beside it trembles; the player is laid apart (`slip.ts`).
- Camera and player are sent with their time and drawn about one picture later, between two known places
  (`glide.ts`).
- Long page work (rules tick, to-do line) goes after the picture is sent, one per frame (`turns.ts`).
- A cache keyed on an object remade each tick never hits: check that caches hit.
- Spread heavy recomputes over several frames (12-29: a colour table froze 33 ms every 3 s at dusk).
- Lights and shadows are fixed to the world, not the screen, or they shake at each step.
- Light and shadow masks: half size, empty borders cut, identical ones stored once. After redrawing
  buildings run `deno task lights`.
- A kit whose JSON is rewritten with the same content is not redrawn by the server: POST
  `/api/config/build` with `{key, force:true}` (about 4 s each). A change of kit code also needs it.

## Looks the owner wants
- Stepped, dithered light fading to nothing; no visible circle or hard edge, also seen from far.
- Warm fronts against the light, darker night, more contrast.
- Grass like a soft carpet, not waves or stripes; crushed grass bends around the foot, no straight trail.
- Selection highlight on the ground only, light.
- Tree shadows follow the real shape, not a blob.
- Effects and shadows in every graphics version, not only pixel art.
- Calm from far: no flicker (lines drawn flat at eye height flicker less than lines hugging the ground).
- The game stays light on an idle view, a hidden tab and at launch.

## Dropped
Water reflections (not needed), pixel-art clouds (blotchy with few colours), rotating the whole map in
numbers for speed.
