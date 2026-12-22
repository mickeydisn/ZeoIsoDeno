import { assertEquals } from "jsr:@std/assert";
import { clockOf, clockText, regrowFactor } from "../clock.ts";
import { DEFAULT_SETTINGS } from "../rules.ts";

const c = DEFAULT_SETTINGS;

Deno.test("clock: the game starts at the start hour, in spring", () => {
  const k = clockOf(0, c);
  assertEquals(k.hour, 16);
  assertEquals(k.season, 0);
  assertEquals(k.dayInSeason, 1);
});

Deno.test("clock: a day lasts dayMinutes, a season seasonDays days, the year loops", () => {
  const day = c.dayMinutes * 60;
  assertEquals(Math.round(clockOf(day * 0.5, c).hour * 100) / 100, 4); // 16 h + half a day = 4 h next day
  assertEquals(clockOf(day * c.seasonDays, c).season, 1);
  assertEquals(clockOf(day * c.seasonDays * 3, c).season, 3);
  const y = clockOf(day * c.seasonDays * 4, c);
  assertEquals([y.season, y.year], [0, 1]);
});

Deno.test("clock: plants grow back slower in winter only; the text is French", () => {
  const winter = c.dayMinutes * 60 * c.seasonDays * 3;
  assertEquals(regrowFactor(0, c), 1);
  assertEquals(regrowFactor(winter, c), c.winterRegrow);
  assertEquals(clockText(clockOf(0, c), c), "Printemps, jour 1 · 16 h 00");
});
