/** The window of a growing building, drawn over a small stand-in for the page: rows, recipes, limits, crew. */
import { growClick } from "../web/js/ui/quarter/growActions.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules, say } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { partBuild, tableBuilds } from "../../../libs/engine/game/work/tableWork.ts";
import type { BuildConfSet, Placed } from "../../../libs/engine/game/types.ts";
import { CHECKING, closedWhy, kindAge } from "../web/js/ui/quarter/growView.ts";
import { crewClick, readLimit, tickRecipe } from "../web/js/ui/quarter/growOrder.ts";
import { GrowDialog } from "../web/js/ui/quarter/growDialog.ts";
import { kindGains, levelLines, intoLines } from "../../../libs/web/gameUi/build/gains.ts";
import { bonusLines } from "../web/js/ui/quarter/quarterTab.ts";
import { folds } from "../web/js/ui/quarter/buildGroups.ts";
import { familiesSaid } from "../web/js/ui/quarter/quarterModel.ts";
import { improveCards } from "../web/js/ui/building/improve.ts";
import { grow } from "../../../libs/engine/generator/building/grow/grow.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import type { GrowAnswer, GrowAsk } from "../../../libs/engine/game/growing/types.ts";
import { GrowChoice } from "../web/js/play/growing/growChoice.ts";
import { El, page } from "./stand_in_page.ts";
import { readOldHousesText } from "../../../libs/engine/game/tests/oldHouses.ts";

const rules = checkRules(JSON.parse(await readOldHousesText())).rules;

/** A camp of craftsmen with its flat stone and its fire, and what the window asks of the game. */
function setup() {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, build: string, more: Partial<Placed>): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!;
  const kind = (build: string) => g.kinds.find((k) => k.gives?.work?.build === build)!.id;
  const done = [{ kind: kind("slab"), n: 1 }, { kind: kind("hearth"), n: 1 }, { kind: "worker", n: 2 }];
  s.placed.push(at(100, "grow_craft1", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done } }));
  done.slice(0, 2).forEach((d, i) => {
    const w = g.kinds.find((k) => k.id === d.kind)!.gives!.work!;
    s.placed.push(at(101 + i, partBuild(rules, "grow_craft1", d.kind, w.build), { part: { of: 100, kind: d.kind, n: i ? 1 : 3 }, conf: { crew: 1 } }));
  });
  const calls: unknown[] = [];
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const frames = { root, get: () => ({ root: dialog, body, foot }), close: () => {} };
  const on = { act: (a: unknown) => calls.push(a), set: (id: number, set: unknown) => calls.push({ id, set }), deposit() {}, take() {} };
  const d = new GrowDialog(frames as never, rules, (code) => code, on as never);
  d.id = 100;
  d.render(s);
  const find = (test: (e: El) => boolean) => dialog.all().filter(test);
  const click = (e: El) => root.fire("click", { target: e, shiftKey: false });
  /** The field of the panel of a limit, outside the tab. */
  const field = () => root.all().find((e) => e.tag === "input");
  const part = (id: number) => find((e) => e.dataset.part === String(id))[0];
  const does = (id: number, what: string) => part(id).all().find((e) => e.dataset.do === what)!;
  const press = (test: (e: El) => boolean) => (find(test)[0] as unknown as { onclick(): void }).onclick();
  const tab = (name: string) => press((e) => e.dataset.tab === name);
  return { s, d, calls, find, field, click, part, does, press, tab, slab: s.placed.find((p) => p.id === 101)! };
}

Deno.test("the window has its tabs, one row for each work part, and nothing that unfolds", () => {
  const { find, part, tab } = setup();
  assertEquals(find((e) => e.attrs.role === "tab").map((e) => e.textContent), ["Ateliers", "Bâtir ici"]);
  assertEquals(find((e) => e.classList.contains("bw-row")).length, 2);
  assert(part(101) && part(102));
  const named = () => {
    assertEquals(find((e) => e.tag === "details"), []);
    for (const b of find((e) => e.tag === "button" && !e.textContent.trim())) assert(b.attrs["aria-label"], b.className);
  };
  named();
  // the size only, in its own tab: no number of workers for the whole building
  tab("amelioration");
  named();
  assertEquals(find((e) => e.dataset.group === "meters").length, 1);
});

