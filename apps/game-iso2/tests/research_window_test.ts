/** The research screens over the stand-in page: the window "Savoir", its queue, the states of the age's component. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { ageView } from "../../../libs/web/gameUi/research/ageModel.ts";
import { ageProgress } from "../../../libs/web/gameUi/research/ageProgress.ts";
import { kindOf } from "../../../libs/web/gameUi/research/kinds.ts";
import { researchGroups } from "../../../libs/web/gameUi/research/groups.ts";
import { sidePanel } from "../../../libs/web/gameUi/research/side.ts";
import { researchPanel } from "../../../libs/web/gameUi/researchPanel.ts";
import { ResearchUi } from "../../../libs/web/gameUi/researchWindow.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const tablet = rules.unlocks.find((u) => u.cost[0]?.id === "tablet" && !u.auto && !u.needs?.length && !u.needsBuilds?.length)!.id;

const at = (id: number, build: string, more: Partial<Placed> = {}): Placed =>
  ({ id, build, x: id, y: 0, r: 0, cells: [{ x: id, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more });

function game(): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.placed.push(at(1, "campfire"));
  s.inventory.size = 40;
  s.inventory.slots = [{ id: "wood", n: 28 }, { id: "stone", n: 10 }];
  return s;
}

const click = (e: El) => (e as unknown as { onclick(): void }).onclick();
const byData = (root: El, key: string, value?: string) => root.all().find((e) => key in e.dataset && (value === undefined || e.dataset[key] === value))!;
const byClass = (root: El, cls: string) => root.all().find((e) => e.className.split(" ").includes(cls))!;

function window_(s: GameState) {
  page();
  const built: string[] = [], sent: Action[] = [];
  const act = (a: Action) => {
    sent.push(a);
    const events = reduce(s, a, rules);
    const no = events.events.find((e) => e.type === "refused");
    if (no) return no.type === "refused" ? no.text : "";
    Object.assign(s, events.state);
    return "";
  };
  const ui = new ResearchUi(new El("div") as never, { rules: () => rules, state: () => s, act, build: (id) => built.push(id) });
  const win = ui.win as unknown as El;
  // the bars that move on their own
  Object.assign(win, { querySelectorAll: () => win.all().filter((e) => "live" in e.dataset) });
  return { ui, win, built, sent };
}

Deno.test("the window: the whole tree with its groups, the state of the age, the panel of one research always open", () => {
  const s = game();
  s.age = 2;
  const { ui, win, built } = window_(s);
  Object.assign(ui.map.viewport, { clientWidth: 876, clientHeight: 598 });
  ui.open();
  const nodes = win.all().filter((e) => e.className.split(" ").includes("sv-node"));
  assertEquals(nodes.length, rules.unlocks.length + new Set(researchGroups(rules).flatMap((g) => g.members.filter((m) => m.build).map((m) => m.id))).size);
  assertEquals(win.all().filter((e) => e.className.split(" ").includes("sv-frame")).length, researchGroups(rules).length);
  // it opens on the research the age asks for next
  const first = ageView(s, rules)!.goal.researches.find((r) => r.state === "startable")!;
  assertEquals(ui.chosen, first.id);
  assert(byClass(win, "sv-side").textContent.includes(first.name));
  for (const text of ["Savoir", "connues", "Âge 2 → 3", "Lancer : ", "Débloque"]) assert(win.textContent.includes(text), text);
  // the detail of the age lies over the tree, Escape closes it before the window
  click(byData(win, "detail"));
  assert(byClass(win, "sv-sheet").textContent.includes("Totem du clan") || byClass(win, "sv-sheet").textContent.includes("Grande halle"));
  assertEquals([ui.back(), ui.back(), ui.isOpen], [true, false, true]);
  // the panel already shows what the strip names: one button, not two
  assertEquals(byData(byClass(win, "sv-strip"), "act"), undefined);
  click(byData(byClass(win, "sv-side"), "start", first.id));
  assertEquals([s.research?.unlock, built], [first.id, []]);
});

Deno.test("the legend highlights one kind, the others dimmed; again clears; the panel says the kind", () => {
  const s = game();
  s.age = 2;
  const { ui, win } = window_(s);
  Object.assign(ui.map.viewport, { clientWidth: 876, clientHeight: 598 });
  ui.open("peche");
  assert(byClass(win, "sv-brings").textContent.includes("Plusieurs bâtiments"));
  const tiles = () => win.all().filter((e) => e.className.split(" ").includes("sv-node"));
  const lit = () => tiles().filter((e) => !e.className.split(" ").includes("sv-off")).map((e) => e.dataset.id);
  const better = rules.unlocks.filter((u) => kindOf(rules, u) === "better").map((u) => u.id);
  click(byData(win, "brings", "better"));
  assertEquals(lit().sort(), better.sort());
  // drawn again, and from far: still highlighted
  ui.map.showAll();
  assertEquals(lit().sort(), better.sort());
  click(byData(win, "brings", "better"));
  assertEquals(lit().length, tiles().length);
});

Deno.test("the queue: searched after, taken out, through study and unstudy; stopping loses nothing", () => {
  const s = game();
  const open = rules.unlocks.filter((u) => u.cost[0]?.id === "tablet" && !u.auto && !u.needs?.length && !u.needsBuilds?.length && !u.needsAny);
  assert(open.length >= 2);
  const [one, two] = open;
  const { ui, win, sent } = window_(s);
  ui.open(one.id);
  const side = () => byClass(win, "sv-side");
  click(byData(side(), "start", one.id));
  assertEquals(s.research?.unlock, one.id);
  assert(side().textContent.includes("Arrêter (rien n’est perdu)"));
  assert(side().textContent.includes("Nulle part : "), side().textContent);
  ui.open(two.id);
  click(byData(side(), "study", two.id));
  assertEquals(s.studies, [two.id]);
  assert(side().textContent.includes("En file, place 1"));
  click(byData(side(), "unqueue", two.id));
  assertEquals(s.studies, []);
  ui.open(one.id);
  click(byData(side(), "stop"));
  assertEquals(s.research, null);
  assertEquals(sent.map((a) => a.type), ["research", "study", "unstudy", "stopResearch"]);
});

Deno.test("a group is folded in the panel; a blocked square is grey, none carries a cross", () => {
  page();
  const s = game();
  s.age = 2;
  const g = researchGroups(rules).find((x) => x.age === 2 && x.choice && x.members.length)!;
  s.unlocks.push(g.id);
  const body = new El("div");
  body.append(...sidePanel(s, rules, g.id, { pick() {}, send() {}, build() {} }).body as unknown as El[]);
  const fold = byClass(body, "sv-fold");
  assert(fold.textContent.includes("Le groupe · "), fold.textContent);
  const squares = fold.all().filter((e) => e.className.split(" ").includes("sv-sq"));
  assertEquals(squares.length, g.members.length);
  assert(squares.some((e) => e.className.includes("sv-k-possible")));
  assert(!body.textContent.includes("✗"));
});

Deno.test("the age's component: what to do now in each state", () => {
  page();
  const s = game();
  const view = () => ageView(s, rules)!;
  // the first age has no research: its monument is closed to nothing but placing
  assertEquals([view().researches.all, view().monument], [0, "Prêt à poser"]);
  // what is missing for it comes first, and who gives it; with all of it, one click places it
  assertEquals([view().next.title, view().next.sub], ["Produire : Corde 0 / 5", "Fait par : Cordier"]);
  s.inventory.slots.push({ id: "rope", n: 5 }, { id: "tablet", n: 5 });
  assertEquals(view().next.act, { do: "build", id: "totem", label: "Poser" });
  const built: string[] = [];
  const full = ageProgress(s, rules, "full", { open() {}, build: (id) => built.push(id) }) as unknown as El;
  click(byData(full, "monument", "totem"));
  assertEquals(built, ["totem"]);
  s.placed.push(at(7, "totem", { built: false, progress: 0 }));
  assertEquals([view().monument, view().next.title.startsWith("Bâtir : ")], ["En chantier", true]);
  s.placed.at(-1)!.built = true;
  assertEquals(view().monument, "Bâti");
  // the second age: a research to start, then why the one running waits
  s.placed.pop();
  s.age = 2;
  assertEquals([view().monument, view().next.act?.do], ["Fermé", "start"]);
  const first = view().next.act!.id;
  s.research = { unlock: first, fed: {}, acc: 0 };
  assert(view().next.title.startsWith("Débloquer : "), view().next.title);
  assert(view().next.sub.startsWith("Nulle part : "), view().next.sub);
  // another one running: the age's goes after it
  s.research = { unlock: tablet, fed: {}, acc: 0 };
  assertEquals(view().next.act?.do, "study");
  // researches done: a material is what is missing
  s.research = null;
  s.unlocks.push(...view().goal.researches.map((r) => r.id));
  s.inventory.slots = [];
  assert(view().next.title.startsWith("Produire : "), view().next.title);
  // the last age: the rocket; past it, nothing
  s.age = Math.max(...rules.ages.map((a) => a.id));
  assertEquals(view().title, "La fin du voyage");
  s.ended = { time: 0, figures: {} as never };
  assertEquals(ageView(s, rules), null);
});

Deno.test("a research building's tab: idle it advises one, running it shows the line; start and stop are one click", () => {
  page();
  const s = game();
  const sent: Action[] = [];
  const draw = () => researchPanel(s, rules, () => {}, (a) => sent.push(a)) as unknown as El;
  let tab = draw();
  assert(tab.textContent.includes("À chercher"));
  click(byData(tab, "start"));
  s.research = { unlock: tablet, fed: {}, acc: 0 };
  s.studies = [rules.unlocks.find((u) => u.id !== tablet)!.id];
  tab = draw();
  for (const text of ["Recherche en cours", "Arrêter", "Tout le savoir"]) assert(tab.textContent.includes(text), text);
  click(byData(tab, "stop"));
  assertEquals(sent.map((a) => a.type), ["research", "stopResearch"]);
});
