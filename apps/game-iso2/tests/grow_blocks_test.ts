/** The pieces a growing building has no room for: tried on the ground while its window is open, red with the reason, never bought. */
import { assert, assertEquals } from "@std/assert";
import { grow } from "../../../libs/engine/generator/building/grow/grow.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { type GrowGround, nextAsk } from "../../../libs/engine/game/growing/land.ts";
import type { GrowAnswer, GrowAsk } from "../../../libs/engine/game/growing/types.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { GrowBlocks } from "../web/js/play/growing/growBlocks.ts";
import { GrowDialog } from "../web/js/ui/dialogs/growDialog.ts";
import { BLOCKED_TEXT, CHECKING } from "../web/js/ui/dialogs/growView.ts";
import { El, page } from "./stand_in_page.ts";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";

const rules = checkRules(JSON.parse(await readOldHousesText())).rules;
const timber = "grow_timber", g = rules.builds.find((b) => b.id === timber)!.grows!;

/** A timber house with its start (not closed: it could grow on the tiles that close it), its window, and a generator that answers when told to. */
function setup(build = timber) {
  page();
  const def = rules.builds.find((b) => b.id === build)!, g = def.grows!, cfg = BUILDINGS[g.config];
  const start = grow(cfg, { config: g.config, seed: 7, units: [], blocked: [], reach: g.reach }) as GrowAnswer & { ok: true };
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const cells = [...new Set(start.grown.map((c) => `${c[0]},${c[1]}`))].map((k) => ({ x: +k.split(",")[0], y: +k.split(",")[1] }));
  const p = { id: 50, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }, ...cells.filter((c) => c.x || c.y)], age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(7, 0, 1), names: start.names, grown: start.grown } } as Placed;
  Object.assign(s, { age: 3, placed: [p], citizens: [], paths: {}, player: { x: -100, y: 0 }, unlocks: g.kinds.flatMap((k) => k.unlock ?? []) });
  const land: GrowGround = { water: () => false, level: () => 0, kept: () => false };
  const waiting: [GrowAsk, (a: GrowAnswer) => void][] = [], asks: GrowAsk[] = [];
  let clock = 0, most = 0;
  const blocks = new GrowBlocks({ state: () => s, rules: () => rules, ground: () => land, grow: (ask, done) => (asks.push(ask), waiting.push([ask, done]), most = Math.max(most, waiting.length)), now: () => clock });
  const answer = () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) next[1](grow(cfg, next[0]));
  };
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer"), calls: unknown[] = [];
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  let shut = () => {};
  const frame = { root: dialog, body, foot };
  const frames = { root, get: () => frame, open: (_: string, o: { onClose: () => void }) => (shut = o.onClose, frame), close: () => shut() };
  const d = new GrowDialog(frames as never, rules, (c) => c, { act: (a: unknown) => calls.push(a) } as never);
  d.blocks = blocks;
  d.render(s);
  /** The tab where pieces are added. */
  const improve = () => (dialog.all().find((e) => e.dataset.tab === "amelioration") as unknown as { onclick(): void }).onclick();
  const later = () => (clock += 1000, s.time++), look = () => (later(), d.render(s), answer(), d.render(s));
  const buttons = () => dialog.all().filter((e) => e.dataset.do?.startsWith("add:"));
  const red = () => buttons().filter((b) => b.classList.contains("blocked"));
  /** Every tile in reach that is not the building's. */
  const around = () => {
    const own = new Set(p.cells.map((c) => `${c.x},${c.y}`)), out: string[] = [];
    for (let x = -g.reach; x <= g.reach; x++) for (let y = -g.reach; y <= g.reach; y++) if (!own.has(`${x},${y}`)) out.push(`${x},${y}`);
    return out;
  };
  return { s, p, d, improve, land, blocks, asks, waiting, answer, look, later, buttons, red, around, calls, root, most: () => most, tick: (ms: number) => (clock += ms) };
}
type Set_ = ReturnType<typeof setup>;

