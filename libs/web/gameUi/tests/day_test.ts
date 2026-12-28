import { assert, assertEquals } from "jsr:@std/assert@1";
import { MAX_LATE, MAX_SUBSTEP, Pacing, substeps } from "../day/speed.ts";
import { dayInfo, levelOf } from "../day/dayText.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("speed: the time is split in small steps, pause gives none", () => {
  assertEquals(substeps(0.05, 0), []);
  const four = substeps(0.05, 4);
  assert(four.every((s) => s <= MAX_SUBSTEP + 1e-9));
  assert(Math.abs(four.reduce((a, b) => a + b, 0) - 0.2) < 1e-9);
});

Deno.test("speed: slow steps are spread over the frames, never piled up; the time that waits is kept, but not without end", () => {
  let clock = 0, steps = 0, played = 0;
  const pace = new Pacing(), frame = (cost: number, dt = 0.05) => {
    steps = 0;
    pace.play(dt, 8, (s) => (steps++, played += s, clock += cost), () => clock);
  };
  frame(0);
  assert(Math.abs(played - 0.4) < 1e-9);
  frame(30);
  assertEquals(steps, 1);
  frame(0); // the time is there again: what waited is played
  assert(Math.abs(played - 1.2) < 1e-9);
  for (let i = 0; i < 50; i++) frame(30);
  const before = played;
  frame(0);
  assert(played - before <= MAX_LATE * 8 + 1e-9);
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
