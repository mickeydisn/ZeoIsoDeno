/** The panel of the trains and the "Trains" tab of a quarter, over the stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { add } from "../../../libs/engine/game/goods/inventory.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Mono, MonoTrain } from "../../../libs/engine/game/mono/types.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { doing } from "../web/js/ui/trains/shared.ts";
import { MonoWindow, type TrainsAt } from "../web/js/ui/trains/trainsWindow.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
console.warn = () => {};

const station = (id: number, name: string, of = 5, x = 2) => ({ id, kind: "station" as const, name, of, x, y: 0, turn: 0 as const, level: 0 });
const depot = { id: 9, kind: "depot" as const, name: "Dépôt 1", of: 0, x: 10, y: 4, turn: 0 as const, level: 0 };
const train = (more: Partial<MonoTrain> = {}): MonoTrain => ({ id: 3, name: "Train 1", wagons: 2, line: 4, tiles: ["2,0", "3,0"], at: 1, clear: 1, speed: 0, cargo: [], order: 0, waiting: false, waited: 0, acc: 0, ...more });
const stop = { station: 1, drop: true, take: [] as string[], until: "done" as const };
const line = { id: 4, name: "Ligne 1", colour: 0, orders: [stop] };
const mono = (more: Partial<Mono> = {}): Mono => ({ track: {}, signals: {}, stations: [station(1, "La Mine"), station(2, "Le Bourg", 99, 6), depot], trains: [], lines: [line], ...more });

function game(m: Mono) {
  page();
  const def = rules.builds.find((b) => b.grows?.family === "store")!;
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }) as GameState & { mono?: Mono };
  const p: Placed = { id: 5, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: def.age, progress: 1, built: true, store: [{ id: "wood", n: 3 }], input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } };
  Object.assign(s, { age: 5, placed: [p], citizens: [], unlocks: [...s.unlocks, rules.settings.mono!.needs], mono: m });
  for (const c of [...rules.settings.mono!.train, ...rules.settings.mono!.wagon]) s.inventory = add(s.inventory, rules.items, c.id, c.n * 8).inv;
  return s;
}

function press(find: (test: (e: El) => boolean) => El[], what: string): void {
  const b = find((e) => e.dataset.mono === what || e.dataset.tab === what)[0] as El & { onclick(): void };
  assert(b, `no button ${what}`);
  assert(!b.disabled, `${what} is off`);
  b.onclick();
}

/** A window drawn in a stand-in dialog; `sent`: the actions. */
function screen(s: GameState, id: string) {
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = id;
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  let open = false;
  const frames = { root, has: () => open, get: () => open ? frame : undefined, open: () => (open = true, frame), close: () => !(open = false) };
  const sent: unknown[] = [], on = { act: (a: unknown) => sent.push(a) };
  const find = (test: (e: El) => boolean) => dialog.all().filter(test);
  return { s, frames: frames as never, on: on as never, sent, press: (what: string) => press(find, what), find, text: () => body.textContent };
}

function windowOf(m: Mono, at?: TrainsAt) {
  const s = game(m), t = screen(s, "trains"), said = new El("div"), note = new El("p");
  const frames = t.frames as unknown as { root: El; open(): { say(x: string): void; note: El } };
  const dialog = frames.root.all()[1];
  dialog.append(said, note);
  Object.assign(frames.open(), { note, say: (x: string) => (said.textContent = x) });
  (frames as unknown as { close(): void }).close();
  const w = new MonoWindow(frames as never, rules, t.on, () => null, () => {});
  w.render(s);
  w.open(at);
  return { s, w, sent: t.sent as unknown[], find: t.find, press: t.press, text: () => dialog.textContent };
}

Deno.test("what a train does is said with its places", () => {
  const m = mono(), other = train({ id: 7, name: "Train 2" });
  m.trains = [other];
  const say = (more: Partial<MonoTrain>) => doing(m, train(more));
  assertEquals(say({}), "En route vers La Mine");
  assertEquals(say({ waiting: true }), "À quai à La Mine");
  assertEquals(say({ why: "signal", by: 7 }), "Au feu, attend Train 2");
  assertEquals(say({ why: "stuck", by: 7 }), "Bloqué par Train 2");
  assertEquals(say({ why: "no_way" }), "Pas de chemin vers La Mine");
  assertEquals([say({ depot: 9, tiles: [] }), say({ home: true }), say({ line: undefined })], ["Au dépôt", "Rentre au dépôt", "Sans trajet"]);
});

const line2 = { ...line, orders: [stop, { station: 2, drop: true, take: "none" as const, until: "done" as const }] };

