/** The flag of a quarter: its line in the window, the click on the map, what is drawn; and who walks over a quarter on a slope. */
import { assert, assertEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import type { GrowCell } from "../../../libs/engine/game/growing/types.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { GrowFlag } from "../../../iso-game/page/growFlag.ts";
import { footLift } from "../web/js/play/network/climb.ts";
import { levelAt } from "../web/js/play/network/geo.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readOldHousesText())).rules;

function window(build: string) {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const p = { id: 50, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 4, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(7, 0, 1), names: ["HouseStart"], grown: [[0, 0, 0, 0, 0]] } } as Placed;
  Object.assign(s, { age: 6, placed: [p], unlocks: rules.unlocks.map((u) => u.id) });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer"), calls: unknown[] = [];
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  let shut = () => {};
  const frame = { root: dialog, body, foot };
  const frames = { root, get: () => frame, open: (_: string, o: { onClose: () => void }) => (shut = o.onClose, frame), close: () => shut() };
  const d = new GrowDialog(frames as never, rules, (c) => c, { act: (a: unknown) => calls.push(a) } as never), flag = new GrowFlag();
  d.flag = flag;
  d.render(s);
  d.open(50);
  (dialog.all().find((e) => e.dataset.tab === "amelioration") as unknown as { onclick(): void }).onclick();
  const buttons = () => dialog.all().filter((e) => e.dataset.do?.startsWith("flag:")).map((e) => e.dataset.do);
  const press = (what: string) => root.fire("click", { target: dialog.all().find((e) => e.dataset.do === `flag:${what}`)!, shiftKey: false });
  return { s, p, d, flag, calls, buttons, press, draw: () => d.render(s) };
}

Deno.test("flag: asked for in the window, put by the next click on the map, moved, taken away", () => {
  const t = window("grow_home4");
  assertEquals(t.buttons(), ["flag:put"]);
  t.press("put");
  assertEquals([t.flag.waiting, t.buttons()], [50, ["flag:keep"]]);
  t.press("keep");
  assertEquals([t.flag.waiting, t.buttons(), t.calls], [null, ["flag:put"], []]);
  t.press("put");
  t.flag.put({ x: 12, y: -4 });
  assertEquals([t.flag.waiting, t.calls], [null, [{ type: "growFlag", id: 50, at: { x: 12, y: -4 } }]]);
  t.p.grow!.flag = { x: 12, y: -4 };
  t.draw();
  assertEquals(t.buttons(), ["flag:put", "flag:off"]);
  t.press("off");
  assertEquals(t.calls[1], { type: "growFlag", id: 50, at: null });
  // the window shut: nothing is left in hand
  t.press("put");
  t.d.close();
  assertEquals(t.flag.waiting, null);
});

Deno.test("flag: only the quarters that heed it speak of it", () => {
  assertEquals(window("grow_timber").buttons(), rules.builds.find((b) => b.id === "grow_timber")!.grows!.config === "grow_home3" ? ["flag:put"] : []);
  assertEquals(window("grow_store1").buttons(), []);
});

Deno.test("flag: drawn where it stands, and under the pointer while it is moved", () => {
  const f = new GrowFlag(), s = { placed: [{ id: 50, grow: { flag: { x: 3, y: 4 } } }, { id: 51, grow: {} }] } as unknown as GameState;
  const at = () => f.marks(s).map((m) => [m.id, "x" in m && m.x]);
  assertEquals(at(), [["grow-flag-50", 3]]);
  f.take(50);
  f.over = { x: 9, y: 9 };
  assertEquals(at(), [["grow-flag-hand", 9]]);
  f.drop();
  assertEquals(at(), [["grow-flag-50", 3]]);
});

Deno.test("walking over a quarter on a slope: nobody jumps a level, not even beside a path that comes up", () => {
  const grown: GrowCell[] = [0, 1, 2, 3].map((i) => [i, 0, 0, 0, 0]);
  const p = { id: 1, build: "grow_home4", x: 0, y: 0, r: 0, cells: grown.map(([x]) => ({ x, y: 0 })), built: true, store: [], input: [], grow: { ...newGrow(1, 5, 1), names: ["YardIn"], grown, relief: [0, 1, 2, 2] } } as unknown as Placed;
  const s = { placed: [p], paths: { "-1,0": "earth" }, earth: {} } as unknown as GameState, own = [5, 6, 7, 7];
  const land = { level: (x: number, y: number) => y === 0 && x >= 0 && x < 4 ? own[x] : 4 };
  // (i, 0) is the middle of tile i
  const high = (x: number) => levelAt(land, x, 0) + footLift(s, land, x, 0);
  let worst = 0;
  for (let x = -1; x < 3.4; x += 0.02) worst = Math.max(worst, Math.abs(high(x + 0.02) - high(x)));
  assert(worst < 0.15, `a jump of ${worst}`);
});
