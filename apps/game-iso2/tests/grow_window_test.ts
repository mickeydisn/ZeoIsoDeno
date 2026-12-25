/** The window of a growing building, drawn over a small stand-in for the page: rows, recipes, limits, crew. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { newGrow } from "../../../libs/engine/game/growing.ts";
import { partBuild, tableBuilds } from "../../../libs/engine/game/tableWork.ts";
import type { BuildConfSet, Placed } from "../../../libs/engine/game/types.ts";
import { closedWhy } from "../web/js/ui/dialogs/growView.ts";
import { crewClick, readLimit, tickRecipe } from "../web/js/ui/dialogs/growOrder.ts";
import { GrowDialog } from "../web/js/ui/dialogs/growDialog.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

/** Just enough of an element for `h` and the window. */
class El {
  className = "";
  dataset: Record<string, string> = {};
  attrs: Record<string, string> = {};
  children: (El | string)[] = [];
  parent: El | null = null;
  disabled = false;
  value = "";
  innerHTML = "";
  scrollTop = 0;
  listeners: Record<string, ((e: unknown) => void)[]> = {};
  style = { setProperty() {}, width: "" };
  constructor(public tag: string) {}
  get classList() {
    return { contains: (c: string) => this.className.split(" ").includes(c), add: (c: string) => (this.className += ` ${c}`) };
  }
  set textContent(t: string) {
    this.children = [t];
  }
  get textContent(): string {
    return this.children.map((c) => typeof c === "string" ? c : c.textContent).join("");
  }
  append(...list: (El | string)[]) {
    for (const c of list) if (typeof c !== "string") c.parent = this;
    this.children.push(...list);
  }
  replaceChildren(...list: (El | string)[]) {
    this.children = [];
    this.append(...list);
  }
  replaceWith(e: El) {
    e.parent = this.parent;
    this.parent!.children = this.parent!.children.map((c) => c === this ? e : c);
  }
  setAttribute(n: string, v: string) {
    this.attrs[n] = v;
  }
  getAttribute(n: string) {
    return this.attrs[n] ?? null;
  }
  addEventListener(type: string, f: (e: unknown) => void) {
    (this.listeners[type] ??= []).push(f);
  }
  fire(type: string, e: Record<string, unknown> = {}) {
    for (const f of this.listeners[type] ?? []) f({ type, target: this, preventDefault() {}, stopPropagation() {}, ...e });
  }
  all(): El[] {
    return [this, ...this.children.flatMap((c) => typeof c === "string" ? [] : c.all())];
  }
  /** The selectors the window uses. */
  private is(sel: string): boolean {
    if (sel.startsWith("[data-dialog=grow]")) return sel.includes(" ") ? !!this.dataset.kind : this.dataset.dialog === "grow";
    if (sel.startsWith(".")) return this.classList.contains(sel.slice(1));
    if (sel.startsWith("[data-")) return sel.slice(6, -1) in this.dataset;
    return this.tag === sel;
  }
  closest(sel: string): El | null {
    return this.is(sel) ? this : this.parent?.closest(sel) ?? null;
  }
  querySelector() {
    return null;
  }
  contains(e: El | null): boolean {
    return !!e && this.all().includes(e);
  }
  focus() {}
  select() {}
  scrollIntoView() {}
}

const rules = checkRules(JSON.parse(await readGameText())).rules;

