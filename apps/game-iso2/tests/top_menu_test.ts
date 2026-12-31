/** The head tabs: one bar or one window at a time, the keys do as the tabs, the path and ground bars go with their tool. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import type { WindowDef } from "../../../libs/web/gameUi/dock/windows.ts";
import { COMMANDS } from "../../../libs/web/gameUi/play/input/commands.ts";
import { Hand } from "../../../libs/web/gameUi/play/tools/hand.ts";
import { GameIso } from "../web/js/play/gameIso.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";
import { WaysTool } from "../web/js/play/hand/waysTool.ts";
import { IsoHud } from "../web/js/ui/isoHud.ts";
import { IsoWindows } from "../web/js/ui/shell/isoWindows.ts";
import { El } from "./stand_in_page.ts";

const rules = isoRules(checkRules(JSON.parse(await readGameText())).rules);

/** The stand-in element, with what the whole screen asks besides. */
class Node_ extends El {
  offsetWidth = 0;
  clientWidth = 0;
  scrollWidth = 0;
  scrollLeft = 0;
  get hidden(): boolean {
    return !!this.attrs.hidden;
  }
  set hidden(on: boolean) {
    this.attrs.hidden = on ? "1" : "";
  }
  override get classList() {
    const list = () => this.className.split(" ").filter(Boolean);
    return {
      contains: (c: string) => list().includes(c),
      add: (c: string) => (this.className = [...new Set([...list(), c])].join(" ")),
      toggle: (c = "", on = !list().includes(c)) => void (this.className = [...list().filter((x) => x !== c), ...(on ? [c] : [])].join(" ")),
    };
  }
  getBoundingClientRect() {
    return { x: 0, y: 0, width: 0, height: 0, top: 0, bottom: 0, left: 0, right: 0 };
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => (c as unknown) !== this);
  }
  querySelectorAll() {
    return [];
  }
  scrollBy() {}
}
Object.assign(globalThis, {
  // no server: the pictures of the buildings never come
  fetch: () => new Promise(() => {}),
  document: { createElement: (tag: string) => new Node_(tag), createTreeWalker: () => ({ nextNode: () => false }), querySelectorAll: () => [], querySelector: () => null, documentElement: new Node_("html"), activeElement: null },
  NodeFilter: { SHOW_TEXT: 4 },
  ResizeObserver: class {
    observe() {}
  },
  matchMedia: () => ({ matches: false }),
  innerWidth: 1440,
  innerHeight: 900,
});

const nodes = (root: unknown) => (root as Node_).all() as unknown as Node_[];

/** The real screen, hand and shell of the iso game, on a village of age 3 that owns every tool. */
function game() {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.age = 3;
  s.tools = rules.items.filter((i) => i.tool || i.ground).map((i) => i.id);
  s.unlocks = rules.unlocks.map((u) => u.id);
  const none = () => {};
  const hud = new IsoHud(new Node_("div") as unknown as HTMLElement, rules, (c) => c, new Proxy({}, { get: () => none }) as never);
  const window_ = (id: string, action?: string): WindowDef => ({ id, label: id, action, visible: () => true, stamp: () => 0, body: () => [] });
  const windows = new IsoWindows([window_("map", "carte"), window_("book", "livre"), window_("city")], hud.frames);
  hud.useWindows(windows);
  const scene = { draw: { ghost: none, squares: none, quarter: none, route: none }, models: { modelOf: () => "hut" } };
  const trail = new WaysTool(scene as never, { unlock: "none", widen: (l) => l, picker: { width: 1, grow: { on: true, set: none }, show: none } });
  const session = { state: s, dispatch: () => [] };
  const hand = new Hand({ scene, route: trail, rules, session, screen: { hud } } as never, {} as never);
  const iso = Object.assign(Object.create(GameIso.prototype), { hand, trail, session, rules, lastGround: null, client: { camera: {} }, screen: { hud } });
  hud.shell = (iso as unknown as { shell(): typeof hud.shell }).shell();
  hud.show(true);
  windows.update({ rules, state: s } as never);
  hud.render(s);
  const play = { hand, screen: { hud }, rules, pathKey: () => hud.togglePaths() };
  const key = (action: string) => COMMANDS[action](play as never, { shift: false, alt: false });
  const strip = () => nodes(hud.root).find((e) => e.classList.contains("strip"))!;
  return {
    s, hud, hand, trail, windows, key, iso,
    tab: (id: string) => (nodes(hud.root).find((e) => e.dataset.tab === id)!.parent as unknown as Node_).fire("click", { target: Object.assign(nodes(hud.root).find((e) => e.dataset.tab === id)!, { blur: none }) }),
    lit: () => nodes(hud.root).filter((e) => e.dataset.tab && e.classList.contains("on")).map((e) => e.dataset.tab),
    bar: () => strip().hidden ? null : strip().dataset.strip,
    dialogs: () => ["bag", "city", "map", "book", "quests", "building"].filter((id) => hud.frames.has(id)),
    ops: () => nodes(strip()).filter((e) => e.dataset.hand).map((e) => e.dataset.hand),
    params: () => nodes(hud.root).find((e) => e.classList.contains("params"))!,
    cards: () => nodes(strip()).filter((e) => e.dataset.card).map((e) => e.dataset.card),
  };
}

