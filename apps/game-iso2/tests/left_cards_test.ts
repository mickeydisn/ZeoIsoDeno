/** The left column (js/ui/hud/leftColumn.ts): "À faire", the visitor's offer, the alerts. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { VISIT_EVERY, VISIT_FIRST, visitNow } from "../../../libs/engine/game/visits.ts";
import type { Action, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { alertsOf, MAX_ALERTS } from "../../../libs/web/gameUi/alerts.ts";
import { oneBox } from "../../../libs/web/gameUi/oneBox.ts";
import { TutorialView } from "../../../libs/web/gameUi/tutorialView.ts";
import { COLUMN_KEY } from "../web/js/ui/hud/block.ts";
import { LeftColumn } from "../web/js/ui/hud/leftColumn.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const say = (code: string) => code;

/** A village whose tutorial is over, with a visitor at the door (`k`: 0 a wish, 1 a trade, 2 a gift). */
function visitor(k = 1): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.time = VISIT_FIRST + k * VISIT_EVERY + 1;
  s.citizens = [{ job: null } as GameState["citizens"][number]];
  s.stats.produced = { wood: 100, stone: 100 };
  s.inventory = { size: 20, slots: [] };
  assertEquals(visitNow(s)?.kind, ["wish", "trade", "gift"][k]);
  return s;
}

/** Three causes of alerts and more: a post switched off, a citizen without a home, a limit reached. */
function troubled(s: GameState): GameState {
  const id = s.nextId++, build = rules.builds.find((b) => b.workshop)!.id;
  s.placed.push({ id, build, x: 9, y: 0, r: 0, cells: [{ x: 9, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, conf: { off: true } } as unknown as Placed);
  s.citizens = [{ job: null, homeless: 0, home: id } as GameState["citizens"][number]];
  return s;
}

/** One storage for the whole file: the game keeps the first one it was given. */
const stored = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { length: 0, key: () => null, getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) } });

function column(store: Record<string, string> = {}, tutorial = false) {
  page();
  Object.assign(document, { head: new El("head") });
  stored.clear();
  for (const [k, v] of Object.entries(store)) stored.set(k, v);
  const kept = new Map<string, string>(tutorial ? [] : [["zeoiso-tuto", "1"]]);
  const said: unknown[] = [];
  const view = new TutorialView(rules, say, { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }, { go: () => said.push("go"), visit: (n) => said.push({ type: "visit", n }) });
  const col = new LeftColumn(say, { goTo: (id) => said.push(["goTo", id]), send: (ids) => said.push(["send", ids]), decline: (n) => said.push({ type: "declineVisit", n }) });
  col.take({ tutorial: view });
  const [perf, todo, offer, alerts] = col.blocks as unknown as (El & { hidden: boolean })[];
  const look = (s: GameState) => (view.update(s, null, () => null), col.update(s, rules));
  return { col, view, said, perf, todo, offer, alerts, look };
}

const find = (root: El, what: string) => root.all().find((e) => e.dataset.do === what) as El & { onclick(): void; attrs: Record<string, string> };
const rows = (root: El) => root.all().filter((e) => e.classList.contains("i2-col-alert"));

Deno.test("visit: said no to each kind, nothing is paid, the visit is saved and the next one still comes", () => {
  for (const k of [0, 1, 2]) {
    const s = visitor(k), n = visitNow(s)!.n, no: Action = { type: "declineVisit", n };
    const after = reduce(s, no, rules);
    // nothing is paid nor received
    assert(after.events.every((e) => e.type !== "refused" && e.type !== "visitDone"));
    assertEquals([after.state.visited, after.state.inventory, visitNow(after.state)], [n, s.inventory, null]);
    assertEquals(parse(serialize(after.state)).state!.visited, n);
    // gone: a second word is refused, and nothing changes
    const again = reduce(after.state, no, rules);
    assertEquals(again.events.map((e) => e.type === "refused" && e.reason), ["visit_gone"]);
    assertEquals(again.state.visited, n);
    after.state.time += VISIT_EVERY;
    assertEquals(visitNow(after.state)?.n, n + 1);
  }
});

