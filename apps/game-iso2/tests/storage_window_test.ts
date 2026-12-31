/** The inventory and the filters of a storage, drawn over the stand-in page of the growing window's tests. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { itemAge } from "../../../libs/engine/game/sites/levels.ts";
import type { Action, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { ageWhy, misplaced, overAge, roomFor, stackSorts, storageFor } from "../../../libs/engine/game/goods/stacks.ts";
import { refusal, reserveTab } from "../web/js/ui/quarter/inventoryTab.ts";
import { carriersPart } from "../web/js/ui/quarter/transportTab.ts";
import { newUi, type Win } from "../web/js/ui/parts/win.ts";
import type { BuildDef, GameState, Rules } from "../../../libs/engine/game/types.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

type Pressed = El & { onclick(): void };

function view(s: GameState, p: Placed, def: BuildDef, sent: unknown[] = []): Win {
  const on = { act: (a: Action) => sent.push(a), deposit: (id: number, item: string, n: number) => sent.push({ deposit: id, item, n }) };
  return { s, rules: rules as Rules, say: (c) => c, on: on as never, p, def, ui: newUi(), redraw() {}, close() {} };
}
const box = (list: HTMLElement[]): El => {
  const e = new El("div");
  e.append(...list as unknown as El[]);
  return e;
};
/** What the gauge says on hover. */
const hover = (e: El): string => (e.all().find((x) => x.attrs.role === "progressbar") as unknown as { title: string }).title;
const all = (e: El, test: (e: El) => boolean) => e.all().filter(test);

Deno.test("filters: squares keep their place; the one picked gets quantities that set the right conf", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.role === "depot")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [{ id: "stone", n: 3 }], input: [], worker: null, supply: null, conf: { stacks: { wood: 1 } } };
  s.placed.push(p);
  s.stats.produced.wood = 1;
  const sent: unknown[] = [], v = view(s, p, def, sent);
  // the line of the rules opened: a click picks a good
  v.ui.open = ["rules"];
  const draw = () => box(reserveTab(v));
  const ids = () => all(draw(), (e) => !!e.dataset.choose).map((e) => e.dataset.choose);
  const order = ids();
  assert(order.includes("wood") && order.includes("stone"));
  const square = (id: string) => all(draw(), (e) => e.dataset.choose === id)[0];
  assert(square("wood").classList.contains("yes") && square("stone").classList.contains("off"));
  (square("stone") as Pressed).onclick();
  assertEquals(v.ui.item, "stone");
  const press = (way: string, n = 0) => all(draw(), (e) => e.dataset.change === way)[n] as Pressed;
  // refused: no number yet, one click takes it
  assertEquals(all(draw(), (e) => e.dataset.change === "more"), []);
  const rule = (id: string) => all(draw(), (e) => e.dataset.rule === id)[0] as Pressed;
  rule("take").onclick();
  assertEquals(sent, [{ type: "configure", id: 7, set: { stacks: { wood: 1, stone: 1 } } }]);
  p.conf = { stacks: { stone: 1, wood: 99 } };
  assertEquals(ids(), order);
  assert(press("more").disabled);
  // one stack is the least: to stop taking it is « Refuser »
  assert(press("less").disabled);
  p.conf = { stacks: { stone: 2, wood: 99 } };
  press("less").onclick();
  assertEquals((sent[1] as { set: unknown }).set, { stacks: { stone: 1, wood: 99 } });
  // what is always left: the next step up
  p.conf = { stacks: { stone: 1, wood: 1 } };
  press("more", 1).onclick();
  assertEquals((sent[2] as { set: unknown }).set, { keep: { stone: 10 } });
  // the carriers and the place in line are in the tab of transport, read by the window as anywhere
  assertEquals(all(draw(), (e) => !!e.dataset.set), []);
  const sets = all(box(carriersPart(v)), (e) => !!e.dataset.set).map((e) => e.dataset.set);
  assertEquals(sets, ["flow:normal", "flow:in", "flow:out", "priority:0", "priority:1", "priority:2"]);
  const text = draw().textContent;
  assert(!text.includes("Servi") && !text.includes("Échanges"), text);
  p.conf = {};
  assert(draw().textContent.includes("Prend tout"));
});

Deno.test("one good is refused: out of the choice, else crossed out alone; a click takes it again", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.role === "depot")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [{ id: "stone", n: 3 }], input: [], worker: null, supply: null };
  s.placed.push(p);
  const sent: { set: unknown }[] = [], v = view(s, p, def, sent);
  v.ui.open = ["rules"];
  v.ui.item = "stone";
  const choose = (rule: string) => (all(box(reserveTab(v)), (e) => e.dataset.rule === rule)[0] as Pressed).onclick();
  choose("refuse");
  assertEquals(sent[0].set, { stacks: null, refuse: ["stone"] });
  p.conf = { refuse: ["wood", "stone"] };
  assertEquals([refusal(v, "stone"), refusal(v, "fiber")], ["les filtres la refusent", ""]);
  choose("take");
  assertEquals(sent[1].set, { refuse: ["wood"] });
  p.conf = { stacks: { wood: 1, stone: 1 } };
  choose("refuse");
  assertEquals(sent[2].set, { stacks: { wood: 1 } });
});