Deno.test("recipes are ticked one by one, and one stays", () => {
  assertEquals(tickRecipe([{ id: "a", on: true }, { id: "b", on: false }], "b"), ["a", "b"]);
  assertEquals(tickRecipe([{ id: "a", on: true }, { id: "b", on: false }], "a"), null);
  const { s, d, part, click, calls, find, slab: kiln } = setup();
  const lines = () => part(101).all().filter((e) => e.dataset.recipe);
  const ids = () => lines().map((e) => e.dataset.recipe);
  const all = tableBuilds(rules, kiln).map((b) => b.id.split("~")[1]).filter((id) => !rules.recipes.find((r) => r.id === id)!.needs)
    .filter((id) => { // nothing of a later age
      const r = rules.recipes.find((r) => r.id === id)!;
      return Math.max(itemAge(rules, r.out.id), ...r.in.map((i) => itemAge(rules, i.id))) <= s.age;
    });
  assert(!all.includes("solar_fixed"));
  assert(all.length > 1);
  assertEquals(ids(), all);
  const tick = (i: number) => lines()[i];
  // the name and what it takes are said
  assert(tick(0).attrs["aria-label"].includes(rules.recipes.find((r) => r.id === all[0])!.name));
  assert(/\(\d+ /.test(tick(0).attrs["aria-label"]));
  assertEquals(tick(0).attrs["aria-disabled"], "true");
  click(tick(0)); // the only one ticked
  assertEquals(calls, []);
  click(tick(1));
  const recipes = (calls[0] as { set: { recipes: string[] } }).set.recipes;
  assertEquals(recipes, all.slice(0, 2));
  kiln.conf = { ...kiln.conf, recipes };
  s.time += 2;
  d.render(s);
  assertEquals(ids(), all);
  assertEquals(tick(0).attrs["aria-disabled"], "false");
  // the row was not picked by these clicks
  assertEquals(find((e) => e.classList.contains("bw-row") && e.classList.contains("on")), []);
});

Deno.test("the limits shown are those of the recipes made, and one that is set is kept when its recipe is unticked", () => {
  const { s, d, part, click, field, calls, slab: kiln } = setup();
  const second = part(101).all().filter((e) => e.dataset.recipe)[1], other = second.dataset.recipe!;
  assert(!second.classList.contains("on"));
  const made = rules.recipes.find((r) => r.id === other)!.out.id;
  const limit = () => part(101).all().find((e) => e.dataset.do === `limit:${made}`)!;
  assertEquals(limit(), undefined);
  kiln.conf = { ...kiln.conf, recipes: [tableBuilds(rules, kiln)[0].id.split("~")[1], other] };
  s.time += 2;
  d.render(s);
  click(limit());
  const input = field()!;
  input.value = "30";
  input.fire("keydown", { key: "Enter" });
  const set = (calls[0] as { set: BuildConfSet }).set;
  const run = (more: BuildConfSet) => reduce(s, { type: "configure", id: kiln.id, set: more }, rules).state;
  let after = run(set);
  const first = tableBuilds(rules, kiln)[0].id.split("~")[1];
  for (const recipes of [[first, other], [first]]) after = reduce(after, { type: "configure", id: kiln.id, set: { recipes } }, rules).state;
  assertEquals(after.placed.find((p) => p.id === kiln.id)!.conf!.stopAts, { [made]: 30 });
  d.render(after);
  assertEquals(limit(), undefined);
  d.render(reduce(after, { type: "configure", id: kiln.id, set: { recipes: [first, other] } }, rules).state);
  assertEquals(limit().textContent, "0 / 30");
});

Deno.test("a product's limit is typed in its place; Enter sets it, Escape does not, the redraw leaves the field alone", () => {
  assertEquals([readLimit("40"), readLimit(""), readLimit("0"), readLimit("x")], [40, null, null, null]);
  const { s, d, part, click, calls, field } = setup();
  const open = () => {
    click(part(101).all().find((e) => e.dataset.do?.startsWith("limit:"))!);
    return field()!;
  };
  assert(part(101).textContent.includes("0 / ∞"));
  let input = open();
  s.time += 5;
  d.render(s);
  assertEquals(field(), input);
  input.value = "100";
  input.fire("keydown", { key: "Escape" });
  assertEquals([calls, input.value], [[], "∞"]);
  input = field() ?? open();
  input.value = "100";
  input.fire("keydown", { key: "Enter" });
  assertEquals(calls.length, 1);
  assertEquals(Object.values((calls[0] as { set: { stopAts: Record<string, number> } }).set.stopAts), [100]);
});

Deno.test("a click on a person sets how many work there, up to the places of its trade", () => {
  assertEquals([crewClick(1, 2), crewClick(2, 2), crewClick(1, 1)], [2, 1, 0]);
  const { does, part, click, calls } = setup();
  // three units of the first trade, one of the second: each has its own places, whatever the other holds
  const places = (id: number) => part(id).all().filter((e) => e.dataset.do?.startsWith("crew:"));
  assertEquals([places(101).length, places(102).length, places(101).some((e) => e.disabled)], [3, 1, false]);
  click(does(101, "crew:2"));
  click(does(101, "crew:1"));
  assertEquals(calls, [{ id: 101, set: { crew: 2 } }, { id: 101, set: { crew: 0 } }]);
});

Deno.test("why a kind is closed is said in words", () => {
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!, id = g.kinds[0].id;
  const room = (at: object) => ({ total: 1, max: 9, next: [], kinds: [{ id, count: 0, limit: 0, locked: false, can: false, ...at }] });
  assertEquals(closedWhy(rules, g, room({ opens: 9 }), id), "À partir de 9 bâtiments");
  assertEquals(closedWhy(rules, g, room({ can: true }), id), "");
});

Deno.test("the foot: the unit of now with its pieces and seconds, then those to come, which can be taken out while it grows", () => {
  const { s, d, find, click, calls, tab } = setup(), p = s.placed.find((q) => q.id === 100)!, g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!, [a, b] = g.kinds;
  p.grow!.order = { units: [{ kind: a.id, n: 1 }, { kind: b.id, n: 2 }], got: [], paid: [a.cost], since: a.seconds / 2 };
  d.render(s);
  tab("amelioration");
  const does = (what: string) => find((e) => e.dataset.do === what), bars = () => find((e) => e.attrs.role === "progressbar").length, count = bars();
  assertEquals(count, a.cost.length + 1);
  assertEquals([does("less:0").length, does("less:1").length, does("cancel").length], [0, 1, 1]);
  assert(find((e) => e.dataset.do?.startsWith("add:") === true).some((e) => !e.disabled), "more can be ordered while it grows");
  click(does("less:1")[0]);
  assertEquals(calls, [{ type: "growOrder", id: 100, units: [{ kind: a.id, n: 1 }, { kind: b.id, n: 1 }] }]);
});

/** The window of the building `build` on « Bâtir ici », with these units grown: its cards' lines, by what they do. */
function cardsOf(build: string, done: { kind: string; n: number }[], mode: "build" | "down") {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age: 9, unlocks: rules.unlocks.map((u) => u.id), placed: [{ id: 1, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done } }] });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const d = new GrowDialog({ root, get: () => ({ root: dialog, body, foot }), close: () => {} } as never, rules, (c) => c, { act() {} } as never);
  d.id = 1;
  d.render(s);
  const press = (test: (e: El) => boolean) => (dialog.all().find(test) as unknown as { onclick(): void }).onclick();
  press((e) => e.dataset.tab === "amelioration");
  press((e) => e.dataset.mode === mode);
  return new Map(dialog.all().filter((e) => e.dataset.kind && e.classList.contains("ui-tile")).map((e) => {
    const shown = e.all().find((x) => x.className === "gains")?.all().filter((x) => x.tag === "small").map((x) => x.textContent) ?? [];
    assert(shown.length <= 4, `${e.dataset.kind}: ${shown}`);
    const why = e.all().find((x) => x.classList.contains("why"))?.textContent;
    return [e.dataset.kind!, { why, shown, all: [...shown, ...(e as unknown as { title: string }).title.split("\n").slice(1)] }];
  }));
}

