/** Pointing a building: the links are counted once, nothing is sent again, and every building has the same soft cover (tips.ts). */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Tips } from "../../../libs/web/gameUi/play/screen/tips.ts";
import { DrawList } from "../../../iso-game/page/drawList.ts";
import { Covers, zoneThings } from "../web/js/play/hand/marks.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const depot = rules.builds.find((b) => b.role === "depot")!;

Deno.test("pointing a warehouse: one search, no outline of its own, nothing sent again", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.placed = [0, 4].map((x, i) => ({ id: i + 1, build: depot.id, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [] }) as unknown as Placed);
  s.paths = Object.fromEntries([0, 1, 2, 3, 4].map((x) => [`${x},1`, "earth"])) as typeof s.paths;
  const list = new DrawList(), p = s.placed[0];
  const play = { view: { near: () => [] }, scene: { draw: { lightLinks: true, zone: (z: Parameters<typeof zoneThings>[0]) => list.set("zone", zoneThings(z)) } } };
  const tips = new Tips(play as unknown as ConstructorParameters<typeof Tips>[0]);
  const show = () => tips.showReach(s, rules, depot, p.cells, p);

  assert(show().some((line) => line.includes("1")));
  assertEquals(list.flush(), null, "its cover is enough");

  // the same building, seconds later (the camera may have moved): no search, no message
  for (let i = 0; i < 5; i++) {
    s.time += 1;
    show();
    assertEquals(list.flush(), null);
  }
  // pointed away, then back
  tips.showReach(s, rules, null, []);
  list.flush();
  show();
  assertEquals(tips.linkRuns, 1);

  // a path gone: counted again
  s.paths = { "0,1": s.paths["0,1"] };
  s.time += 1;
  show();
  assertEquals(tips.linkRuns, 2);
});

Deno.test("the cover of a building comes and goes softly, the same for all, and stays while it grows", () => {
  type Cover = { id: string; tiles: number[][]; alpha: number; fade?: number };
  const covers = new Covers(), at = (x: number) => () => [{ x, y: 0 }];
  const step = (key: number | null, x = 0, stamp = 0) => covers.update(key, stamp, at(x), 0.05) as unknown as Cover[] | null;
  const first = step(1)!;
  assert(first[0].fade! > 0 && first[0].fade! < 1);
  for (let i = 0; i < 4; i++) step(1);
  assertEquals(step(1), null, "all there: nothing to draw again");
  const grown = step(1, 9, 1)!;
  assertEquals([grown[0].fade, grown[0].tiles], [undefined, [[9, 0]]]);
  // to the next one: the first goes while it comes
  const both = step(2, 4, 1)!;
  assertEquals(both.map((c) => c.id), ["cover-1", "cover-2"]);
  assertEquals(both[0].alpha, both[1].alpha);
  for (let i = 0; i < 4; i++) step(null);
  assertEquals(step(null), null);
  assertEquals(covers.update(3, 0, at(0), 0.01, true)!.length, 1, "at once for who wants no movement");
});

Deno.test("how far a building reaches: a line, nothing over the ground", () => {
  const [area] = zoneThings({ area: [{ x: 0, y: 0 }], marks: [], links: [] }) as unknown as { rim?: boolean; alpha?: number }[];
  assertEquals([area.rim, area.alpha], [true, undefined]);
});
