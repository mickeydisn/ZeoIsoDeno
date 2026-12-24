/** The take-off of the iso page: when the film runs, how long it lasts, and what it draws. */
import { townView } from "../web/js/play/launch/townShot.ts";
import { assert, assertEquals } from "@std/assert";
import { CLIMB, type FilmTime, filmTime, flameAt, heightAt, puffsAt } from "../web/js/play/launch/timeline.ts";

const S = 30;

Deno.test("launch film: the countdown of the rules, then the climb on the clock, then nothing", () => {
  let was: FilmTime | null = filmTime({ t: 10 }, false, null, S, 1000);
  assertEquals(was, { u: -20, lifted: null });
  was = filmTime(undefined, true, was, S, 5000);
  assertEquals(was, { u: 0, lifted: 5000 });
  was = filmTime(undefined, true, was, S, 8000);
  assertEquals(was?.u, 3);
  assertEquals(filmTime(undefined, true, was, S, 5000 + CLIMB * 1000), null);
  // a page back from hidden long after: over at once, nothing waits
  assertEquals(filmTime(undefined, true, was, S, 9e6), null);
});

Deno.test("launch film: a game opened already ended, or left in its countdown, shows nothing", () => {
  assertEquals(filmTime(undefined, true, null, S, 0), null);
  assertEquals(filmTime(undefined, false, { u: -12, lifted: null }, S, 0), null);
});

Deno.test("launch film: the rocket stands, then leaves; smoke grows and stays bounded", () => {
  assertEquals(heightAt(-5, 500), 0);
  assert(heightAt(CLIMB / 2, 500) < 250, "slow off the pad");
  assertEquals(heightAt(CLIMB, 500), 500);
  assertEquals(flameAt(-10), 0);
  assertEquals(flameAt(1), 1);
  assertEquals(puffsAt(-20, 500), []);
  for (let u = -8; u < CLIMB; u += 0.37) {
    const puffs = puffsAt(u, 500);
    assert(puffs.length <= 250, `${puffs.length} puffs`);
    for (const p of puffs) assert(p.r >= 0 && Number.isFinite(p.x + p.y + p.r), JSON.stringify(p));
  }
  // one cloud: low over the ground before the lift, then a column without a gap behind the rocket
  assert(puffsAt(-1, 500).every((p) => p.y > -90 && p.y < 90));
  const column = puffsAt(6, 500).filter((p) => !p.ahead && p.y < -30).sort((a, b) => a.y - b.y);
  assert(column.length > 8);
  for (let i = 1; i < column.length; i++) assert(column[i].y - column[i - 1].y < column[i].r + column[i - 1].r, `gap at ${column[i].y}`);
});

Deno.test("the picture of the town looks at its middle, and a lone mine far away does not shrink it", () => {
  const at = (x: number, y: number) => ({ x, y, built: true }) as never;
  const town = [at(0, 0), at(10, 0), at(0, 10), at(10, 10)];
  const near = townView({ placed: town }, { w: 1600, h: 900 }), far = townView({ placed: [...town, at(400, 400)] }, { w: 1600, h: 900 });
  assert(near.zoom >= 0.4 && near.zoom <= 1.1 && Math.abs(near.x - 6) < 3, JSON.stringify(near));
  assert(Math.abs(far.zoom - near.zoom) < 0.05, `${far.zoom} against ${near.zoom}`);
});
