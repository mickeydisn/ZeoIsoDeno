/** The window "Ville": its models, its tabs drawn over a small stand-in for the page, and what opens it. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { formatRules } from "../../../libs/engine/game/rules/format.ts";
import { parse, serialize } from "../../../libs/engine/game/saves/save.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { filterGoods, goodsOf, MAX_DOING, doingNow, rankView, townsView, townSummary } from "../web/js/ui/town/model.ts";
import { TownWindow } from "../web/js/ui/town/townWindow.ts";
import type { TownTabDef } from "../web/js/ui/town/tabs.ts";
import { IsoHud } from "../web/js/ui/isoHud.ts";
import { El, page } from "./stand_in_page.ts";

const real = checkRules(JSON.parse(await readGameText())).rules;
const rules = { ...real, settings: { ...real.settings, townTransport: true } };
const say = (code: string) => code;

/** A camp with its fire, two huts, a gatherer's post without worker and a reserve. */
function camp(): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, build: string): Placed => ({ id, build, x: id, y: 0, r: 0, cells: [{ x: id, y: 0 }], age: 1, progress: 1, built: true, store: [], input: [], worker: null } as unknown as Placed);
  s.placed.push(at(100, "campfire"), at(101, "hut"), at(102, "gatherer"), at(103, "woodpile"));
  s.placed.at(-1)!.store.push({ id: "wood", n: 12 });
  return s;
}

function setup(extra: TownTabDef[] = [], s = camp()) {
  page();
  const calls: unknown[] = [];
  const town = new TownWindow({
    say,
    fixer: { build: (id) => calls.push(["build", id]), path: () => {}, set: () => {}, deposit: () => {} },
    pin: (item) => calls.push(["pin", item]),
    open: () => {},
    move: (id) => calls.push(["move", id]),
    remove: (id) => calls.push(["remove", id]),
    others: () => [{ id: "orders", label: "Commandes", go: () => calls.push("orders") }],
    close: () => calls.push("close"),
  }, extra);
  const host = { rules, state: s, act: () => "", arm() {}, tool() {}, ghost() {}, look: (x: number) => calls.push(["look", x]) };
  let root: El;
  const draw = () => {
    root = town.def.body(host as never, draw)[0] as unknown as El;
  };
  draw();
  const find = (test: (e: El) => boolean) => root.all().filter(test);
  const click = (e: El) => (e as unknown as { onclick(): void }).onclick();
  const tabs = () => find((e) => !!e.dataset.tab).map((e) => e.dataset.tab);
  const panel = (id: string) => find((e) => e.dataset.panel === id)[0];
  return { s, town, calls, find, click, tabs, panel, draw, host };
}

Deno.test("the summary counts the inhabitants and the beds; at most three things to do", () => {
  const s = camp(), sum = townSummary(s, rules);
  assertEquals([sum.total, sum.employed + sum.free], [s.citizens.length, s.citizens.length]);
  assert(sum.freeBeds > 0 && sum.beds >= sum.freeBeds);
  const doing = doingNow(s, rules, say);
  assert(doing.length > 0 && doing.length <= MAX_DOING);
  assertEquals(doingNow(newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), rules, say).length <= MAX_DOING, true);
});

Deno.test("the goods: stopped first, then the falling ones; filtered by name and family", () => {
  const goods = goodsOf(camp(), rules), order = ["stopped", "falling", "ok", "idle"];
  const wood = goods.find((g) => g.item === "wood")!;
  assertEquals(wood.stock, 12);
  assert(wood.makers.some((p) => p.def.id === "gatherer"));
  assertEquals(wood.state, "stopped");
  assert(wood.why);
  assertEquals(goods.map((g) => order.indexOf(g.state)), goods.map((g) => order.indexOf(g.state)).sort());
  assert(filterGoods(goods, { family: "all", age: 0, search: "BOI" }).some((g) => g.item === "wood"));
  assertEquals(filterGoods(goods, { family: "workshop", age: 0, search: "" }).includes(wood), false);
});

Deno.test("the rank asks its conditions; no town, no tab of towns", () => {
  const s = camp();
  assert(rankView(s, rules).asks.length > 0);
  assertEquals(townsView(s, rules).towns, []);
  const { tabs } = setup();
  assertEquals(tabs().slice(0, 3), ["apercu", "production", "rang"]);
});