// the researches are the menus': they say when they show
addEventListener("zeoiso-research", () => dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: true })));
addEventListener("zeoiso-research-close", () => dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: false })));

Deno.test("one thing at a time: each tab closes what the others had opened, and closes on a second click", () => {
  const g = game();
  const open = () => [g.bar(), ...g.dialogs()].filter(Boolean);
  for (const [id, what] of [["build", "build"], ["path", "path"], ["ground", "ground"], ["bag", "bag"], ["town", "city"], ["map", "map"]]) {
    g.tab(id);
    assertEquals(open(), [what], id);
    assertEquals(g.lit(), [id]);
  }
  g.tab("know");
  assertEquals([open(), g.lit()], [[], ["know"]]);
  g.tab("bag");
  assertEquals([open(), g.lit()], [["bag"], ["bag"]]);
  g.tab("bag");
  assertEquals([open(), g.lit()], [[], []]);
  assert(!nodes(g.hud.root).some((e) => e.dataset.tab === "quest"));
});

Deno.test("a key does what its tab does", () => {
  const g = game();
  for (const [action, tab] of [["construire", "build"], ["sentier", "path"], ["sac", "bag"]]) {
    g.key(action);
    assertEquals(g.lit(), [tab], action);
    g.key(action);
    assertEquals([g.lit(), g.bar(), g.dialogs(), g.hand.tool], [[], null, [], null], action);
  }
  const m = { code: "Semicolon", key: "m" } as KeyboardEvent;
  g.key("sentier");
  g.windows.key(m);
  assertEquals([g.lit(), g.bar(), g.dialogs(), g.hand.tool], [["map"], null, ["map"], null]);
  g.windows.key(m);
  assertEquals(g.lit(), []);
});

Deno.test("the tab is lit however its window or bar came and went", () => {
  const g = game();
  g.hud.togglePanel();
  assertEquals(g.lit(), ["bag"]);
  g.hud.frames.close("bag"); // its cross
  assertEquals(g.lit(), []);
  g.tab("build");
  dispatchEvent(new Event("zeoiso-research")); // the key T, the tutorial
  assertEquals([g.lit(), g.bar()], [["know"], null]);
  g.hud.toggleTab("know");
  g.tab("map");
  assert(g.hud.closeTop()); // Escape
  assertEquals(g.lit(), []);
  // "Paramètres" has no bar: the menus open their window at once
  let asked = 0;
  addEventListener("zeoiso-settings", () => asked++);
  g.tab("view");
  assertEquals([asked, g.bar(), g.hud.closeTop()], [1, null, false]);
  assertEquals([g.lit(), g.bar()], [[], null]);
  assert(!g.hud.closeTop());
});

Deno.test("a window that is not a tab leaves the bar open", () => {
  const g = game();
  g.tab("build");
  g.hud.toggleJournal();
  assertEquals([g.bar(), g.dialogs()], ["build", ["quests"]]);
});