/** Each growing building: what its cards to build say and what its cards to take down say, kind by kind (a monument has its own tab). */
function everyKind(check: (at: string, k: { way?: unknown; role?: string }, won: { why?: string; shown: string[] }, lost: { all: string[] }) => void) {
  for (const def of rules.builds.filter((b) => b.grows && !b.hidden)) {
    const g = def.grows!, add = cardsOf(def.id, [], "build"), less = cardsOf(def.id, g.kinds.map((k) => ({ kind: k.id, n: 1 })), "down");
    for (const k of g.kinds.filter((k) => k.role !== "monument" && !k.free)) check(`${def.id} ${k.id}`, k, add.get(k.id)!, less.get(k.id)!);
  }
}

Deno.test("every kind of every growing building says what it gives, or why it is closed", () => {
  everyKind((at, k, won, lost) => {
    assert(won, `${at}: no card to build`);
    assert(lost, `${at}: no card to take down`);
    // a piece of path says nothing to build; the others say something
    // a key only opens other blocks: its card has its text
    if (!k.way && k.role !== "key") assert(won.why || won.shown.length, `${at}: says nothing`);
  });
});

Deno.test("what a block gives when it comes is said lost when it is taken down: beds, goods, bonus, places of a court", () => {
  const bad: string[] = [];
  everyKind((at, k, won, lost) => {
    if (won.why) return;
    for (const line of won.shown.filter((l) => /^[+−] /.test(l) && l !== "+ 1 décor")) {
      const back = line.startsWith("+") ? line.replace(/^\+/, "−") : line.replace(/^−/, "+");
      if (!lost.all.includes(back)) bad.push(`${at}: ${line}`);
    }
  });
  assertEquals(bad, []);
});

