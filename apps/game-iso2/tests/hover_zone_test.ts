/** Pointing a building: the links are counted once, only it is outlined, nothing is sent again (tips.ts). */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { Tips } from "../../../libs/web/gameUi/play/screen/tips.ts";
import { DrawList } from "../../../iso-game/page/drawList.ts";
import { zoneThings } from "../web/js/play/hand/marks.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const depot = rules.builds.find((b) => b.role === "depot")!;

Deno.test("pointing a warehouse: one search, one outline, nothing sent again", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.placed = [0, 4].map((x, i) => ({ id: i + 1, build: depot.id, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [] }) as unknown as Placed);
  s.paths = Object.fromEntries([0, 1, 2, 3, 4].map((x) => [`${x},1`, "earth"])) as typeof s.paths;
  const list = new DrawList(), p = s.placed[0];
  const play = { view: { near: () => [] }, scene: { draw: { lightLinks: true, zone: (z: Parameters<typeof zoneThings>[0]) => list.set("zone", zoneThings(z)) } } };
  const tips = new Tips(play as unknown as ConstructorParameters<typeof Tips>[0]);
  const show = () => tips.showReach(s, rules, depot, p.cells, p);

  assert(show().some((line) => line.includes("1")));
  const first = list.flush()!.put!.find((t) => t.id === "zone-links") as unknown as { tiles: number[][] };
  assertEquals(first.tiles, [[0, 0]], "the pointed building only");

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
