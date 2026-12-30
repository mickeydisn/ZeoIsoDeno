import { assert, assertEquals } from "jsr:@std/assert";
import { clockOf, clockText, lightHour, regrowFactor, sunText, sunTimes } from "../day/clock.ts";
import { DEFAULT_SETTINGS } from "../rules.ts";
import { parse } from "../saves/save.ts";

const c = DEFAULT_SETTINGS;
const day = c.dayMinutes * 60;

Deno.test("clock: a new game starts in March at 9 h; one hour of the game is one real minute", () => {
  const k = clockOf(0, c);
  assertEquals([k.hour, k.month, k.season], [9, 2, 0]);
  assertEquals(Math.round(clockOf(60, c).hour * 100) / 100, 10);
});

Deno.test("clock: a month a day, a season three months, the year turns in January", () => {
  assertEquals([clockOf(day * 3, c).month, clockOf(day * 3, c).season], [5, 1]);
  assertEquals([clockOf(day * 9, c).month, clockOf(day * 9, c).season], [11, 3]);
  assertEquals([clockOf(day * 10, c).month, clockOf(day * 10, c).year], [0, 1]);
  assertEquals(clockOf(day * 12, c).season, 0);
});

Deno.test("clock: the sun follows the month, without a step from one day to the next", () => {
  assertEquals(sunTimes(5.5), { rise: 6, set: 22 });
  assertEquals(sunTimes(11.5), { rise: 8.5, set: 17.25 });
  assertEquals(sunTimes(2.5), { rise: 7, set: 19 });
  for (let at = 0; at < 12; at += 0.01) {
    const a = sunTimes(at), b = sunTimes(at + 0.01);
    assert(Math.abs(a.rise - b.rise) < 0.02 && Math.abs(a.set - b.set) < 0.02);
  }
});

Deno.test("clock: the light is night, then dawn until sunrise, dusk from sunset", () => {
  assertEquals(lightHour(7.75, 8.5, 17.25), 4.8);
  assertEquals(lightHour(8.5, 8.5, 17.25), 6.6);
  assertEquals(lightHour(17.25, 8.5, 17.25), 19.2);
  assertEquals(lightHour(18, 8.5, 17.25), 22);
});

Deno.test("clock: plants grow back slower in winter only; the texts are French", () => {
  assertEquals(regrowFactor(0, c), 1);
  assertEquals(regrowFactor(day * 9, c), c.winterRegrow);
  assertEquals(clockText(clockOf(0, c), c), "9 h 00 · Mars, printemps");
  assertEquals(sunText({ ...clockOf(0, c), rise: 7 + 1 / 6, set: 19 + 1 / 12 }), "lever 7 h 10, coucher 19 h 05");
});

Deno.test("clock: a save from before the calendar keeps its hour", () => {
  for (const time of [0, 500, 12345]) {
    const { state } = parse(JSON.stringify({ version: 3, time }));
    assert(state);
    const was = ((time / 720 + 16 / 24) % 1) * 24;
    assert(Math.abs(clockOf(state.time, c, state.clockStart).hour - was) < 1e-6);
  }
});