Deno.test("a tab of the list takes its place after Aperçu, and the line on the inhabitants leads to it", () => {
  let drawn = 0, version = 0;
  const extra: TownTabDef = { id: "habitants", label: "Habitants", stamp: () => version, body: () => (drawn++, [new El("p") as unknown as HTMLElement]) };
  const { tabs, find, click, panel, town, draw } = setup([extra]);
  assertEquals(tabs().slice(0, 3), ["apercu", "habitants", "production"]);
  assertEquals(drawn, 0);
  click(find((e) => e.dataset.k === "people")[0]);
  assertEquals([town.tab, drawn, (panel("habitants") as unknown as { hidden: boolean }).hidden, (panel("apercu") as unknown as { hidden: boolean }).hidden], ["habitants", 1, false, true]);
  draw();
  assertEquals(drawn, 1);
  version++;
  draw();
  assertEquals(drawn, 2);
  // without it, no button to nowhere
  assertEquals(setup().find((e) => e.dataset.k === "people"), []);
});

Deno.test("production keeps its lines from one look to the next; a click says who makes and uses the good", () => {
  const { s, town, find, click, draw, calls } = setup();
  town.show("production");
  const line = () => find((e) => e.dataset.good === "wood")[0];
  const before = line();
  s.time += 1;
  draw();
  assert(line() === before);
  click(before.all().find((e) => e.dataset.item === "wood")!);
  const side = () => find((e) => e.classList.contains("town-who"))[0].textContent;
  assert(side().includes("Qui fait") && side().includes("Qui en prend"));
  click(find((e) => e.dataset.k === "pin")[0]);
  assertEquals(calls.at(-1), ["pin", "wood"]);
  click(find((e) => e.dataset.k === "made:gatherer")[0]);
  assertEquals((calls.at(-1) as unknown[])[0], "look");
});

Deno.test("an old save opens every tab", () => {
  const old = { ...JSON.parse(serialize(camp())), version: 6 };
  delete old.city;
  delete old.towns;
  delete old.needs;
  const { state, problems } = parse(JSON.stringify(old));
  assert(state, problems.join());
  const { town, panel } = setup([], state);
  for (const tab of ["apercu", "production", "rang"]) {
    town.show(tab);
    assert(panel(tab).textContent, tab);
  }
});

Deno.test("the flag of the town hall is in the rules and is written back", () => {
  assertEquals(rules.builds.filter((b) => b.townHall).map((b) => b.id), ["totem"]);
  const again = checkRules(JSON.parse(formatRules(rules))).rules;
  assertEquals(again.builds.filter((b) => b.townHall).map((b) => b.id), ["totem"]);
});

/** The screen, without its page: only what the opening of the window touches. */
function screen(s: GameState) {
  const shown = new Set<string>(), grown: number[] = [], opened: number[] = [];
  const hud = Object.assign(Object.create(IsoHud.prototype), {
    state: s,
    rules,
    town: { tab: "apercu", show(tab: string) { this.tab = tab; } },
    windows: { isShown: (id: string) => shown.has(id), toggle: (id: string) => void (shown.delete(id) || shown.add(id)) },
    frames: { close: (id: string) => shown.delete(id), has: (id: string) => shown.has(id) },
    bag: { close() {} },
    trains: { close() {} },
    building: { close() {}, open: (id: number) => opened.push(id) },
    grow: { close() {}, open: (id: number) => grown.push(id) },
    outpost: { close() {} },
    tabs: { select() {} },
    showStrip() {},
  });
  return { hud, shown, opened };
}

Deno.test("the built totem, the tab Ville and the key P open the window of the town", () => {
  const s = camp();
  s.placed.push({ ...s.placed[0], id: 200, build: "totem", built: true }, { ...s.placed[0], id: 201, build: "totem", built: false, progress: 0 });
  const { hud, shown, opened } = screen(s);
  hud.openDepot(201); // a site is not the town hall yet
  assertEquals([shown.has("city"), opened], [false, [201]]);
  hud.openDepot(200);
  assertEquals([shown.has("city"), hud.town.tab], [true, "apercu"]);
  hud.openDepot(200); // it stays open
  assert(shown.has("city"));
  hud.toggleTab("town");
  assertEquals(shown.has("city"), false);
  hud.toggleTab("town");
  assert(shown.has("city"));
  hud.toggleFlows(); // key P: from "Aperçu" to "Production", then closed
  assertEquals([shown.has("city"), hud.town.tab], [true, "production"]);
  hud.toggleFlows();
  assertEquals(shown.has("city"), false);
  hud.toggleFlows();
  assertEquals([shown.has("city"), hud.town.tab], [true, "production"]);
});

Deno.test("Aperçu: the state of the age, whole; production says what reserves hold", () => {
  const { panel, find } = setup();
  assert(find((e) => !!e.dataset.monument).length === 0); // the totem cannot be placed yet
  for (const text of ["Âge 1 → 2", "Recherches", "Ressources", "Monument"]) assert(panel("apercu").textContent.includes(text), text);
  const wood = goodsOf(camp(), rules).find((g) => g.item === "wood")!;
  assert(wood.held === 12 && wood.cap > 12, `${wood.held} / ${wood.cap}`);
});