Deno.test("alerts: all of them for this screen, three for the others, unchanged", () => {
  const s = troubled(visitor());
  s.placed.push(...["a", "b"].map((_, i) => ({ ...s.placed[0], id: 100 + i, conf: {} })));
  const plain = alertsOf(s, rules, say), all = alertsOf(s, rules, say, { all: true });
  assert(plain.length <= MAX_ALERTS && plain.every((a) => a.short === undefined));
  assert(all.length >= plain.length && all.every((a) => !!a.short));
});

Deno.test("alerts: folded to a count, never opening alone; opened, one line each, a tap says the buildings", () => {
  const c = column();
  const s = visitor();
  c.look(s);
  assert(c.alerts.hidden);
  c.look(troubled(s));
  const head = () => find(c.alerts, "fold");
  assert(!c.alerts.hidden);
  assertEquals([head().attrs["aria-expanded"], rows(c.alerts).length], ["false", 0]);
  assert(/^\d alertes?$/.test(head().attrs["aria-label"]));
  head().onclick();
  const n = alertsOf(s, rules, say, { all: true }).length;
  assertEquals([head().attrs["aria-expanded"], rows(c.alerts).length], ["true", n]);
  assert(JSON.parse(stored.get(COLUMN_KEY)!).alerts);
  const cause = () => find(c.alerts, "detail");
  cause().onclick();
  assertEquals(cause().attrs["aria-expanded"], "true");
  assert(c.alerts.all().some((e) => e.classList.contains("i2-col-detail")));
  find(c.alerts, "see")?.onclick();
});

Deno.test("redraws keep what is open and the very buttons under the finger", () => {
  const c = column(), s = troubled(visitor());
  c.look(s);
  find(c.alerts, "fold").onclick();
  const fold = find(c.alerts, "fold"), cause = find(c.alerts, "detail"), no = find(c.offer, "no");
  c.alerts.scrollTop = 40;
  c.look(s);
  s.time += 70;
  s.placed.push({ ...s.placed[0], id: 100 });
  c.look(s);
  assert(find(c.alerts, "fold") === fold && find(c.alerts, "detail") === cause && find(c.offer, "no") === no);
  assertEquals([find(c.alerts, "fold").attrs["aria-expanded"], c.alerts.scrollTop], ["true", 40]);
  // kept from one game shown to the next
  const later = column(Object.fromEntries(stored));
  later.look(s);
  assertEquals(find(later.alerts, "fold").attrs["aria-expanded"], "true");
});

Deno.test("offer: greyed while the goods lack, a square says its name, yes and no", () => {
  const c = column(), s = visitor(), v = visitNow(s)!;
  s.inventory.slots = [{ id: v.give!.id, n: 3 }];
  c.look(s);
  assert(!c.offer.hidden);
  assert(c.offer.textContent.includes(`3/${v.give!.n}`));
  assert(find(c.offer, "yes").disabled);
  const give = () => find(c.offer, "give");
  assert(give().attrs["aria-label"].startsWith(`Tu en as 3 / ${v.give!.n}`));
  give().onclick();
  assertEquals(give().attrs["aria-pressed"], "true");
  find(c.offer, "no").onclick();
  s.inventory.slots = [{ id: v.give!.id, n: v.give!.n }];
  c.look(s);
  assert(!find(c.offer, "yes").disabled);
  find(c.offer, "yes").onclick();
  assertEquals(c.said, [{ type: "declineVisit", n: v.n }, { type: "visit", n: v.n }]);
  s.visited = v.n;
  c.col.update(s, rules);
  assert(c.offer.hidden);
});

