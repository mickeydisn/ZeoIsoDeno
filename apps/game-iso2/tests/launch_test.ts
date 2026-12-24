/** The take-off of the iso page: when the film runs, how long it lasts, and what it draws. */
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
    assert(puffs.length <= 80, `${puffs.length} puffs`);
    for (const p of puffs) assert(p.r > 0 && p.alpha >= 0 && p.alpha <= 1 && Number.isFinite(p.x + p.y), JSON.stringify(p));
  }
  assert(puffsAt(3, 500).some((p) => p.y < -20), "a trail rises with the rocket");
});
