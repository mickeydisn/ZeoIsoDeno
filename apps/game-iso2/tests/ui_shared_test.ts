/** What the iso interface shares with the 3D one: the clicks in a building; and what it never takes, the 3D. */
import { assert, assertEquals } from "@std/assert";
import { newGame } from "../../../libs/engine/game/state.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { buildingClick } from "../../../libs/web/gameUi/build/buildingClicks.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules!;
const stack = rules.items.find((i) => i.id === "wood")!.stack;

/** A reserve holding 5 wood, a bag holding 30: what the click asked for. */
function clicked(dataset: DOMStringMap, all = false, right = false, conf = {}): [boolean, unknown[]] {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), asked: unknown[] = [];
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 30 }] };
  s.placed = [{ id: 7, build: "woodpile", store: [{ id: "wood", n: 5 }], conf } as unknown as typeof s.placed[0]];
  const done = buildingClick(s, rules, 7, dataset, all, right, { take: (...a) => asked.push(["take", ...a]), deposit: (...a) => asked.push(["deposit", ...a]), set: (...a) => asked.push(["set", ...a]) });
  return [done, asked];
}

Deno.test("the clicks of a building: take, pour, crew, settings", () => {
  assertEquals(clicked({ take: "wood" }), [true, [["take", 7, "wood", 5]]]);
  // one stack, Shift all, the right button one
  assertEquals(clicked({ pour: "wood" }), [true, [["deposit", 7, "wood", stack]]]);
  assertEquals(clicked({ pour: "wood" }, true), [true, [["deposit", 7, "wood", 30]]]);
  assertEquals(clicked({ pour: "wood" }, false, true), [true, [["deposit", 7, "wood", 1]]]);
  assertEquals(clicked({ crew: "2" }), [true, [["set", 7, { crew: 2 }]]]);
  assertEquals(clicked({ set: "off:1" }), [true, [["set", 7, { off: true }]]]);
  assertEquals(clicked({}), [false, []]);
});

Deno.test("what a reserve takes: the first click keeps this item alone, the last one taken away opens it again", () => {
  assertEquals(clicked({ accept: "wood" })[1], [["set", 7, { only: ["wood"] }]]);
  assertEquals(clicked({ accept: "stone" }, false, false, { only: ["wood"] })[1], [["set", 7, { only: ["wood", "stone"] }]]);
  assertEquals(clicked({ accept: "wood" }, false, false, { only: ["wood"] })[1], [["set", 7, { only: null }]]);
});

Deno.test("the interface never reaches the 3D", async () => {
  const walk = async (dir: URL): Promise<void> => {
    for await (const e of Deno.readDir(dir)) {
      if (e.isDirectory) await walk(new URL(`${e.name}/`, dir));
      else assert(!/from "[^"]*(iso-game\/3d|libs\/3d|@game-page|npm:three|"three")/.test(await Deno.readTextFile(new URL(e.name, dir))), e.name);
    }
  };
  await walk(new URL("../web/js/ui/", import.meta.url));
});