/** A camp of craftsmen with its flat stone and its fire, and what the window asks of the game. */
function setup() {
  Object.assign(globalThis, { document: { createElement: (tag: string) => new El(tag) } });
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const at = (id: number, build: string, more: Partial<Placed>): Placed => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age: 2, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!;
  const kind = (build: string) => g.kinds.find((k) => k.gives?.work?.build === build)!.id;
  const done = [{ kind: kind("slab"), n: 1 }, { kind: kind("hearth"), n: 1 }, { kind: "worker", n: 2 }];
  s.placed.push(at(100, "grow_craft1", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]], done } }));
  done.slice(0, 2).forEach((d, i) => {
    const w = g.kinds.find((k) => k.id === d.kind)!.gives!.work!;
    s.placed.push(at(101 + i, partBuild(rules, "grow_craft1", d.kind, w.build), { part: { of: 100, kind: d.kind, n: 1, crew: 3 }, conf: { crew: 1 } }));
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
  const part = (id: number) => find((e) => e.dataset.part === String(id))[0];
  const does = (id: number, what: string) => part(id).all().find((e) => e.dataset.do === what)!;
  return { s, d, calls, find, click, part, does, slab: s.placed.find((p) => p.id === 101)! };
}

Deno.test("the window has one row for each work part, the gauges, and nothing that unfolds", () => {
  const { find, part } = setup();
  assertEquals(find((e) => e.classList.contains("i2-grow-row")).length, 2);
  assert(part(101) && part(102));
  assertEquals(find((e) => e.classList.contains("i2-grow-gauge")).length, 2);
  assertEquals(find((e) => e.tag === "details"), []);
  for (const b of find((e) => e.tag === "button" && !e.textContent.trim())) assert(b.attrs["aria-label"], b.className);
});

Deno.test("recipes are ticked one by one, and one stays", () => {
  assertEquals(tickRecipe([{ id: "a", on: true }, { id: "b", on: false }], "b"), ["a", "b"]);
  assertEquals(tickRecipe([{ id: "a", on: true }, { id: "b", on: false }], "a"), null);
  const { s, d, part, click, calls, slab: kiln } = setup();
  const lines = () => part(101).all().filter((e) => e.dataset.recipe);
  const ids = () => lines().map((e) => e.dataset.recipe);
  const all = tableBuilds(rules, kiln).map((b) => b.id.split("~")[1]).filter((id) => !rules.recipes.find((r) => r.id === id)!.needs);
  assert(all.length > 1);
  assertEquals(ids(), all);
  const tick = (i: number) => lines()[i].all().find((e) => e.dataset.do?.startsWith("tick:"))!;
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
});

Deno.test("an unticked recipe shows its limit, and unticking keeps it", () => {
  const { s, d, part, click, calls, slab: kiln } = setup();
  const second = () => part(101).all().filter((e) => e.dataset.recipe)[1];
  const limit = () => second().all().find((e) => e.dataset.do?.startsWith("limit:"))!;
  const made = limit().dataset.do!.split(":")[1];
  assert(second().classList.contains("unticked"));
  click(limit());
  const input = second().all().find((e) => e.tag === "input")!;
  input.value = "30";
  input.fire("keydown", { key: "Enter" });
  const set = (calls[0] as { set: BuildConfSet }).set;
  const run = (more: BuildConfSet) => reduce(s, { type: "configure", id: kiln.id, set: more }, rules).state;
  let after = run(set);
  const first = tableBuilds(rules, kiln)[0].id.split("~")[1], other = second().dataset.recipe!;
  for (const recipes of [[first, other], [first]]) after = reduce(after, { type: "configure", id: kiln.id, set: { recipes } }, rules).state;
  assertEquals(after.placed.find((p) => p.id === kiln.id)!.conf!.stopAts, { [made]: 30 });
  d.render(after);
  assertEquals(limit().textContent, "0 / 30");
});

Deno.test("a product's limit is typed in its place; Enter sets it, Escape does not, the redraw leaves the field", () => {
  assertEquals([readLimit("40"), readLimit(""), readLimit("0"), readLimit("x")], [40, null, null, null]);
  const { s, d, part, click, calls, find } = setup();
  const open = () => {
    click(part(101).all().find((e) => e.dataset.do?.startsWith("limit:"))!);
    return find((e) => e.tag === "input")[0];
  };
  assert(part(101).textContent.includes("0 / ∞"));
  let input = open();
  s.time += 5;
  d.render(s);
  assertEquals(find((e) => e.tag === "input"), [input]);
  input.value = "100";
  input.fire("keydown", { key: "Escape" });
  assertEquals(calls, []);
  input = open();
  input.value = "100";
  input.fire("keydown", { key: "Enter" });
  assertEquals(calls.length, 1);
  assertEquals(Object.values((calls[0] as { set: { stopAts: Record<string, number> } }).set.stopAts), [100]);
});

Deno.test("a click on a person sets how many work there, never above those left", () => {
  assertEquals([crewClick(1, 2), crewClick(2, 2), crewClick(1, 1)], [2, 1, 0]);
  const { does, click, calls } = setup();
  // three in all, one is at the other part: the third cannot be had
  assertEquals([does(101, "crew:2").disabled, does(101, "crew:3").disabled], [false, true]);
  click(does(101, "crew:2"));
  click(does(101, "crew:1"));
  assertEquals(calls, [{ id: 101, set: { crew: 2 } }, { id: 101, set: { crew: 0 } }]);
});

Deno.test("why a kind is closed is said in words", () => {
  const g = rules.builds.find((b) => b.id === "grow_craft1")!.grows!, id = g.kinds[0].id;
  const room = (at: object) => ({ total: 1, max: 9, next: [], kinds: [{ id, count: 0, limit: 0, locked: false, can: false, ...at }] });
  assertEquals(closedWhy(rules, g, room({ opens: 9 }), id), "À partir de 9 parties");
  assertEquals(closedWhy(rules, g, room({ can: true }), id), "");
});