Deno.test("the bonuses of a block are said lost only when its last block of the kind is taken down", () => {
  const def = rules.builds.find((b) => !b.hidden && b.grows?.kinds.some((k) => k.bonus))!, k = def.grows!.kinds.find((k) => k.bonus)!;
  const said = (n: number) => cardsOf(def.id, [{ kind: k.id, n }], "down").get(k.id)!.all;
  const bonus = bonusLines({ ...k, role: undefined }, true).map((l) => l.text);
  assert(bonus.every((l) => said(1).includes(l)), `${k.id}: ${said(1)}`);
  assert(!bonus.some((l) => said(2).includes(l)), `${k.id}: ${said(2)}`);
});

Deno.test("a block of a kind whose bonus is already held says no bonus gain again", () => {
  // a kind with a bonus whose card is shown to build, once one of its blocks stands
  const pick = rules.builds.filter((b) => !b.hidden && b.grows).flatMap((b) => b.grows!.kinds.filter((x) => x.bonus).map((x) => ({ b, x })))
    .find(({ b, x }) => cardsOf(b.id, [{ kind: x.id, n: 1 }], "build").has(x.id))!;
  const def = pick.b, k = pick.x;
  const bonus = bonusLines(k).map((l) => l.text);
  const held = cardsOf(def.id, [{ kind: k.id, n: 1 }], "build").get(k.id)!;
  assertEquals(held.why, undefined, `${k.id}: ${held.why}`);
  assert(!bonus.some((l) => held.all.includes(l)), `${k.id}: ${held.all}`);
});

