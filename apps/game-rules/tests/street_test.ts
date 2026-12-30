/** The shops of the paved street and the feast before the antenna, with the real rules. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { placesOf } from "../../../libs/engine/game/conf.ts";
import type { Ctx } from "../../../libs/engine/game/ctx.ts";
import { tileKey } from "../../../libs/engine/game/roads/graph.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { feteAsked, openShops, shopClosed, stepShops } from "../../../libs/engine/game/roads/street.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const builds = ["cafetables", "kiosk", "postercolumn"];

function street() {
  const s = newGame(rules, { start: { x: 0, y: 0 } });
  s.age = 7;
  s.city = { rank: 3, know: 0, done: 0, next: 0 };
  s.placed = builds.map((build, i) => ({ id: i + 1, build, x: i * 3, y: 0, built: true, progress: 1, store: [], input: [], cells: [{ x: i * 3, y: 0 }] }) as unknown as Placed);
  s.citizens = builds.map((_, i) => ({ id: 10 + i, job: i + 1, phase: "work" }) as never);
  for (let x = 0; x < 9; x++) s.paths[tileKey(x, 1)] = "stone";
  return s;
}

Deno.test("a shop: two places, open with somebody at work and a paved street, else it says why", () => {
  const s = street();
  for (const id of builds) assertEquals(placesOf(rules.builds.find((b) => b.id === id)!), 2);
  assertEquals(openShops(s, rules), { cafe: 1, news: 1, theatre: 1 });
  s.paths[tileKey(0, 1)] = "gravel";
  assertEquals(shopClosed(s, s.placed[0]), "Il faut une rue pavée.");
});

Deno.test("the antenna waits for the feast: 14 minutes with the three shops", () => {
  const s = street(), antenna = rules.builds.find((b) => b.id === "antenna")!;
  s.placed.push({ id: 9, build: "antenna", stage: antenna.stages!.length, progress: 0.99, built: false, store: [], input: [], cells: [] } as unknown as Placed);
  const c = { s, rules, events: [] } as unknown as Ctx;
  let finished = 0, seconds = 0;
  while (!finished && seconds < 2000) {
    s.time = ++seconds;
    stepShops(c, () => finished++);
  }
  assert(seconds >= 14 * 60 && seconds <= 14 * 60 + 2, `${seconds}`);
  assertEquals(feteAsked(s, rules)!.have, antenna.fete);
});

Deno.test("nobody is stuck: with no shop at all the feast still ends, much later", () => {
  const s = street(), antenna = rules.builds.find((b) => b.id === "antenna")!;
  s.placed = [{ id: 9, build: "antenna", stage: antenna.stages!.length, progress: 0.99, built: false, store: [], input: [], cells: [] } as unknown as Placed];
  const c = { s, rules, events: [] } as unknown as Ctx;
  let finished = 0, seconds = 0;
  while (!finished && seconds < 6000) {
    s.time = ++seconds;
    stepShops(c, () => finished++);
  }
  assert(seconds >= 84 * 60 && seconds <= 84 * 60 + 2, `${seconds}`);
});
