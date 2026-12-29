/** The window "Trains" and the "Trains" tab of a quarter, over the stand-in page. */
import { assert, assertEquals } from "@std/assert";
import { newGrow } from "../../../libs/engine/game/growing.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Mono, MonoTrain } from "../../../libs/engine/game/mono/types.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { GrowDialog } from "../web/js/ui/dialogs/growDialog.ts";
import { planView } from "../web/js/ui/dialogs/monoPlan.ts";
import { doing } from "../web/js/ui/dialogs/monoShared.ts";
import { MonoWindow, type TrainsAt } from "../web/js/ui/dialogs/monoWindow.ts";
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
  return s;
}

/** A window drawn in a stand-in dialog; `sent`: the actions. */
function screen(s: GameState, id: string) {
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = id;
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  let open = false;
  const frames = { root, get: () => open ? frame : undefined, open: () => (open = true, frame), close: () => !(open = false) };
  const sent: unknown[] = [], on = { act: (a: unknown) => sent.push(a) };
  const find = (test: (e: El) => boolean) => dialog.all().filter(test);
  const press = (what: string) => {
    const b = find((e) => e.dataset.mono === what || e.dataset.tab === what)[0] as El & { onclick(): void };
    assert(b, `no button ${what}`);
    assert(!b.disabled, `${what} is off`);
    b.onclick();
  };
  return { s, frames: frames as never, on: on as never, sent, press, find, text: () => body.textContent };
}

function windowOf(m: Mono, at?: TrainsAt) {
  const t = screen(game(m), "trains");
  const w = new MonoWindow(t.frames, rules, t.on, () => null, () => {});
  w.render(t.s);
  w.open(at);
  return t;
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
  assertEquals([say({ depot: 9, tiles: [] }), say({ home: true }), say({ line: undefined })], ["Au dépôt", "Rentre au dépôt", "Sans ligne"]);
});

Deno.test("the plan draws the sections, the taken one, the lamp and the train", () => {
  const track = { "0,0": { h: 0, links: 1 }, "1,0": { h: 0, links: 5 }, "2,0": { h: 0, links: 4 } };
  const p = planView(mono({ track, signals: { "0,0": { side: 0, kind: "block" } }, stations: [], trains: [train({ tiles: ["1,0", "2,0"], at: 0.5 })] }), { train: 3 });
  assertEquals(p.sections.map((s) => s.busy), [false, true]);
  assertEquals(p.signals, [{ x: 0.5, y: 0, free: false }]);
  assertEquals(p.trains.map((t) => [t.label, t.chosen]), [["1", true]]);
});

Deno.test("trains stuck come first, with their count and the hint", () => {
  const trains = [train({ id: 3 }), train({ id: 7, name: "Train 2", why: "stuck", by: 3 })];
  const t = windowOf(mono({ trains }), { train: 7 });
  assertEquals(t.find((e) => e.dataset.tab === "trains")[0].textContent, "Trains (1)");
  assertEquals(t.find((e) => e.dataset.mono?.startsWith("train:") ?? false).map((e) => e.dataset.mono), ["train:7", "train:3"]);
  assert(t.text().includes("voie d'évitement"), t.text());
});

Deno.test("a train is set in its depot only: wagons, line, stops", () => {
  const t = windowOf(mono({ trains: [train()] }), { train: 3 });
  assert(t.text().includes("Rappelle-le au dépôt"));
  t.press("home");
  assertEquals(t.sent, [{ type: "mono", op: "home", id: 3, home: true }]);
  // in the depot: the wagons, the line and its stops, in the tab of the depot
  const d = windowOf(mono({ trains: [train({ depot: 9, tiles: [] })] }), { depot: 9 });
  d.press("inside:3");
  d.press("wagon-more");
  d.press("assign:none");
  d.press("add-stop");
  d.press("stop:2");
  assertEquals((d.sent as { op: string }[]).map((x) => x.op), ["wagons", "assign", "orders"]);
});

Deno.test("a new train is built in a depot, on a line", () => {
  const t = windowOf(mono(), { depot: 9 });
  t.press("wagons:3");
  t.press("to:4");
  t.press("new-train");
  assertEquals(t.sent, [{ type: "mono", op: "train", depot: 9, wagons: 3, line: 4 }]);
});

Deno.test("the stop editor sends the orders of the line, never a depot", () => {
  const t = windowOf(mono(), { line: 4 });
  t.press("add-stop");
  assert(!t.find((e) => e.dataset.mono === "stop:9").length);
  t.press("stop:2");
  assertEquals(t.sent, [{ type: "mono", op: "orders", id: 4, orders: [stop, { station: 2, drop: true, take: "none", until: "done" }] }]);
});

Deno.test("an empty network says its steps", () => {
  const t = windowOf(mono({ stations: [depot], lines: [] }));
  assert(t.text().includes("✓ 2. Un dépôt."), t.text());
  assert(t.text().includes("1. Une gare") && t.text().includes("Pas encore") === false);
});

Deno.test("the quarter tab: its lines, and a new one from its station", () => {
  const t = screen(game(mono({ trains: [train()] })), "grow"), opened: unknown[] = [];
  const d = new GrowDialog(t.frames, rules, (c) => c, t.on);
  (d as unknown as { state: GameState }).state = t.s;
  d.openTrains = (at) => opened.push(at);
  d.open(5);
  t.press("trains");
  assert(t.text().includes("En route vers La Mine") && !t.text().includes("Nouveau train"), t.text());
  t.press("new-line-here");
  t.press("open-trains");
  assertEquals(t.sent, [{ type: "mono", op: "newLine", orders: [{ station: 1, drop: true, take: "none", until: "done" }] }]);
  assertEquals(opened, [{ line: 10 }, undefined]);
});