Deno.test("a storage, a home, a craft and a classic building in detail", () => {
  assert(cardsOf("grow_store2", [], "build").get("granary")!.shown.some((l) => /\+ \d+ piles, âge 2 \(\d+ pièces\)/.test(l)));
  assert(cardsOf("grow_home3", [], "build").get("house3")!.shown.some((l) => /^\+ \d+ lits d'artisans$/.test(l)));
  const carpenter = cardsOf("grow_craft2", [], "build").get("carpenter")!.shown;
  const rate = (lines: string[]) => lines.find((l) => /^\+ [\d,]+ planche\/min$/.test(l));
  assert(carpenter.some((l) => l.endsWith("de charpentier")) && rate(carpenter), `${carpenter}`);
  assert(cardsOf("grow_craft2", [{ kind: "carpenter", n: 1 }], "down").get("carpenter")!.shown.some((l) => l.startsWith("Le métier ferme")));
  // the next one of the same trade counts for less
  const next = rate(cardsOf("grow_craft2", [{ kind: "carpenter", n: 1 }], "build").get("carpenter")!.shown);
  assert(next && next !== rate(carpenter), `${next}`);
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const v = { s, rules }, p = { id: 1, build: "carpenter", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null } as Placed;
  assert(levelLines(v, p, 2).some((l) => /^[\d,]+ → [\d,]+ planche\/min$/.test(l.text)));
  const into = intoLines(v, p, rules.builds.find((b) => b.id === "banc")!);
  assert(into.some((l) => /^− \d+ places? de travail$/.test(l.text)), JSON.stringify(into));
  assertEquals(kindGains(v, rules.builds.find((b) => b.id === "grow_home1")!, rules.builds.find((b) => b.id === "grow_home1")!.grows!.kinds.find((k) => k.id === "thing1")!, 0).map((g) => g.text), ["Décor"]);
});

Deno.test("a full composed building sends to its level, which says the pieces and the beds it adds", () => {
  for (const def of rules.builds.filter((b) => b.grows && !b.hidden)) {
    // one size only: full is for good, there is no level to send to
    if (def.grows!.sizes!.length < 2) continue;
    const g = def.grows!, cards = cardsOf(def.id, [{ kind: g.first ?? g.kinds.find((k) => !k.way)!.id, n: g.sizes![0] }], "build");
    // some cards say the quarter is full, and none of the blocks may still be ordered
    const blocks = [...cards].filter(([id]) => !g.kinds.find((k) => k.id === id)!.way);
    assert(blocks.some(([, c]) => c.why === "Quartier plein : améliore-le"), `${def.id} ${blocks.map(([, c]) => c.why)}`);
    const useful = blocks.filter(([id]) => !g.kinds.find((k) => k.id === id)!.role);
    assert(useful.every(([, c]) => c.why !== undefined), `${def.id} ${useful.map(([id, c]) => `${id}:${c.why}`)}`);
    page();
    const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
    const p = { id: 1, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), done: [] } } as Placed;
    const lines = levelLines({ s, rules }, p, 2).map((l) => l.text);
    assertEquals(lines[0], `${g.sizes![0]} → ${g.sizes![1]} bâtiments à bâtir`, def.id);
    assertEquals(lines.some((l) => l.endsWith(" lits")), !!def.houses, def.id);
  }
});