Deno.test("the lines open on their trains; in the depots idle ones set on their wagons", () => {
  const t = windowOf(mono({ lines: [line2], trains: [train({ depot: 9, tiles: [], line: undefined })] }));
  assertEquals(t.find((e) => !!e.dataset.tab).map((e) => e.textContent), ["Trajets", "Dépôts"]);
  assert(t.text().includes("1 train, 1 trajet"), t.text());
  const running = windowOf(mono({ lines: [line2], trains: [train()] }));
  assert(!running.find((e) => e.dataset.mono === "train:3").length);
  running.press("open:4");
  assert(running.find((e) => e.dataset.mono === "train:3").length);
  t.press("depots");
  t.press("set-wagons:3:3");
  t.press("put:3:4");
  t.press("wagons:3");
  t.press("buy");
  assertEquals(t.sent, [
    { type: "mono", op: "wagons", id: 3, wagons: 3 },
    { type: "mono", op: "assign", id: 3, line: 4 },
    { type: "mono", op: "train", depot: 9, wagons: 3 },
  ]);
});

Deno.test("a line takes more than two stops, never a depot", () => {
  const three = { ...line2, orders: [...line2.orders, stop] };
  const t = windowOf(mono({ lines: [three], trains: [train()] }), { line: 4 });
  assert(t.text().includes("Arrêt 3") && t.text().includes("↺"), t.text());
  t.press("add-stop");
  assert(!t.find((e) => e.dataset.mono === "stop:9").length);
  t.press("stop:2");
  t.press("its");
  t.press("home:3");
  assertEquals((t.sent as { orders?: unknown[] }[])[0].orders!.length, 4);
  assertEquals(t.sent[1], { type: "mono", op: "home", id: 3, home: true });
});

Deno.test("a new line: the stations on the map, without a track there it says so", () => {
  const t = windowOf(mono({ lines: [] }));
  t.press("new");
  assertEquals(t.w.shown(), { line: null, train: null, from: null, to: null, picking: true });
  assert(t.w.pickStation(1));
  assert(t.w.pickStation(2));
  assert(t.text().includes("Pas de voie jusqu'à Le Bourg"), t.text());
  assertEquals([t.w.shown()!.from, t.w.shown()!.to], [1, null]);
});

Deno.test("a new line is made with its stops and its first train", () => {
  const track = Object.fromEntries(Array.from({ length: 10 }, (_, x) => [`${x},0`, { h: 0, links: x === 0 ? 1 : x === 9 ? 4 : 5 }]));
  const t = windowOf(mono({ track, lines: [] }));
  t.press("new");
  t.press("pick:1");
  t.press("pick:2");
  t.press("place:new:0");
  t.press("good:new:wood");
  t.press("place:new:1");
  t.press("good:new:any");
  t.press("launch");
  const [made, built] = t.sent as { op: string; orders?: { station: number; take: unknown }[]; line?: number }[];
  assertEquals(made.orders![0].take, ["wood", "any", "wood", "wood"]);
  assertEquals([made.op, made.orders!.map((o) => o.station), built.op, built.line], ["newLine", [1, 2], "train", 10]);
});

Deno.test("the quarter tab: its stations, and the way to the panel", () => {
  const t = screen(game(mono({ trains: [train()] })), "grow"), opened: unknown[] = [];
  const d = new GrowDialog(t.frames, rules, (c) => c, t.on);
  (d as unknown as { state: GameState }).state = t.s;
  d.openTrains = (at) => opened.push(at);
  d.open(5);
  t.press("transport");
  assert(!t.text().includes("En route"), t.text());
  t.press("open-trains");
  assertEquals(opened, [{ station: 1 }]);
});

Deno.test("two places a wagon, each with the good one puts there, the same one or anything", () => {
  const at = (take: string[] | "none", wagons = 2) => windowOf(mono({ lines: [{ ...line, orders: [{ ...stop, take: take as string[] }] }], trains: [train({ wagons })] }), { line: 4 });
  const take = (t: ReturnType<typeof at>) => (t.sent.at(-1) as { orders: { take: string[] | string }[] }).orders[0].take;
  const count = (t: ReturnType<typeof at>) => t.find((e) => e.dataset.mono?.startsWith("place:0:") ?? false).length;
  assertEquals([count(at(["coal"], 1)), count(at(["coal"], 3))], [2, 6]);
  // one good alone is in every place; one of them is changed
  const one = at(["coal"]);
  one.press("place:0:1");
  one.press("good:0:wood");
  assertEquals(take(one), ["coal", "wood", "coal", "coal"]);
  const any = at(["coal", "wood"]);
  any.press("place:0:3");
  any.press("good:0:any");
  assertEquals(take(any), ["coal", "wood", "coal", "any"]);
  const first = at("none");
  first.press("place:0:0");
  first.press("good:0:wood");
  assertEquals(take(first), ["wood"]);
});