Deno.test("inventory: a square takes, the bag puts in, what is refused is grey with its reason", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.role === "depot")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [{ id: "stone", n: 3 }], input: [], worker: null, supply: null, conf: { stacks: { wood: 1 } } };
  s.placed.push(p);
  s.inventory = { ...s.inventory, slots: [{ id: "wood", n: 4 }, { id: "stone", n: 2 }] as never };
  const sent: unknown[] = [];
  const body = box(reserveTab(view(s, p, def, sent)));
  assertEquals(all(body, (e) => !!e.dataset.take).map((e) => e.dataset.take), ["stone"]);
  const [wood, stone] = all(body, (e) => !!e.dataset.deposit);
  assert(!wood.disabled && stone.disabled);
  assert(stone.attrs["aria-label"].endsWith("les filtres la refusent"), body.textContent);
  (all(body, (e) => e.textContent === "Tout ranger ici" && e.tag === "button")[0] as Pressed).onclick();
  assertEquals(sent, [{ deposit: 7, item: "wood", n: 4 }]);
});

Deno.test("a depot of age 1 offers items of age 1 only and has no line of carriers", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.id === "grow_store1")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  s.placed.push(p);
  for (const i of rules.items) s.stats.produced[i.id] = 1;
  const setting = view(s, p, def);
  setting.ui.open = ["rules"];
  const filters = box(reserveTab(setting));
  const offered = all(filters, (e) => !!e.dataset.choose).map((e) => e.dataset.choose!);
  assert(offered.length > 0);
  assert(offered.every((id) => itemAge(rules, id) === 1));
  const body = box(reserveTab(view(s, p, def)));
  assert(/Âge 1 : 0 \/ (\d+) pièces, \1 libres/.test(hover(body)), hover(body));
  assert(!body.textContent.includes("Porteurs :"));
});

Deno.test("places of age N hold things of age N only; what is misplaced stays, and is said", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const g = rules.builds.find((b) => b.id === "grow_store2")!;
  // the base places of age 2 and one unit of age 1
  const p: Placed = { id: 7, build: g.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { done: [{ kind: "stock", n: 1 }] } as Placed["grow"] };
  s.placed.push(p);
  const [unit, base] = [roomFor(rules, p, "wood"), roomFor(rules, p, "plank")];
  assert(unit > 10 && base > 10);
  assertEquals(roomFor(rules, p, "steel"), 0);
  p.store = [{ id: "wood", n: unit - 10 }, { id: "plank", n: base - 10 }];
  assertEquals([roomFor(rules, p, "wood"), roomFor(rules, p, "stone"), roomFor(rules, p, "cutstone")], [10, 10, 10]);
  // the unit's places are for its list, whatever the age; the base ones for their age
  const sorts = stackSorts(rules, { ...p, conf: { stacks: { wood: 1, plank: 1 } } });
  assertEquals(sorts.map((x) => [!!x.accepts, x.age, x.used]), [[true, Infinity, 1], [false, 2, 1]]);
  const [own, plain] = sorts.map((x) => x.total);
  assertEquals(overAge(rules, p, { plank: plain + 1 }), { age: 2, total: plain });
  assertEquals(overAge(rules, p, { plank: plain, wood: own }), null);
  assertEquals(overAge(rules, p, { plank: plain, wood: own + 1 }), { age: 1, total: own });
  const draw = () => {
    const e = box(reserveTab(view(s, p, g)));
    return `${hover(e)} ${e.textContent}`;
  };
  assert(draw().includes(`Tas couverts : ${unit - 10} / ${unit} pièces, 10 libres`) && draw().includes(`${base - 10} / ${base} pièces, 10 libres`), draw());
  // a save of before: wood in a storage with no place of age 1
  p.grow!.done = [{ kind: "granary", n: 1 }];
  assertEquals(misplaced(rules, p), [{ id: "wood", n: unit - 10 }]);
  // the misplaced wood lies on places that bread could use
  assertEquals([roomFor(rules, p, "wood"), roomFor(rules, p, "plank")], [0, 10]);
  assert(roomFor(rules, p, "bread") > 0);
  assert(draw().includes(`à ranger ailleurs : Bois (${unit - 10})`), draw());
});

Deno.test("a refusal says why: no place of that age and what to build, or the places of that age are full", () => {
  const store = (build: string, store: Placed["store"], done: { kind: string; n: number }[] = []): Placed =>
    ({ id: 7, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store, input: [], worker: null, supply: null, grow: { done } as unknown as Placed["grow"] });
  const said = (d: Placed[], item: string) => { const w = ageWhy(rules, d, item); return w && [w.code, w.vars?.build]; };
  // a town with the first depot only: the storage whose list has the item is said
  assertEquals(said([store("grow_store1", [])], "plank"), ["store_no_kind", "Réserve (Les greniers)"]);
  assertEquals(said([store("grow_store2", [])], "wood"), ["store_no_kind", "Tas couverts (Les greniers)"]);
  assertEquals(said([store("grow_store2", [{ id: "wood", n: roomFor(rules, store("grow_store2", [], [{ kind: "stock", n: 1 }]), "wood") }], [{ kind: "stock", n: 1 }])], "wood"), ["store_kind_full", "Tas couverts (Les greniers)"]);
  assertEquals(said([store("grow_store2", [])], "plank"), null);
  // an item on no list: the places are told by its age
  assertEquals(said([store("grow_store2", [])], "torch")?.[0], "store_no_age");
  // every age has a storage that takes it, whatever the plain ones hold
  for (const i of rules.items) if (!i.tool) assert(storageFor(rules, itemAge(rules, i.id)), i.id);
  for (const id of ["woodpile", "granary", "warehouse"]) assertEquals(said([{ ...store(id, []), grow: undefined }], "steel"), null);
});
