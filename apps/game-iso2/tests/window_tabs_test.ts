/** The tabs of the windows of the buildings, demolition by one click, and sending people away. */
import { assert, assertEquals } from "@std/assert";
import { grow } from "../../../libs/engine/generator/building/grow/grow.ts";
import { layoutOf } from "../../../libs/engine/generator/building/grow/layout.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { growCost, merged, newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { partBuild } from "../../../libs/engine/game/work/tableWork.ts";
import type { Action, BuildConfSet, Citizen, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";
import { GrowChoice } from "../web/js/play/growing/growChoice.ts";
import { BuildingDialog } from "../web/js/ui/building/buildingDialog.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { El, page } from "./stand_in_page.ts";

const real = checkRules(JSON.parse(await readOldHousesText())).rules;
const rules = { ...real, builds: real.builds.map((b) => b.grows ? { ...b, grows: { ...b.grows, kinds: b.grows.kinds.map((k) => ({ ...k, seconds: 0.1, unlock: undefined })) } } : b) };
console.warn = () => {};

const placed = (id: number, build: string, more: Partial<Placed> = {}): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: rules.builds.find((b) => b.id === build)!.age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });

/** A window of one kind of building over a stand-in page; `state` may be changed, then `draw`. */
function open(p: Placed, more: Partial<GameState> = {}) {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 4, placed: [p], citizens: [], player: { ...s.player, x: p.x, y: p.y }, ...more });
  const grows = !!rules.builds.find((b) => b.id === p.build)!.grows;
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = grows ? "grow" : "building";
  root.append(dialog);
  dialog.append(body, foot);
  let shut = () => {};
  const frame = { root: dialog, body, foot };
  const frames = { root, get: () => frame, open: (_: string, o: { onClose: () => void }) => (shut = o.onClose, frame), close: () => shut() };
  const sent: unknown[] = [];
  const on = { act: (a: unknown) => sent.push(a), set: (id: number, set: unknown) => sent.push({ id, set }), remove: (id: number) => sent.push({ remove: id }), build() {}, deposit() {}, take() {} };
  const d = grows ? new GrowDialog(frames as never, rules, (c) => c, on as never) : new BuildingDialog(frames as never, rules, (c) => c, on as never);
  (d as unknown as { state: GameState }).state = s;
  const find = (test: (e: El) => boolean) => dialog.all().filter(test);
  /** The panel of a limit, outside the tab. */
  const pop = () => root.all().find((e) => e.classList.contains("bw-pop"));
  const press = (test: (e: El) => boolean) => {
    const b = find(test)[0] ?? pop()?.all().find(test);
    assert(b, "no such button");
    (b as unknown as { onclick?(): void }).onclick?.();
    root.fire("click", { target: b, shiftKey: false });
  };
  return { s, d, sent, find, pop, press, body, foot, draw: () => d.render(s), tabs: () => find((e) => e.attrs.role === "tab").map((e) => e.textContent), tab: (id: string) => press((e) => e.dataset.tab === id) };
}

function tabsOf(build: string, work = ""): string[] {
  const def = rules.builds.find((b) => b.id === build)!;
  const p = placed(5, build, def.grows ? { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } } : {});
  // a composed workshop with one of its trades built
  const kind = def.grows?.kinds.find((k) => k.id === work);
  const part = kind && placed(6, partBuild(rules, build, work, kind.gives!.work!.build), { part: { of: 5, kind: work, n: 1 } });
  const t = open(p, part ? { placed: [p, part] } : {});
  t.d.open(5);
  const names = t.tabs();
  // every tab draws, with no word of the old settings, and every button has a name
  for (const id of t.find((e) => e.attrs.role === "tab").map((e) => e.dataset.tab)) {
    t.tab(id);
    const text = t.body.textContent;
    assert(!/Servi\b|Échanges/.test(text), `${build} ${id}: ${text}`);
    for (const b of t.find((e) => e.tag === "button" && !e.textContent.trim())) assert(b.attrs["aria-label"], `${build} ${id} ${b.className}`);
  }
  return names;
}

