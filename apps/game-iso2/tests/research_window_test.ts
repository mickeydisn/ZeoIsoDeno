/** The research screens over the stand-in page: the window "Savoir", its queue, the states of the age's component. */
import { newGrow } from "../../../libs/engine/game/growing/lookup.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readBuildings } from "../../../libs/server/building/buildings.ts";
import { knowConfigs } from "../../../libs/web/gameUi/pictures/growPictures.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { ageView } from "../../../libs/web/gameUi/research/ageModel.ts";
import { ageProgress } from "../../../libs/web/gameUi/research/ageProgress.ts";
import { kindOf } from "../../../libs/web/gameUi/research/kinds.ts";
import { researchGroups } from "../../../libs/web/gameUi/research/groups.ts";
import { sidePanel } from "../../../libs/web/gameUi/research/side.ts";
import { researchPanel } from "../../../libs/web/gameUi/research/window/researchPanel.ts";
import { ResearchUi } from "../../../libs/web/gameUi/research/window/researchWindow.ts";
import { El, page } from "./stand_in_page.ts";
import { placeOf, quarterPieces } from "../../../libs/web/gameUi/research/pieces.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
knowConfigs(Object.values((await readBuildings()).configs) as never);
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

/** The stand-in page, its canvas drawing nothing: the icon of a thing with no painted picture is drawn on one. */
function canvasPage(): void {
  page();
  const pen: object = new Proxy({}, { get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  const doc = globalThis.document as unknown as { createElement(tag: string): object }, make = doc.createElement;
  doc.createElement = (tag) => Object.assign(make(tag), tag === "canvas" ? { getContext: () => pen, toDataURL: () => "data:sack" } : {});
}

function window_(s: GameState) {
  canvasPage();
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

/** The tiles of an age are made when it is looked at: goes through them all, back to the first shown. */
function seeAll(ui: ResearchUi): void {
  const { age } = ui.map;
  for (const a of [...rules.ages.map((x) => x.id), age]) ui.map.fitAge(a, false);
}

Deno.test("the window: the whole tree with its groups, the state of the age, the panel of one research always open", () => {
  const s = game();
  s.age = 2;
  const { ui, win, built } = window_(s);
  Object.assign(ui.map.viewport, { clientWidth: 876, clientHeight: 598 });
  ui.open();
  seeAll(ui);
  const nodes = win.all().filter((e) => e.className.split(" ").includes("nd"));
  // every research once; a piece that needs none is told by the panel of its group
  assertEquals(nodes.map((e) => e.dataset.id).sort(), [...rules.unlocks, ...quarterPieces(rules)].map((u) => u.id).sort());
  // the same panels in every card, the knowledge first
  const panels = win.all().filter((e) => e.className.split(" ").includes("kp")).map((e) => e.dataset.panel);
  const cards = win.all().filter((e) => e.className.split(" ").includes("band")).length;
  assertEquals([panels[0], panels.length], ["school", 7 * cards]);
  assertEquals(panels, Array.from({ length: cards }, () => panels.slice(0, 7)).flat());
  // every tile carries its mark, the pieces of a quarter in a frame
  const marks = (id: string) => nodes.find((e) => e.dataset.id === id)!.all().find((e) => e.className.split(" ").includes("kn-sign"))!.className;
  assertEquals(["pont", "jardins", "piece_grove", "charbon", "piece_gallery2"].map(marks), [
    "kn-sign path", "kn-sign better", "kn-sign better", "kn-sign building inq", "kn-sign path inq",
  ]);
  // nothing is lit or dimmed before the player chooses
  assert(nodes.every((e) => !/\b(sel|chain|dim)\b/.test(e.className)));
  // it opens on the research the age asks for next
  const first = ageView(s, rules)!.goal.researches.find((r) => r.state === "startable")!;
  assertEquals(ui.chosen, first.id);
  assert(byClass(win, "kn-side").textContent.includes(first.name));
  for (const text of ["Savoir", "trouvées", "Âge 2 → 3", "Lancer : ", "Ça ouvre"]) assert(win.textContent.includes(text), text);
  // the detail of the age lies over the tree, Escape closes it before the window
  click(byData(win, "detail"));
  assert(byClass(win, "kn-sheet").textContent.includes("Totem du clan") || byClass(win, "kn-sheet").textContent.includes("Grande halle"));
  assertEquals([ui.back(), ui.back(), ui.isOpen], [true, false, true]);
  // the panel already shows what the strip names: one button, not two
  assertEquals(byData(byClass(win, "age-strip"), "act"), undefined);
  click(byData(byClass(win, "kn-side"), "start", first.id));
  assertEquals([s.research?.unlock, built], [first.id, []]);
});

Deno.test("a piece with no research: green with its quarter, its panel tells price and gives, nothing to start", () => {
  const s = game();
  s.age = 2;
  const { ui, win, sent } = window_(s);
  Object.assign(ui.map.viewport, { clientWidth: 876, clientHeight: 598 });
  const piece = quarterPieces(rules).find((p) => p.kind.gives?.work)!;
  ui.open();
  seeAll(ui);
  const tile = () => win.all().find((e) => e.dataset.id === piece.id)!;
  assert(tile().className.includes("st-blocked"));
  click(tile());
  const side = byClass(win, "kn-side");
  for (const text of [piece.kind.name, `S’ouvre avec ${piece.build.name}`, "Donne"]) assert(side.textContent.includes(text), text);
  click(byData(side, "pick", piece.quarter.id));
  assertEquals([ui.chosen, sent], [piece.quarter.id, []]);
  s.unlocks.push(piece.quarter.id);
  ui.map.draw();
  seeAll(ui);
  assert(tile().className.includes("st-known"));
});

Deno.test("a chosen quarter lights all its pieces; the legend highlights one mark, again clears", () => {
  const s = game();
  s.age = 2;
  const { ui, win } = window_(s);
  Object.assign(ui.map.viewport, { clientWidth: 876, clientHeight: 598 });
  ui.open("greniers");
  seeAll(ui);
  const tiles = () => win.all().filter((e) => e.className.split(" ").includes("nd"));
  const has = (cls: string) => tiles().filter((e) => e.className.split(" ").includes(cls)).map((e) => e.dataset.id);
  const group = researchGroups(rules).find((g) => g.id === "greniers")!;
  assertEquals(has("sel"), ["greniers"]);
  // pieces in other panels too, improvements among them
  for (const m of group.members) if (tiles().some((e) => e.dataset.id === m.id)) assert(has("chain").includes(m.id), m.id);
  assert(has("chain").includes("grenier") && has("chain").includes("lampes"));
  assert(has("dim").includes("charbon"));
  ui.map.light("");
  assertEquals([has("dim"), has("sel")], [[], []]);
  // what it needs and what it opens are told apart, tiles and arrows
  ui.open("bas_fourneau");
  assert(has("in").includes("mines") && has("in").includes("charbon") && has("out").includes("outils_fer"));
  assertEquals(has("in").filter((id) => has("out").includes(id)), []);
  // no long line: what lights in another panel is told by its tile alone
  const panel = (id: string) => placeOf(rules, rules.unlocks.find((u) => u.id === id)!);
  assert(win.all().filter((e) => e.attrs["data-from"]).every((e) => panel(e.attrs["data-from"]) === panel(e.attrs["data-to"])));
  ui.open("pont");
  const arrows = win.all().filter((e) => e.attrs["data-way"] === "in").map((e) => `${e.attrs["data-from"]}>${e.attrs["data-to"]}`);
  assert(arrows.includes("hotte>pont"), arrows.join());
  ui.open("grenier");
  assert(byClass(win, "kn-side").textContent.includes("Fait partie de : Les greniers"));
  // what serves the whole city says no quarter
  ui.open("brouette");
  assert(!byClass(win, "kn-side").textContent.includes("Fait partie de"));
  ui.open("ferme");
  assert(byClass(win, "kn-brings").textContent.includes("Un quartier"));
  ui.map.light("");
  const lit = () => tiles().filter((e) => !e.className.split(" ").includes("off")).map((e) => e.dataset.id);
  const better = rules.unlocks.filter((u) => kindOf(rules, u) === "better").map((u) => u.id);
  click(byData(win, "brings", "better"));
  assertEquals(lit().sort(), better.sort());
  // drawn again, and from far: still highlighted
  ui.map.showAll();
  assertEquals(lit().sort(), better.sort());
  click(byData(win, "brings", "quarter"));
  assert(lit().includes("grenier") && lit().includes("charbon") && !lit().includes("brouette"));
  click(byData(win, "brings", "quarter"));
  assertEquals(lit().length, tiles().length);
});

Deno.test("the queue: searched after, taken out, through study and unstudy; stopping loses nothing", () => {
  const s = game();
  const open = rules.unlocks.filter((u) => u.cost[0]?.id === "tablet" && !u.auto && !u.needs?.length && !u.needsBuilds?.length && !u.needsAny && !u.stage && (u.age ?? 1) <= s.age);
  assert(open.length >= 2);
  const [one, two] = open;
  const { ui, win, sent } = window_(s);
  ui.open(one.id);
  const side = () => byClass(win, "kn-side");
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
  const knowledge = rules.unlocks.find((u) => u.id === "maison_savoir")!.id;
  s.unlocks.push(g.id, knowledge);
  const body = new El("div");
  body.append(...sidePanel(s, rules, g.id, { pick() {}, send() {}, build() {} }).body as unknown as El[]);
  const fold = byClass(body, "kn-group");
  assert(fold.textContent.includes("Le groupe · "), fold.textContent);
  const squares = fold.all().filter((e) => e.className.split(" ").includes("ui-tile"));
  assertEquals(squares.length, g.members.length);
  assert(squares.some((e) => e.className.includes("st-possible")));
  assert(!body.textContent.includes("✗"));
});

Deno.test("the age's component: what to do now in each state", () => {
  page();
  const s = game();
  const view = () => ageView(s, rules)!;
  // the first age has no research: its monument is a block to order in its quarter
  assertEquals([view().researches.all, view().monument], [0, "À commander"]);
  // what is missing for it comes first, and who gives it; with all of it, one click leads to its quarter
  assertEquals([view().next.title, view().next.sub], ["Produire : Corde 0 / 5", "Fait par : Cordier"]);
  s.inventory.slots.push({ id: "rope", n: 5 }, { id: "tablet", n: 5 });
  assert(view().next.sub.startsWith("Bâtis d’abord « "), view().next.sub);
  s.placed.push(at(5, "grow_research1", { grow: { ...newGrow(1, 0, 1), grown: [[0, 0, 0, 0, 0]] } as Placed["grow"] }));
  assertEquals([view().next.title, view().next.act?.do], ["Commander : Totem du clan", "monument"]);
  const full = ageProgress(s, rules, "full", { open() {}, build() {} }) as unknown as El;
  assertEquals(byData(full, "monument", "totem").textContent, "Voir");
  s.placed.push(at(7, "totem", { built: false, progress: 0 }));
  assertEquals([view().monument, view().next.title.startsWith("Bâtir : ")], ["En chantier", true]);
  s.placed.at(-1)!.built = true;
  assertEquals(view().monument, "Bâti");
  // the second age: a research to start, then why the one running waits
  s.placed.pop();
  s.age = 2;
  assertEquals([view().monument, view().next.act?.do], ["Fermé", "start"]);
  const first = view().next.act!.id;
  // no tablet at hand: it cannot be fed
  s.inventory.slots = [];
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
  const draw = () => researchPanel(s, rules, (a) => sent.push(a)) as unknown as El;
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