const open = (t: Set_) => (t.d.open(50), t.improve(), t.answer(), t.d.render(t.s));
const other = (cells: string[]): Placed => ({ id: 60, build: "depot", x: 99, y: 99, r: 0, cells: cells.map((k) => ({ x: +k.split(",")[0], y: +k.split(",")[1] })), age: 1, progress: 1, built: true, store: [], input: [], worker: null, supply: null });

Deno.test("each thing in the way turns the piece red with its reason, and it is normal again once that is gone", () => {
  const causes: [keyof typeof BLOCKED_TEXT, (t: Set_) => () => void][] = [
    ["building", (t) => (t.s.placed.push(other(t.around())), () => void t.s.placed.pop())],
    ["path", (t) => (t.s.paths = Object.fromEntries(t.around().map((k) => [k, "earth" as never])), () => void (t.s.paths = {}))],
    ["canal", (t) => (t.s.canals = Object.fromEntries(t.around().map((k) => [k, 0])), () => void (t.s.canals = {}))],
    ["water", (t) => (t.land.water = () => true, () => void (t.land.water = () => false))],
    ["village", (t) => (t.land.kept = () => true, () => void (t.land.kept = () => false))],
    ["steep", (t) => (t.land.level = () => 9, () => void (t.land.level = () => 0))],
  ];
  for (const [why, put] of causes) {
    const t = setup();
    open(t);
    const n = t.buttons().filter((b) => !b.disabled).length;
    assert(n > 0 && !t.red().length, `${why}: free ground`);
    const away = put(t);
    t.look();
    assertEquals(t.red().length, n, why);
    for (const b of t.red()) assertEquals([b.disabled, b.attrs.title ?? (b as unknown as { title: string }).title, b.textContent.includes(BLOCKED_TEXT[why])], [true, BLOCKED_TEXT[why], true]);
    assertEquals(t.most(), 1, "one at a time");
    away();
    t.look();
    assertEquals([t.red().length, t.buttons().filter((b) => !b.disabled).length], [0, n], `${why} gone`);
  }
});

Deno.test("two things that both stop it: no cause is claimed", () => {
  const t = setup();
  open(t);
  t.s.paths = Object.fromEntries(t.around().map((k) => [k, "earth" as never]));
  t.land.water = () => true;
  t.look();
  assert(t.red().length > 0);
  assertEquals([...new Set(t.blocks.why.values())], ["room"]);
});

Deno.test("what is known is not asked again, an old verdict holds until the new one, the player is not in the way", () => {
  const t = setup();
  open(t);
  const n = t.asks.length;
  t.look(), t.look();
  assertEquals(t.asks.length, n);
  t.s.player = { ...t.s.player!, x: -1.5, y: 0.5 };
  t.look();
  assertEquals([t.asks.length, t.red().length], [n, 0]);
  // blocked, then free: red until the answer is there, never in between
  t.s.placed.push(other(t.around()));
  t.later(), t.d.render(t.s);
  assertEquals(t.red().length, 0);
  t.answer(), t.d.render(t.s);
  const red = t.red().length;
  assert(red > 0);
  t.s.placed.pop();
  t.later(), t.d.render(t.s);
  assertEquals(t.red().length, red);
  t.answer(), t.d.render(t.s);
  assertEquals(t.red().length, 0);
});

Deno.test("the units that wait take their room first", () => {
  const t = setup(), kind = g.kinds.find((k) => k.id === "yard")!.id;
  t.p.grow!.order = { units: [{ kind, n: 2 }], got: [] };
  open(t);
  const done = t.asks.map((a) => a.from!.done.reduce((n, u) => n + u.n, 0));
  assertEquals([done[0], done[1], Math.max(...done)], [0, 1, 2]);
  assert(done.slice(2).every((n) => n === 2));
});