Deno.test("each type of building has its tabs: what it does, how it is set, how to improve it", () => {
  const expected: Record<string, string[]> = {
    woodpile: ["Réserve", "Transport", "Bâtir ici"],
    grow_store2: ["Réserve", "Transport", "Bâtir ici"],
    carpenter: ["Travail", "Bâtir ici"],
    gatherer: ["Travail", "Bâtir ici"],
    grow_craft2: ["Ateliers", "Bâtir ici"],
    cabane_a: ["Habitants", "Bâtir ici"],
    grow_timber: ["Habitants", "Bâtir ici"],
    grow_research2: ["Recherche", "Réserve", "Transport", "Bâtir ici"],
    pen_goat: ["Travail", "Bêtes", "Bâtir ici"],
    beltarm: ["Réglages", "Bâtir ici"],
    // one tab: no tab bar
    banc: [],
  };
  for (const [build, names] of Object.entries(expected)) assertEquals(tabsOf(build), names, build);
  assertEquals(tabsOf("grow_craft2", "carpenter"), ["Ateliers", "Bâtir ici"], "craft2");
  assertEquals(tabsOf("grow_harvest1", "wood"), ["Ateliers", "Transport", "Bâtir ici"], "harvest");
  assertEquals(tabsOf("grow_farm2", "kitchen"), ["Ateliers", "Bâtir ici"], "farm");
  assertEquals(tabsOf("launchpad")[0], "Capsule");
});

/** The camp of craftsmen with its carpenter. */
function camp() {
  const g = rules.builds.find((b) => b.id === "grow_craft2")!.grows!, build = g.kinds.find((k) => k.id === "carpenter")!.gives!.work!.build;
  const p = placed(5, "grow_craft2", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } });
  const part = placed(6, partBuild(rules, "grow_craft2", "carpenter", build), { part: { of: 5, kind: "carpenter", n: 1 } });
  const t = open(p, { placed: [p, part] });
  t.d.open(5);
  return { ...t, part };
}
const switches = (t: ReturnType<typeof open>) => t.find((e) => e.attrs.role === "switch");

Deno.test("each trade has its switch in « Ateliers »: one click, the row is not picked, the scroll stays", () => {
  const t = camp();
  assertEquals(switches(t).map((e) => [e.attrs["aria-checked"], e.attrs["aria-label"].split(" : ")[1]]), [["true", "en marche, arrêter"]]);
  t.body.scrollTop = 40;
  t.press((e) => e.attrs.role === "switch");
  assertEquals(t.sent, [{ id: 6, set: { off: true } }]);
  t.part.conf = { off: true };
  t.s.time += 2, t.draw();
  assertEquals(switches(t).map((e) => [e.attrs["aria-checked"], e.attrs["aria-label"].split(" : ")[1]]), [["false", "arrêté, reprendre"]]);
  assert(!t.find((e) => e.classList.contains("bw-row"))[0].classList.contains("on"));
  assert(t.find((e) => e.classList.contains("bw-part"))[0].classList.contains("off"));
  assertEquals(t.body.scrollTop, 40);
  t.sent.length = 0;
  t.press((e) => e.attrs.role === "switch");
  assertEquals(t.sent, [{ id: 6, set: { off: false } }]);
});

/** The buttons of the limits and of the place in line, of the part or building `id`. */
function settings(t: ReturnType<typeof open>, id: number) {
  const named = (end: string) => t.find((e) => e.attrs["aria-label"]?.endsWith(end) === true)[0];
  const priority = () => t.find((e) => e.dataset.focus === "priority");
  // the game takes what was sent, then draws again
  const take = () => {
    const q = t.s.placed.find((p) => p.id === id)!;
    for (const a of t.sent.splice(0) as { set: BuildConfSet }[]) t.s.placed = reduce(t.s, { type: "configure", id: q.id, set: a.set }, rules).state.placed;
    t.s.time += 2, t.draw();
  };
  return { named, priority, take, limit: () => t.find((e) => e.dataset.do?.startsWith("limit:") === true)[0] };
}

/** Every setting of a workshop is reached in the tab shown. */
function setAll(t: ReturnType<typeof open>, id: number) {
  const c = settings(t, id);
  assertEquals(switches(t).length, 1);
  // the place in line goes round: comme les autres, avant, après, comme les autres
  const seen: unknown[] = [];
  for (const [now, next] of [["comme", 2], ["avant", 0], ["après", 1]] as const) {
    assertEquals(c.priority().length, 1);
    assert(c.priority()[0].attrs["aria-label"].startsWith(`Priorité : ${{ comme: "Comme les autres", avant: "Avant", après: "Après" }[now]}`), c.priority()[0].attrs["aria-label"]);
    const at = (next + 2) % 3;
    assert([["▼", "=", "▲"][at], `Priorité : ${["Après", "Comme les autres", "Avant"][at]}`].includes(c.priority()[0].textContent), c.priority()[0].textContent);
    t.press((e) => e.dataset.focus === "priority");
    seen.push(...t.sent);
    assertEquals(t.sent, [{ id, set: { priority: next } }]);
    c.take();
  }
  assertEquals(seen.length, 3);
  const limit = () => c.limit().textContent.split("/ ")[1];
  const step = (way: string) => {
    t.press((e) => e.dataset.do?.startsWith("limit:") === true);
    t.press((e) => e.dataset.limit === way);
    // the panel stays, a second click on the bar shuts it
    t.press((e) => e.dataset.do?.startsWith("limit:") === true);
    assertEquals(t.pop(), undefined);
    c.take();
  };
  assertEquals(limit(), "∞");
  step("more");
  assertEquals(limit(), "60");
  step("none");
  assertEquals(limit(), "∞");
  t.press((e) => e.dataset.do?.startsWith("limit:") === true);
  assert(t.pop()!.textContent.includes("copier les réglages"));
  const input = t.pop()!.all().find((e) => e.tag === "input")!;
  input.value = "30";
  input.fire("keydown", { key: "Enter" });
  c.take();
  assertEquals(limit(), "30");
}

