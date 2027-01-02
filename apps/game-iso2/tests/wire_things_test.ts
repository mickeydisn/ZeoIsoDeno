/** The current drawn in game-iso2: posts and wires of a line, the pylon-lamps, the sparks, the tool. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { WireThings } from "../web/js/play/network/wires.ts";
import { Effects } from "../web/js/play/scene/effects.ts";
import { Sparks } from "../web/js/play/scene/sparks.ts";
import { WireTool } from "../../../libs/web/gameUi/play/tools/wireTool.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Action, BuildDef, GameState, Placed } from "../../../libs/engine/game/types.ts";
import type { GameSession } from "../../../libs/web/gameUi/games/session.ts";
import type { HudView } from "../../../libs/web/gameUi/play/screen/screen.ts";

const rules = checkRules(JSON.parse(Deno.readTextFileSync(new URL("../../../libs/engine/game/tests/fixtures/rules.json", import.meta.url)))).rules;
rules.settings.current = { from: 5, need: { "5": 2 }, needs: "lines", line: [{ id: "wood", n: 1 }] };
const build = (id: string, more: Partial<BuildDef>) =>
  rules.builds.push({ id, name: id, building: id, look: id, role: "other", age: 1, seconds: 1, cost: [], ...more } as BuildDef);
build("works", { age: 5, grows: { config: "works", family: "craft", reach: 8, kinds: [] } as unknown as BuildDef["grows"] });
build("wind", { power: { gives: 2 } });

const ground = { level: () => 0, lift: () => 0 };

/** A road along y = 0 with a line over (0..6), and two quarters: the first holds a generator and touches the line. */
function world(): GameState {
  const s = newGame(rules, { seed: 1 });
  s.unlocks.push("lines");
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 50 }] };
  for (let x = 0; x <= 20; x++) s.paths[`${x},0`] = "earth";
  const quarter = (id: number, x: number): Placed => ({
    id, build: "works", x, y: 1, r: 0, cells: [{ x, y: 1 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null,
    grow: { seed: 1, level: 0, names: [""], grown: [], closed: [], done: [], pylon: { x, y: 0, side: 1 } },
  } as Placed);
  s.placed.push(quarter(100, 0), quarter(101, 15));
  s.placed.push({ id: 102, build: "wind", x: 0, y: 1, r: 0, cells: [{ x: 0, y: 1 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, part: { of: 100, kind: "wind", n: 1 } } as Placed);
  s.wires = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((x) => [`${x},0`, x === 0 ? 1 : x === 6 ? 4 : 5]));
  return s;
}
const ids = (list: { id: string }[]) => list.map((t) => t.id);

Deno.test("wires: posts at the side of the road, two wires from post to post, made again only when the line changes", () => {
  const things = new WireThings(), s = world();
  const line = things.update(s, rules, ground)["net:wires"];
  const posts = line.filter((t) => t.kind === "sprite");
  assertEquals(ids(posts), ["0,0", "3,0", "6,0"].map((k) => `net:wire:post:${k}`));
  // away from the side of the pylon, not in the middle of the road
  assert(posts.every((p) => p.kind === "sprite" && p.y === -0.4 && p.label === "bld_poteau"));
  assertEquals(things.spans.map((x) => `${x.a} ${x.b}`), ["0,0 3,0", "3,0 6,0"]);
  assertEquals(line.filter((t) => t.kind === "mark" && t.shape === "wire").length, 2 * 2 * 3);
  assertEquals(things.update({ ...s }, rules, ground), {});
});

Deno.test("pylons: lit when fed, dark otherwise, drawn again alone", () => {
  const things = new WireThings(), s = world();
  const lamps = (g: ReturnType<WireThings["update"]>) => g["net:pylons"].map((t) => t.kind === "sprite" && !!t.over);
  assertEquals(lamps(things.update(s, rules, ground)), [true, false]);
  const off = { ...s, placed: s.placed.map((p) => p.id === 102 ? { ...p, conf: { off: true } } as Placed : p), time: s.time + 1 };
  const g = things.update(off, rules, ground);
  assertEquals([lamps(g), g["net:wires"]], [[false, false], undefined]);
});

Deno.test("sparks: only on a live wire, and they die", () => {
  const things = new WireThings(), s = world();
  things.update(s, rules, ground);
  const effects = new Effects(), sparks = new Sparks(effects, () => 0.5);
  sparks.step(10, things.spans, new Set(), { x: 3, y: 0 });
  assertEquals(effects.step(0), []);
  sparks.step(10, things.spans, things.live, { x: 3, y: 0 });
  const [spark] = effects.step(0.1);
  assert(spark.kind === "mark" && spark.shape === "wire" && spark.spark);
  assertEquals(effects.step(1), []);
});

Deno.test("the tool: a drag lays the line, the right button erases it", () => {
  const s = world(), sent: Action[] = [];
  const session = { state: s, dispatch: (a: Action) => (sent.push(a), []) } as unknown as GameSession;
  const hud = { tip: () => {}, message: () => {} } as unknown as HudView;
  const tool = new WireTool(() => {});
  const drag = (button: number, from: number, to: number) => {
    tool.start(button, { x: from, y: 0 });
    tool.update(rules, session, hud, { x: to, y: 0 }, 0, 0);
    tool.end(rules, session, hud);
  };
  drag(0, 6, 8);
  drag(2, 0, 1);
  assertEquals(sent.map((a) => a.type === "wire" && a.op === "lay" ? a.steps.map((x) => x.key) : a), [["6,0", "7,0", "8,0"], { type: "wire", op: "erase", tiles: ["0,0", "1,0"] }]);
});