Deno.test("nothing is asked with the window shut, and an answer lost does not stop it for ever", () => {
  const t = setup();
  t.look(), t.look();
  assertEquals(t.asks.length, 0);
  t.d.open(50);
  assertEquals(t.asks.length, 1);
  t.d.close();
  t.answer();
  t.later(), t.d.render(t.s);
  assertEquals([t.asks.length, t.blocks.why.size], [1, 0]);
  t.d.open(50);
  t.waiting.length = 0; // never answered
  t.later(), t.d.render(t.s);
  assertEquals(t.asks.length, 2);
  t.tick(11_000);
  t.look();
  assert(t.asks.length > 3);
});

Deno.test("a card can be clicked only once the ground said yes, and again after each change of it", () => {
  const t = setup();
  t.d.open(50), t.improve();
  const state = () => [t.buttons().filter((b) => !b.disabled).length, t.buttons().filter((b) => b.textContent.includes(CHECKING)).length];
  const [free, waiting] = state(), n = t.buttons().length;
  assert(n > 0);
  assertEquals([free, waiting > 0], [0, true]);
  t.answer(), t.d.render(t.s);
  const open = state()[0];
  assert(open > 0);
  assertEquals(state()[1], 0);
  // somebody builds beside it: no yes of before stands while it is tried again
  t.s.placed.push(other(t.around().slice(0, 3)));
  t.later(), t.d.render(t.s);
  assertEquals(state()[0], 0);
  t.answer(), t.d.render(t.s);
  assertEquals(state()[1], 0);
});

Deno.test("a building with no room for its first pieces says why in its window", () => {
  const t = setup();
  Object.assign(t.p.grow!, { grown: [], names: [], order: { units: [], got: [], asked: true } });
  t.p.cells = [{ x: 0, y: 0 }];
  let level = 9;
  t.land.level = (x, y) => x || y ? level : 0;
  t.d.open(50);
  t.answer(), t.d.render(t.s);
  const said = () => t.root.all().filter((e) => e.classList.contains("bw-failed")).map((e) => e.textContent).join(" ");
  assert(said().includes(BLOCKED_TEXT.steep), said());
  const n = t.asks.length;
  t.look(), t.look();
  assertEquals(t.asks.length, n, "not tried again while the ground is the same");
  level = 0;
  t.look();
  assertEquals(said(), "");
});

Deno.test("an answer that comes once the building stands is not told as a start without room", () => {
  const t = setup(), was = { ...t.p.grow! }, cells = t.p.cells;
  Object.assign(t.p.grow!, { grown: [], names: [], order: { units: [], got: [], asked: true } });
  t.p.cells = [{ x: 0, y: 0 }];
  t.land.level = (x, y) => x || y ? 9 : 0;
  t.d.open(50);
  assert(t.waiting.length > 0);
  Object.assign(t.p.grow!, was, { order: undefined }), t.p.cells = cells;
  t.later(), t.d.render(t.s);
  t.answer();
  assertEquals(t.blocks.start, null);
});

Deno.test("on a slope, what is tried is what the order asks: the land, the flag, the free ways, the levels that stand", () => {
  const t = setup("grow_home4");
  t.land.level = (x, y) => Math.round(x / 4 + y / 6);
  t.p.grow!.flag = { x: 30, y: 0 };
  t.p.grow!.relief = t.p.grow!.grown.map(() => 0);
  open(t);
  const kind = t.buttons().find((b) => !(b as unknown as { disabled?: boolean }).disabled)!.dataset.do!.slice(4);
  t.p.grow!.order = { units: [{ kind, n: 1 }], got: [] };
  const order = nextAsk(t.s, rules, t.land, t.p)!, same = (a: GrowAsk) => JSON.stringify([a.units, a.land, a.flag, a.ways, a.from?.relief, [...a.blocked].sort()]);
  assert(t.asks.some((a) => same(a) === same(order)));
  assert(order.land && order.flag && order.ways && order.from!.relief);
});