Deno.test("one tab holds it all: each trade is switched, ranked and limited in its row of « Ateliers »", () => {
  const t = camp();
  setAll(t, 6);
  assert(!t.find((e) => e.classList.contains("bw-row"))[0].classList.contains("on"));
});

Deno.test("a single workshop is switched, ranked and limited in « Travail », with the keys to copy it in the panel of a limit", () => {
  const t = open(placed(5, "carpenter"));
  t.d.open(5);
  setAll(t, 5);
  t.press((e) => e.attrs.role === "switch");
  assertEquals(t.sent, [{ id: 5, set: { off: true } }]);
});

Deno.test("the keyboard stays on the place in line once it has changed", () => {
  const t = camp();
  const button = () => t.find((e) => e.dataset.focus === "priority")[0];
  const focused: El[] = [];
  const before = button();
  Object.assign(globalThis.document, { activeElement: before });
  Object.assign(t.body, { querySelectorAll: () => t.body.all().filter((e) => e.tag === "button") });
  const focus = El.prototype.focus;
  El.prototype.focus = function (this: El) {
    focused.push(this);
  };
  try {
    t.part.conf = { priority: 2 };
    t.s.time += 2, t.draw();
  } finally {
    El.prototype.focus = focus;
  }
  assert(button() !== before);
  assertEquals(focused, [button()]);
});

Deno.test("the tab chosen stays when the game draws again", () => {
  const t = open(placed(5, "woodpile"));
  t.d.open(5);
  t.tab("transport");
  t.s.time += 5;
  t.draw();
  assertEquals(t.find((e) => e.attrs["aria-selected"] === "true").map((e) => e.textContent), ["Transport"]);
});

/** A timber house with its pieces, its real choice on the building, and a clock moved by hand. */
function house() {
  const cfg = BUILDINGS.grow_house2;
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { placed: [], citizens: [], age: 3 });
  s.inventory = { ...s.inventory, size: 400 };
  s.placed.push(placed(50, "grow_timber", { x: 10, y: 10, cells: [{ x: 10, y: 10 }], grow: newGrow(7, 0, 1) }));
  const p = () => s.placed.find((q) => q.id === 50)!;
  const act = (a: Action) => (s = reduce(s, a, rules).state);
  const step = () => {
    const r = reduce(s, { type: "tick", dt: 0.5 }, rules);
    s = r.state;
    for (const e of r.events) if (e.type === "growReady") act({ type: "grown", id: e.id, answer: grow(cfg, e.ask) });
  };
  step();
  for (const k of ["yard", "rooms", "yard", "rooms"]) {
    act({ type: "growOrder", id: 50, units: [{ kind: k, n: 1 }] });
    p().input.push(...growCost(rules.builds.find((b) => b.id === "grow_timber")!.grows!, merged([k]), p().grow!.done));
    step(), step();
  }
  let clock = 0;
  const choice = new GrowChoice({ state: () => s, rules: () => rules, ground: () => undefined, config: () => cfg, now: () => clock, tiles: () => layoutOf(cfg, p().grow!.names, p().grow!.grown, p().grow!.closed).map((t) => ({ ...t, x: t.x + 10, y: t.y + 10 })), layout: (_, a) => Promise.resolve(layoutOf(cfg, a.names, a.grown, a.closed)), grow: (ask, done) => done(grow(cfg, ask)) });
  const t = open(p(), s);
  const d = t.d as GrowDialog;
  d.choice = choice;
  d.open(50);
  t.tab("amelioration");
  t.press((e) => e.dataset.mode === "down");
  const card = (kind: string) => t.find((e) => e.dataset.do === `minus:${kind}`)[0];
  const click = async (kind: string) => {
    t.press((e) => e.dataset.do === `minus:${kind}`);
    choice.update();
    await new Promise((done) => setTimeout(done, 0));
    choice.update();
    t.d.render(t.s);
  };
  const wait = (ms: number) => (clock += ms, choice.update());
  const removals = () => t.sent.filter((a) => (a as Action).type === "growRemove") as { units: number[] }[];
  return { t, choice, card, click, wait, removals };
}

