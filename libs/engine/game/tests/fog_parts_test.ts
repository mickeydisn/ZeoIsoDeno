import { assert, assertEquals } from "@std/assert";
import { bookOf, districtStars } from "../goals/book.ts";
import { revealed, stepFog } from "../land/fog.ts";
import { partsAt, placeOf } from "../goals/parts.ts";
import { count } from "../goods/inventory.ts";
import { act, game, pass, problems, rules, why } from "./worldFixture.ts";

Deno.test("world fixture: no problem", () => assertEquals(problems, []));

Deno.test("fog: two areas around the camp are seen at the start, farther is in the fog until walked", () => {
  const s = game();
  assert(revealed(s, rules, 90, -60));
  assert(!revealed(s, rules, 200, 0));
  const no = act({ ...s, player: null }, { type: "path", tiles: [{ x: 200, y: 0 }], on: true });
  assertEquals(why(no.events), "in_fog");
  const far = pass(act(s, { type: "move", x: 200, y: 0 }).state, 0.25).state;
  const back = act(far, { type: "move", x: 0, y: 0 }).state;
  assert(revealed(back, rules, 200, 0)); // kept
  assert(Object.keys(back.seen_areas!).length <= 9); // only what the age does not already show
});

Deno.test("fog: a scout building sees far", () => {
  const s = game();
  s.placed.push({ id: 9, build: "lookout", x: 90, y: 0, r: 0, cells: [], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  s.player = null;
  stepFog(s, rules);
  assert(revealed(s, rules, 180, 0));
});

Deno.test("parts: same seed same place; found when near, once; a relic gives its things", () => {
  const s = game();
  const spot = rules.parts![0], at = placeOf(s, rules, spot);
  assertEquals(at, placeOf(game(), rules, spot));
  assert(Math.hypot(at.x, at.y) >= 31 && Math.hypot(at.x, at.y) <= 65);
  assertEquals(why(act(s, { type: "findPart", id: "beacon" }).events), "far");
  const near = act(s, { type: "move", x: at.x + 2, y: at.y }).state;
  const got = act(near, { type: "findPart", id: "beacon" });
  assertEquals(count(got.state.inventory, "beacon_broken"), 1);
  assertEquals(why(act(got.state, { type: "findPart", id: "beacon" }).events), "already_found");
  assert(partsAt(got.state, rules).find((m) => m.id === "beacon")!.found);
  assert(bookOf(got.state, rules).find((e) => e.id === "beacon")!.known);
  const cave = placeOf(s, rules, rules.relics![0]);
  const relic = act(act(s, { type: "move", x: cave.x, y: cave.y }).state, { type: "findPart", id: "grotto" });
  assertEquals(count(relic.state.inventory, "stone"), 3);
});

Deno.test("district stars: homes, reserve and work together, then something pretty", () => {
  const s = game();
  const put = (id: number, build: string) => ({ id, build, x: id, y: 0, r: 0, cells: [], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  s.placed = [put(1, "hut"), put(2, "woodpile"), put(3, "gatherer"), put(4, "lookout")];
  assertEquals(districtStars(s, rules), [{ area: "0,0", stars: 3 }]);
});