Deno.test("the level card can be clicked without the materials; once ordered it shows what is brought", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  s.age = 3;
  const def = rules.builds.find((b) => b.id === "woodpile")!, cost = def.levels![0].cost;
  const p = { id: 1, build: "woodpile", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 1, progress: 1, built: true, store: [], input: [], worker: null, supply: null } as Placed;
  Object.assign(s, { placed: [p], inventory: { ...s.inventory, slots: [] } });
  const acts: unknown[] = [];
  page();
  const v = { s, rules, p, def, on: { act: (a: unknown) => acts.push(a) } } as never;
  const all = () => improveCards(v, p).flatMap((e) => [e as unknown as El, ...(e as unknown as El).all()]);
  const text = () => all().map((e) => e.textContent).join(" | ");
  const level = all().find((e) => e.dataset.change === "level")!;
  assert(!(level as unknown as { disabled?: boolean }).disabled);
  assert(text().includes("Les villageois apporteront le reste"));
  p.rise = { kind: "level", level: 2, due: [{ id: cost[0].id, n: cost[0].n - 1 }], got: [{ id: cost[0].id, n: 1 }] };
  assert(text().includes(`: 1 / ${cost[0].n}`) && text().includes("Aucune réserve n'a de "), text());
  assert(!all().some((e) => e.dataset.change === "level" || e.dataset.change === "rise-bring"));
  s.inventory = { ...s.inventory, slots: [{ id: cost[0].id, n: 2 }] };
  const press = (what: string) => (all().find((e) => e.dataset.change === what) as unknown as { onclick(): void }).onclick();
  press("rise-bring");
  press("rise-cancel");
  assertEquals(acts, [{ type: "riseBring", id: 1 }, { type: "riseCancel", id: 1 }]);
});

Deno.test("a piece of a later age than its building waits for a research", () => {
  const early = rules.builds.filter((x) => x.grows && !x.hidden).flatMap((b) => b.grows!.kinds.filter((k) => !(kindAge(rules, b, k) >= 1 && (kindAge(rules, b, k) <= b.age || k.unlock))).map((k) => `${b.id} ${k.id}`));
  assertEquals(early, []);
});

Deno.test("each piece has the age it comes from; a filter shows the blocks of one use", () => {
  const def = (id: string) => rules.builds.find((b) => b.id === id)!;
  const age = (build: string, kind: string) => kindAge(rules, def(build), def(build).grows!.kinds.find((k) => k.id === kind)!);
  assertEquals(["hut", "patch", "cabin2", "wing3", "town4"].map((k) => age("grow_home4", k)), [1, 1, 2, 3, 4]);
  assertEquals([age("grow_craft2", "smelter"), age("grow_craft3", "smelter")], [2, 3]); // one id, two works
  assertEquals([age("grow_store4", "granary"), age("grow_store4", "ware"), age("grow_craft3", "yard")], [2, 4, 3]);

  const { s, d, find, tab } = setup();
  const p = s.placed.find((x) => x.id === 100)!;
  s.placed = [p];
  p.build = "grow_home2", p.age = 2;
  p.grow = { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done: [{ kind: "cabin2", n: 1 }] };
  d.render(s);
  tab("amelioration");
  // the cards of a quarter are filtered by what a block is for
  const names = () => find((e) => e.classList.contains("ui-tile")).map((e) => e.dataset.kind);
  const filter = (id: string) => (find((e) => e.tag === "button" && e.dataset.kinds === id)[0] as unknown as { onclick(): void }).onclick();
  const all = names(), role = (k: string) => def("grow_home2").grows!.kinds.find((x) => x.id === k)!.role;
  filter("d");
  assert(names().length > 0 && names().every((k) => role(k!) === "decor" || role(k!) === "rest"), String(names()));
  filter("");
  assertEquals(names(), all);
  // its level: the card says its age too
  const mode = find((e) => e.dataset.mode === "level")[0] as unknown as { onclick(): void };
  mode.onclick();
  const level = find((e) => e.dataset.change === "level")[0];
  assertEquals(level.all().find((e) => e.className === "corner")?.textContent, "Âge 2");
});

