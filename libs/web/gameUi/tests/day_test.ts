import { assert, assertEquals } from "jsr:@std/assert@1";
import { MAX_SUBSTEP, substeps } from "../day/speed.ts";
import { dayInfo, levelOf } from "../day/dayText.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("speed: the time is split in small steps, pause gives none", () => {
  assertEquals(substeps(0.05, 0), []);
  const four = substeps(0.05, 4);
  assert(four.every((s) => s <= MAX_SUBSTEP + 1e-9));
  assert(Math.abs(four.reduce((a, b) => a + b, 0) - 0.2) < 1e-9);
});

Deno.test("day strip: nothing of the weather or needs before their age", () => {
  const info = dayInfo(game(), rules);
  assertEquals(info.weather, null);
  assertEquals(info.needs, []);
  assert(info.season);
});

Deno.test("day strip: needs say why when the age has them", () => {
  const s = game();
  s.age = 4;
  s.needs = { food: 0.2, sleep: 1, warmth: 0.8, at: 0 };
  const info = dayInfo(s, { ...rules, settings: { ...rules.settings, needsFrom: 2 } });
  assertEquals(info.needs.map((n) => n.level), ["bad", "ok", "low"]);
  assert(info.needs[0].why.includes("nourriture"));
  assertEquals(levelOf(1), "ok");
});
