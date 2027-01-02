/** One step of each game that runs: the hero is written into it, with no stick, so that its own rules run. Pure. */
import type { Contest, Pressed } from "./contest.ts";
import { takes } from "./gifts.ts";
import * as links from "./links.ts";

/** Life a catch of a guard takes, and all of the life of a quarter that burns. */
const CAUGHT = 12, FLAMES = 30;

/** `was`: where the hero stood before this step; `strong`: how strong its step was. */
export function drive(c: Contest, dt: number, input: Pressed, was: { x: number; y: number }, strong: number): void {
  const { hero, awake, button } = c;
  const { x, y, z, look } = hero;

  // the monsters, and the blows of the hero
  const { arena } = c, prey = { x, y, z, vx: (x - was.x) / dt, vy: (y - was.y) / dt };
  const strikes = button.does === "strike";
  arena.prey ??= prey;
  // (3D: a blow goes to the one that is near, where the camera looks)
  const { view } = input, foe = view !== undefined && strikes ? arena.foeOf(view) : null;
  arena.hold(strikes && input.held, strikes && input.press, foe ? Math.atan2(foe.y - y, foe.x - x) : look, dt, foe);
  // (with no dungeon there is nobody to fight, but what lies about is taken all the same)
  arena.update(dt, prey), takes(c);
  const hit = arena.taken();
  if (hit) c.blow(hit);

  const { watch } = c, spy = watch.hero!;
  if (awake.mission) {
    spy.x = x, spy.y = y;
    watch.update(dt, { dx: 0, dy: 0, sneaks: false, throws: button.does === "throw" && input.press, moved: { strong, facing: view !== undefined && !strong ? view : look } });
    // (the grapnel moves the one player of all)
    if (watch.spell && watch.tool.id === "grapnel") c.hero.x = spy.x, c.hero.y = spy.y;
    // (it has just been caught)
    if (spy.struck === 0) c.hurts(CAUGHT), c.blow(spy.push);
  }

  const { blaze } = c, man = blaze.hero!;
  if (awake.fire) {
    man.x = x, man.y = y, man.life = 1, man.lives = Infinity, man.back = 0, man.fell = 99;
    const sprays = button.does === "water" && (input.held || input.press);
    blaze.update(dt, { dx: 0, dy: 0, sprays, facing: look, stays: true, view });
    const lost = 1 - man.life;
    if (lost > 0) c.hurts(lost * FLAMES);
    // a burst throws the parcels out of the arms
    if (lost > 0.3) links.drop(c);
  } else man.sprays = false;

  const { haul } = c;
  if (awake.haul) {
    const porter = haul.hero!, hands = button.does === "take" || button.does === "put" || button.does === "fix";
    porter.x = x, porter.y = y, porter.look = look;
    haul.update(dt, { dx: 0, dy: 0, held: hands && input.held, press: hands && input.press });
    porter.goes = Math.hypot(x - was.x, y - was.y) / dt;
    c.events.push(...haul.events), haul.events.length = 0;
  }

  const { parade } = c, drummer = parade.hero!;
  drummer.x = x, drummer.y = y;
  if (awake.feast) {
    parade.events.length = 0;
    parade.update(dt, { dx: 0, dy: 0, from: was });
    c.events.push(...parade.events);
  }
}