Deno.test("the path bar opens with its tool and closes with it", () => {
  const g = game();
  g.tab("path");
  assertEquals(g.hand.tool, { kind: "path" });
  assert(g.cards().includes("earth") && g.cards().includes("canal"));
  assertEquals(g.ops(), ["draw", "upgrade", "erase", "straight", "bend", "high", "undo", "redo", "copy"]);
  g.hud.shell.pickPath!("gravel");
  g.key("sentier");
  assertEquals([g.bar(), g.hand.tool], [null, null]);
  g.key("sentier");
  assertEquals(g.trail.kindInHand, "gravel", "the last kind, not the next one");
  g.hand.set(null); // Escape, or "put away"
  assertEquals([g.bar(), g.lit()], [null, []]);
  // taken another way: the pipette, the tutorial
  g.hand.set({ kind: "path" });
  assertEquals([g.bar(), g.lit()], ["path", ["path"]]);
  // a building in hand: the path bar goes
  g.hand.pickBuild("hut");
  assertEquals([g.bar(), g.lit()], [null, []]);
});

Deno.test("the ground bar takes back its last tool, and closing it empties the hand", () => {
  const g = game();
  g.tab("ground");
  assertEquals([g.trail.ground.tool, g.bar()], ["raise", "ground"]);
  g.hud.shell.pickGround!("paint");
  g.hud.render(g.s);
  assert(g.cards().includes("coat0") && g.cards().includes("coat7"));
  assertEquals(g.ops(), ["smaller", "bigger", "undo", "redo"]);
  g.tab("bag");
  assertEquals([g.hand.tool, g.bar()], [null, null]);
  g.tab("ground");
  assertEquals([g.trail.ground.tool, g.dialogs()], ["paint", []]);
  g.key("sentier"); // from the ground to the paths
  assertEquals([g.bar(), g.trail.ground.tool, g.hand.tool], ["path", null, { kind: "path" }]);
  g.tab("ground");
  g.tab("ground");
  assertEquals([g.bar(), g.hand.tool], [null, null]);
});

Deno.test("a ground tool not owned leads to its research, which gives it, or to the bag where it is made", () => {
  const g = game(), all = g.s.unlocks, asked: unknown[] = [];
  const note = (e: Event) => void asked.push((e as CustomEvent).detail);
  const press = (id: string) => (nodes(g.hud.root).find((e) => e.dataset.card === id) as unknown as { onclick(): void }).onclick();
  g.s.tools = ["shovel"];
  g.s.unlocks = all.filter((u) => u !== "jardins");
  g.hud.render(g.s);
  g.tab("ground");
  addEventListener("zeoiso-research", note);
  for (const id of ["flatten", "smooth", "paint"]) {
    if (g.bar() !== "ground") g.tab("ground");
    press(id);
  }
  removeEventListener("zeoiso-research", note);
  assertEquals(asked, ["jardins", "jardins", "jardins"]);
  // learned: the rake and the brush are owned at once, in a game begun before too
  g.s.unlocks = all;
  g.hud.render(g.s);
  g.tab("ground");
  press("paint");
  assertEquals(g.trail.ground.tool, "paint");
  press("flatten");
  assertEquals(g.trail.ground.tool, "flatten");
  // the shovel is made: its card leads to the bag
  g.s.tools = [];
  g.hud.render(g.s);
  press("raise");
  assertEquals([g.dialogs(), g.bar()], [["bag"], null]);
  assert(nodes(g.hud.root).some((e) => e.dataset.craft === "shovel"));
});

Deno.test("no control twice: the floating settings are for buildings only", () => {
  const g = game();
  for (const tab of ["path", "ground"]) {
    g.tab(tab);
    g.hud.render(g.s);
    assertEquals(g.params().hidden, true, tab);
  }
  g.tab("build");
  g.hand.pickBuild("hut");
  g.hud.render(g.s);
  assertEquals([g.bar(), g.params().hidden], ["build", false]);
});

Deno.test("no quick bar: nothing of it on the screen, and its keys do nothing", () => {
  const g = game();
  assert(!nodes(g.hud.root).some((e) => e.className.includes("hotbar")));
  assert(!("case1" in COMMANDS));
});

Deno.test("the book waits under the quest, with the journal, once the game has it", () => {
  const g = game();
  const button = (lead: string) => nodes(g.hud.root).find((e) => e.dataset.lead === lead)!;
  g.hud.render(g.s);
  (g.hud as unknown as { slowT: number }).slowT = 1;
  g.hud.render(g.s);
  assertEquals(button("book").hidden, false);
  (button("book") as unknown as { onclick(): void }).onclick();
  assertEquals([g.dialogs(), button("book").classList.contains("on")], [["book"], true]);
});