Deno.test("à faire: one block, the step, then its quest once opened; the free game keeps the quest", () => {
  const c = column(), s = visitor();
  s.age = 2;
  c.look(s);
  const head = () => find(c.todo, "fold"), part = (p: string) => c.todo.all().some((e) => e.dataset.part === p);
  assertEquals(head().attrs["aria-expanded"], "false");
  assert(head().attrs["aria-label"].startsWith("À faire : "));
  assert(!part("quest"));
  head().onclick();
  assert(part("quest") && !(c.col.foot as unknown as { hidden: boolean }).hidden);
  (c.view.root as unknown as { hidden: boolean }).hidden = true;
  c.col.update(s, rules);
  assert(!c.todo.hidden && c.offer.hidden);
});

Deno.test("à faire: a step of the tutorial is open at once, and can be left or passed", () => {
  const c = column({}, true), s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.placed = s.placed.map((p) => ({ ...p, built: true }));
  c.look(s);
  assertEquals(find(c.todo, "fold").attrs["aria-expanded"], "true");
  assert(!!find(c.todo, "leave"));
  find(c.todo, "leave").onclick();
  c.look(s);
  assert(!find(c.todo, "leave"));
});

Deno.test("à faire: the line is kept between two looks, found again as soon as the bag moves", () => {
  const c = column(), s = visitor();
  s.age = 2;
  c.look(s);
  const first = c.view.todo;
  c.look(structuredClone(s));
  assert(c.view.todo === first);
  s.inventory.slots = [{ id: "wood", n: 1 }];
  c.look(s);
  assert(c.view.todo !== first);
});

Deno.test("visitor: without a screen that takes it, the card apart and the line say it as before", () => {
  page();
  Object.assign(document, { head: new El("head") });
  const store = { getItem: (k: string) => (k === "zeoiso-tuto" ? "1" : null), setItem() {}, removeItem() {} };
  const tuto = new TutorialView(rules, say, store), line = tuto.root as unknown as El;
  tuto.update(visitor(), null, () => null);
  assertEquals(line.all().filter((e) => e.classList.contains("visit")).length, 1);
  const card = tuto.apart() as unknown as El & { hidden: boolean };
  tuto.update(visitor(), null, () => null);
  assert(!card.hidden && card.textContent.startsWith("Un marchand propose"));
  assert(card.all().every((e) => e.dataset.do !== "no"));
});

Deno.test("visitor apart: oneBox does not know it, so the help speaks with it", () => {
  const help = new El("div"), seen: string[] = [];
  help.className = "hp-card";
  let waiting: boolean | undefined;
  Object.defineProperty(help, "classList", { value: { contains: () => false, toggle: (_: string, on: boolean) => (waiting = on) } });
  Object.assign(globalThis, { document: { querySelector: (sel: string) => (seen.push(sel), sel === ".hp-card" ? help : null) } });
  oneBox(false);
  assertEquals(waiting, false);
  assert(seen.every((sel) => !sel.includes("jeu-visit")));
});

Deno.test("performance: the first line, always there, folded; opened, the spikes and Copier, kept open", () => {
  const c = column(), now = { at: 1000, fps: 30, followed: 30, wait: 17, late: 20, page: 5, heap: 400, drawing: 200, context: "hors bâtiment" };
  c.col.perf.hear(now, ["détail"]);
  const head = () => find(c.perf, "fold");
  assert(!c.perf.hidden && c.perf.textContent.includes("30 img/s · 20 ms · jeu 400 Mo · images 200 Mo"));
  assertEquals([head().attrs["aria-expanded"], c.perf.textContent.includes("ok")], ["false", true]);
  c.col.perf.hear({ ...now, at: 2000, page: 180, context: "souris sur un bâtiment" }, ["détail"]);
  assert(c.perf.textContent.includes("! lent"));
  head().onclick();
  assert(c.perf.textContent.includes("page bloquée 180 ms (souris sur un bâtiment)"));
  assert(!!find(c.perf, "copy") && c.col.perf.report().endsWith("détail"));
  assert(JSON.parse(stored.get(COLUMN_KEY)!).perf);
});