Deno.test("demolish a composed building: one click, the order leaves 3 s after the last one", async () => {
  const h = house();
  assertEquals(h.choice.picking, true);
  assert(h.card("rooms").textContent.includes("×2"));
  await h.click("rooms");
  assert(h.t.foot.textContent.includes("dans 3 s"), h.t.foot.textContent);
  h.wait(2000);
  assertEquals(h.removals(), []);
  // one more restarts the three seconds
  await h.click("rooms");
  h.wait(2000);
  assertEquals(h.removals(), []);
  h.wait(1100);
  assertEquals(h.removals().map((a) => a.units.length), [2]);
  h.wait(5000);
  assertEquals(h.removals().length, 1, "once");
});

Deno.test("demolish: « Annuler » takes it back, closing the window sends it at once", async () => {
  const h = house();
  await h.click("rooms");
  h.t.press((e) => e.dataset.do === "unpick");
  h.wait(5000);
  assertEquals(h.removals(), []);
  await h.click("rooms");
  h.t.d.close();
  assertEquals(h.removals().map((a) => a.units.length), [1]);
  assertEquals(h.choice.id, null);
});

Deno.test("demolish a classic building: one card, 3 s to cancel, closing sends it", () => {
  const t = open(placed(5, "banc"));
  const d = t.d as BuildingDialog, timers: (() => void)[] = [];
  d.wait.later = (f) => timers.push(f);
  d.open(5);
  const down = () => t.press((e) => e.dataset.down === "1");
  down();
  assert(t.foot.textContent.includes("dans 3 s"), t.foot.textContent);
  assertEquals(t.sent, []);
  t.press((e) => e.textContent === "Annuler" && e.tag === "button");
  assertEquals([t.sent, t.foot.textContent], [[], ""]);
  down();
  timers.at(-1)!();
  assertEquals(t.sent, [{ remove: 5 }]);
  down();
  d.close();
  assertEquals(t.sent, [{ remove: 5 }, { remove: 5 }]);
});

const person = (id: number, home: number): Citizen => ({ id, name: `P${id}`, home, job: null, x: 0, y: 0, phase: "idle" }) as unknown as Citizen;

Deno.test("inhabited: the card says so; « − » sends one away, the last one of the village asks twice", () => {
  const t = open(placed(5, "cabane_a"), { citizens: [person(1, 5), person(2, 5)] });
  t.d.open(5);
  assertEquals(t.tabs(), ["Habitants", "Bâtir ici"]);
  t.tab("amelioration");
  const card = t.find((e) => e.dataset.down === "1")[0];
  assert(card.disabled && !!card.all().find((e) => e.classList.contains("why"))?.textContent, card.textContent);
  t.tab("habitants");
  const minus = () => t.press((e) => e.dataset.away !== undefined);
  minus();
  assertEquals(t.sent, [{ type: "sendAway", id: 5, kind: "villager", n: 1 }]);
  t.s.citizens = [person(1, 5)];
  t.sent.length = 0;
  t.draw();
  t.s.time += 2, t.draw();
  minus();
  assertEquals(t.sent, []);
  assert(t.body.textContent.includes("Dernier habitant : touche encore pour confirmer"));
  minus();
  assertEquals(t.sent, [{ type: "sendAway", id: 5, kind: "villager", n: 1 }]);
});

Deno.test("« Vider la maison » closes every bed, then sends everyone away; « + » opens a bed again", () => {
  const t = open(placed(5, "cabane_a"), { citizens: [person(1, 5), person(2, 5), person(3, 99)] });
  t.d.open(5);
  t.tab("amelioration");
  const empty = () => t.press((e) => e.dataset.home === "empty");
  // somebody would leave the village: a second click
  empty();
  assertEquals(t.sent, []);
  assert(t.body.textContent.includes("2 habitants quitteront le village"), t.body.textContent);
  empty();
  assertEquals(t.sent, [{ id: 5, set: { beds: 0 } }, { type: "sendAway", id: 5, n: 2 }]);
  t.sent.length = 0;
  t.s.placed[0].conf = { beds: 0 };
  t.s.citizens = [person(3, 99)];
  t.s.time += 2, t.draw();
  t.tab("habitants");
  t.press((e) => e.attrs["aria-label"] === "Ouvrir un lit");
  assertEquals(t.sent, [{ id: 5, set: { beds: 1 } }]);
});