Deno.test("a piece is taken down only once the generator said the building closes without it", () => {
  page();
  const cfg = BUILDINGS.grow_house2, def = rules.builds.find((b) => b.id === "grow_timber")!;
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const start = grow(cfg, { config: def.grows!.config, seed: 7, units: [], blocked: [], reach: def.grows!.reach }) as GrowAnswer & { ok: true };
  const p: Placed = { id: 50, build: "grow_timber", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(7, 0, 1), names: start.names, grown: start.grown, done: [{ kind: "rooms", n: 1 }, { kind: "yard", n: 2 }] } };
  Object.assign(s, { age: 3, placed: [p], citizens: [] });
  const waiting: [GrowAsk, (a: GrowAnswer) => void][] = [];
  const choice = new GrowChoice({ state: () => s, rules: () => rules, ground: () => undefined, config: () => cfg, tiles: () => [], layout: () => Promise.resolve([]), grow: (ask, done) => void waiting.push([ask, done]) });
  const root = new El("div"), dialog = new El("section"), body = new El("div"), foot = new El("footer");
  dialog.dataset.dialog = "grow";
  root.append(dialog);
  dialog.append(body, foot);
  const frame = { root: dialog, body, foot };
  const d = new GrowDialog({ root, get: () => frame, open: () => frame, close: () => {} } as never, rules, (c) => c, { act() {} } as never);
  d.choice = choice;
  d.render(s);
  d.open(50);
  const press = (test: (e: El) => boolean) => (dialog.all().find(test) as unknown as { onclick(): void }).onclick();
  press((e) => e.dataset.tab === "amelioration");
  press((e) => e.dataset.mode === "down");
  const cards = () => dialog.all().filter((e) => e.dataset.do?.startsWith("minus:"));
  const asked = () => cards().filter((b) => b.textContent.includes(CHECKING)).length;
  assert(asked() > 0);
  assert(cards().filter((b) => b.textContent.includes(CHECKING)).every((b) => b.disabled));
  assertEquals(waiting.length, 1, "one at a time");
  // the generator cannot close it: every card says so and none can be clicked
  for (let next = waiting.shift(); next; next = waiting.shift()) next[1]({ ok: false, why: "no_room" });
  s.time++;
  d.render(s);
  assertEquals(asked(), 0);
  assert(cards().every((b) => b.disabled));
  assert(cards().some((b) => b.textContent.includes(say(rules, "grow_cut_shape"))));
});

Deno.test("a mine quarter has its tab of transport, with the block to build", () => {
  const { s, d, find, tab } = setup();
  s.age = 3;
  s.placed.push({ id: 200, build: "grow_mine2", x: 20, y: 0, r: 0, cells: [{ x: 20, y: 0 }], age: 3, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done: [] } });
  d.id = 200;
  d.render(s);
  tab("transport");
  assert(find((e) => e.textContent.includes("À porter")).length);
  assertEquals(find((e) => e.dataset.kind === "carter3").length, 1);
});

Deno.test("« Bâtir ici »: four folds at most, the rare reasons together; the limit of families reads well when over", () => {
  const card = (why: string) => ({ card: {} as HTMLElement, why });
  const list = ["a", "a", "b", "b", "c", "c", "d", "e"].map(card);
  assertEquals(folds(list).map((f) => f.label), ["a (2)", "b (2)", "c (2)", "Autres raisons (2)"]);
  assertEquals(folds(list.slice(0, 7)).map((f) => f.label), ["a (2)", "b (2)", "c (2)", "d (1)"]);
  assertEquals([familiesSaid(1, 2), familiesSaid(3, 2)], ["1 famille de métiers sur 2", "3 familles de métiers, 2 au plus"]);
});

Deno.test("a button with its own press never touches the order of the building", () => {
  const { s } = setup(), p = s.placed.find((q) => q.id === 100)!, sent: unknown[] = [];
  const on = { act: (a: unknown) => sent.push(a) };
  for (const what of ["fill", "takeall", "rules"]) {
    growClick({ host: { s, rules, on, limit() {} }, p, on, choice: null, flag: null } as never, { dataset: { do: what }, closest: () => null } as never, { type: "click" } as MouseEvent);
  }
  assertEquals(sent, []);
});
