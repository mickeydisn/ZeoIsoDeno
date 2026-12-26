/**
 * Les gestes du joueur, sans navigateur : états et débits (fanions, panneau P, alertes),
 * barre rapide, annuler et refaire. Sur le vrai fichier de règles, avec un faux navigateur.
 *
 *   deno test -A apps/game-iso2/tests/gestes_test.ts
 */
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { flows } from "@iso-engine/game/flows.ts";
import type { Action, WorldView } from "@iso-engine/game/types.ts";
import { GameSession, type Store } from "../../../libs/web/gameUi/session.ts";
import { lookOf } from "../../../libs/web/gameUi/status.ts";
import { alertsOf, MAX_ALERTS } from "../../../libs/web/gameUi/alerts.ts";
import { rowsOf } from "../../../libs/web/gameUi/flowsPanel.ts";
import { Hotbar, hotbarKey, PATH, SLOTS } from "../../../libs/web/gameUi/hotbar.ts";
import { clickAmount, sortBag, tabOf, useCode } from "../../../libs/web/gameUi/bagLogic.ts";
import { chainOf, isNextAge, questsOf } from "../../../libs/web/gameUi/quests.ts";
import { History, HISTORY_SIZE, type Piece } from "../../../libs/web/gameUi/undo.ts";

const text = await readGameText();
const { rules } = checkRules(JSON.parse(text));
// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of rules.builds) delete b.hidden;
const say = (code: string, vars?: Record<string, string | number>) => rules.texts[code]?.replace(/\{(\w+)\}/g, (_, k) => String(vars?.[k] ?? "")) ?? code;

function fakeStore(): Store & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

/** Un monde plat avec 12 arbres autour de (0, 0). */
const view: WorldView = {
  near: () => Array.from({ length: 12 }, (_, i) => ({ x: i, y: 1, sheet: "VoxTree", label: "vox_tree_oak" })),
  blocked: () => null,
};

/** Une partie avec un sac bien rempli, le joueur au milieu. */
function game(): GameSession {
  const s = new GameSession(rules, "test-gestes", fakeStore(), view, { start: { x: 4, y: 4 } });
  s.state.inventory.slots = [["wood", 20], ["wood", 20], ["stone", 20], ["fiber", 20], ["rope", 10]].map(([id, n]) => ({ id: id as string, n: n as number }));
  s.dispatch({ type: "move", x: 4, y: 4 });
  return s;
}

/** Le joueur se place près de (x, y) : poser et bâtir demandent d'être à portée. */
const near = (s: GameSession, x: number, y: number) => void s.dispatch({ type: "move", x: x + 1, y: y + 1 });

const put = (s: GameSession, build: string, x: number, y: number, size = 2): Piece | null => {
  near(s, x, y);
  const cells = [];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) cells.push({ x: x + i, y: y + j });
  const e = s.dispatch({ type: "place", build, x, y, r: 0, cells }).find((e) => e.type === "placed");
  return e?.type === "placed" ? { id: e.id, build, x, y, r: 0, cells } : null;
};

Deno.test("panneau P : les chiffres sont ceux de flows()", () => {
  const s = game();
  const ids = [put(s, "campfire", 3, 3, 1), put(s, "grow_home1", 0, 0), put(s, "woodpile", 6, 6, 1), put(s, "gatherer", 8, 0)].map((p) => p!.id);
  for (const p of ids) {
    near(s, s.state.placed.find((q) => q.id === p)!.x, s.state.placed.find((q) => q.id === p)!.y);
    s.dispatch({ type: "work", id: p, dt: 10 });
  }
  for (let i = 0; i < 400; i++) s.dispatch({ type: "tick", dt: 0.25 });
  const all = flows(s.state, rules);
  const rows = rowsOf(s.state, rules);
  assert(rows.length > 0);
  for (const r of rows) assertEquals(r, all.items.find((i) => i.item === r.item));
  // tout ce qui bouge est dans le tableau
  for (const i of all.items) if (i.producedPerMin > 0 || i.consumedPerMin > 0 || i.stock > 0) assert(rows.some((r) => r.item === i.item), i.item);
});

Deno.test("fanions : bleu au chantier, vert qui travaille, jaune qui attend, rouge bloqué avec son objet", () => {
  const s = game();
  const post = put(s, "gatherer", 8, 0)!;
  const look = () => lookOf(flows(s.state, rules).buildings.find((b) => b.id === post.id)!, rules.builds.find((b) => b.id === "gatherer"), rules);
  assertEquals(look(), { mood: "site", item: null });
  near(s, 8, 0);
  s.dispatch({ type: "work", id: post.id, dt: 10 });
  // bâti, mais personne n'habite : il attend un habitant
  assertEquals(look()?.mood, "wait");
  // plus aucune plante qui ne reviendra : rouge, avec l'icône du bois
  const p = s.state.placed.find((x) => x.id === post.id)!;
  p.empty = "plants_gone";
  assertEquals(look(), { mood: "stuck", item: "wood" });
  p.empty = undefined;
  // un habitant qui travaille : vert
  s.state.citizens.push({ id: 1, name: "Ama", home: 0, job: post.id, depot: null, phase: "gather", x: 8, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
  p.worker = 1;
  assertEquals(look()?.mood, "work");
  // une hutte, un feu : pas de fanion
  const fire = put(s, "campfire", 3, 3, 1)!;
  near(s, 3, 3);
  s.dispatch({ type: "work", id: fire.id, dt: 10 });
  assertEquals(lookOf(flows(s.state, rules).buildings.find((b) => b.id === fire.id)!, rules.builds.find((b) => b.id === "campfire"), rules), null);
});

Deno.test("alertes : trois lignes au plus, une par cause, les rouges d'abord", () => {
  const s = game();
  // quatre postes arrêtés pour quatre causes différentes
  const causes = ["plants_gone", "few_trees", "no_path_depot", "no_depot_built"];
  causes.forEach((code, i) => {
    const p = put(s, "gatherer", i * 3, 10)!;
    s.dispatch({ type: "work", id: p.id, dt: 10 });
    s.state.placed.find((x) => x.id === p.id)!.empty = code;
  });
  const two = put(s, "gatherer", 20, 10)!;
  s.dispatch({ type: "work", id: two.id, dt: 10 });
  s.state.placed.find((x) => x.id === two.id)!.empty = "plants_gone";
  const list = alertsOf(s.state, rules, say);
  assertEquals(list.length, MAX_ALERTS);
  assertEquals(new Set(list.map((a) => a.code)).size, list.length);
  assert(list.every((a) => a.level === "stuck"));
  assertEquals(list[0].code, "plants_gone"); // la cause qui touche deux postes passe devant
  assertEquals(list[0].ids.length, 2);
  // rien d'arrêté : aucune alerte
  assertEquals(alertsOf(game().state, rules, say), []);
});

Deno.test("barre rapide : 9 cases, gardée par monde, case libre, clic droit vide", () => {
  const store = fakeStore();
  const bar = new Hotbar(store, "mondeA");
  assertEquals(bar.slots.length, SLOTS);
  assertEquals(bar.put("hut"), 0);
  assertEquals(bar.put("campfire"), 1);
  assertEquals(bar.put("hut"), 0); // déjà là
  bar.set(4, PATH);
  bar.set(5, "hut"); // il quitte la case 0
  assertEquals(bar.slots.slice(0, 6), [null, "campfire", null, null, PATH, "hut"]);
  bar.clear(1);
  assertEquals(bar.slots[1], null);
  // une autre session du même monde la retrouve, un autre monde non
  assertEquals(new Hotbar(store, "mondeA").slots, bar.slots);
  assertEquals(new Hotbar(store, "mondeB").slots, Array(SLOTS).fill(null));
  // une sauvegarde abîmée ne casse rien
  store.setItem(hotbarKey("mondeC"), "{pas du json");
  assertEquals(new Hotbar(store, "mondeC").slots, Array(SLOTS).fill(null));
  // barre pleine : put rend -1
  const full = new Hotbar(fakeStore(), "x");
  for (let i = 0; i < SLOTS; i++) full.set(i, `b${i}`);
  assertEquals(full.put("hut"), -1);
});

Deno.test("annuler : poser, Ctrl+Z, le sac est revenu au même compte ; refaire le repose", () => {
  const s = game();
  const history = new History((a: Action) => s.dispatch(a));
  const bag = () => JSON.stringify(s.state.inventory);
  const before = bag();
  const piece = put(s, "grow_home1", 0, 0)!;
  history.record({ kind: "made", pieces: [piece] });
  assert(bag() !== before);
  assertEquals(history.undo().done, 1);
  assertEquals(bag(), before);
  assertEquals(s.state.placed.length, 0);
  assertEquals(history.redoable, 1);
  assertEquals(history.redo().done, 1);
  assertEquals(s.state.placed.length, 1);
  assert(bag() !== before);
  // et on peut annuler de nouveau : l'identifiant neuf a été suivi
  assertEquals(history.undo().done, 1);
  assertEquals(bag(), before);
});

Deno.test("annuler une reprise : le bâtiment revient au même endroit, le sac est payé de nouveau", () => {
  const s = game();
  const history = new History((a: Action) => s.dispatch(a));
  const piece = put(s, "woodpile", 6, 6, 1)!;
  const afterPlace = JSON.stringify(s.state.inventory);
  s.dispatch({ type: "dismantle", id: piece.id });
  history.record({ kind: "taken", pieces: [piece] });
  assertEquals(history.undo().done, 1);
  assertEquals(JSON.stringify(s.state.inventory), afterPlace);
  assertEquals(s.state.placed.map((p) => [p.build, p.x, p.y]), [["woodpile", 6, 6]]);
  // une pose neuve efface ce qu'on pouvait refaire
  history.record({ kind: "made", pieces: [put(s, "woodpile", 9, 9, 1)!] });
  assertEquals(history.redoable, 0);
});

Deno.test("annuler : une ligne est un seul geste, 20 gestes au plus, un refus est dit", () => {
  const s = game();
  const history = new History((a: Action) => s.dispatch(a));
  const line = [0, 1, 2, 3].map((i) => put(s, "woodpile", i, 12, 1)!);
  history.record({ kind: "made", pieces: line });
  assertEquals(s.state.placed.length, 4);
  assertEquals(history.undo().done, 4);
  assertEquals(s.state.placed.length, 0);
  // 25 poses : seules les 20 dernières s'annulent
  const h2 = new History((a: Action) => s.dispatch(a));
  for (let i = 0; i < HISTORY_SIZE + 5; i++) h2.record({ kind: "made", pieces: [{ id: 1000 + i, build: "slab", x: i, y: 0, r: 0, cells: [] }] });
  assertEquals(h2.undoable, HISTORY_SIZE);
  // trop loin pour reprendre : le refus est rendu et le geste reste à annuler
  const far = put(s, "woodpile", 6, 6, 1)!;
  const h3 = new History((a: Action) => s.dispatch(a));
  h3.record({ kind: "made", pieces: [far] });
  s.dispatch({ type: "move", x: 60, y: 60 });
  const o = h3.undo();
  assertEquals(o.done, 0);
  assert(o.refused.length > 0, "le refus doit être dit");
  assertEquals(h3.undoable, 1);
  assertEquals(count(s.state.inventory, "wood") > 0, true);
});

Deno.test("sac : Ranger réunit les piles, les fabrications ont leur onglet, un clic déplace une pile", () => {
  const messy = { size: 12, slots: [{ id: "stone", n: 5 }, { id: "wood", n: 7 }, { id: "stone", n: 18 }, { id: "wood", n: 20 }, { id: "fiber", n: 2 }] };
  const sorted = sortBag(messy, rules);
  // 25 bois = 20 + 5, 23 pierres = 20 + 3, 2 fibres, dans l'ordre du fichier (bois, pierre, fibres)
  assertEquals(sorted.slots, [{ id: "wood", n: 20 }, { id: "wood", n: 7 }, { id: "stone", n: 20 }, { id: "stone", n: 3 }, { id: "fiber", n: 2 }]);
  for (const id of ["wood", "stone", "fiber"]) assertEquals(count(sorted, id), count(messy, id));
  assertEquals(sorted.size, 12);
  // les outils, les matières, le savoir
  const tab = (id: string) => tabOf(rules.recipes.find((r) => r.id === id)!, rules);
  assertEquals([tab("axe"), tab("rope"), tab("tablet")], ["tools", "matter", "know"]);
  assertEquals(clickAmount(rules, "wood", 35, false), 20); // une pile
  assertEquals(clickAmount(rules, "wood", 35, true), 35); // Maj : tout
  assertEquals(clickAmount(rules, "wood", 6, false), 6);
  // chaque objet a son texte « à quoi ça sert », les inconnus ont le texte commun
  for (const i of rules.items) assert(useCode(rules, i.id).startsWith("item_use_"), i.id);
  assertEquals(useCode(rules, "unobtainium"), "item_use_default");
});

Deno.test("textes : jamais d'accent abîmé dans le fichier de règles", () => {
  for (const [code, t] of Object.entries(rules.texts)) assert(!/Ã|Â|�/.test(t), code);
});

Deno.test("quêtes : les objectifs du fichier, faits, en cours, à venir ; l'âge suivant reste caché", () => {
  const s = game();
  s.state.done = [];
  let q = questsOf(s.state, rules);
  // toutes les quêtes du fichier, chacune une fois, en chaînes ; those of the other planets are not shown at home,
  // and a growing building's own quests only once it is there
  const main = (id: string) => rules.objectives.find((o) => o.id === id)!.line !== "grow";
  assertEquals(q.map((x) => x.id).filter(main).sort(), rules.objectives.filter((o) => !o.planet && o.line !== "grow").map((o) => o.id).sort());
  assertEquals(new Set(q.map((x) => x.id)).size, q.length);
  for (const line of ["minute", "long", "phase"] as const) assertEquals(q.filter((x) => x.line === line && x.state === "now").length, 1, line);
  assertEquals(q.find((x) => x.line === "minute" && x.state === "now")!.id, chainOf(rules, "minute")[0].id);
  assert(q.filter((x) => x.line === "minute" && x.state === "later").length > 5);
  // une quête faite passe en « done », la suivante devient « now » avec son avancement
  s.dispatch({ type: "tick", dt: 0.25 });
  s.state.stats.produced.wood = 5;
  s.dispatch({ type: "tick", dt: 0.25 });
  q = questsOf(s.state, rules);
  assertEquals(q.find((x) => x.id === "m_wood")!.state, "done");
  assertEquals(q.find((x) => x.id === "m_stone")!.state, "now");
  assert(q.every((x) => x.help.startsWith("quest_help_") && x.help in rules.texts), "chaque quête a sa phrase d'aide");
  // le texte de l'âge suivant : une quête à venir qui demande une cabane (âge 2) est cachée
  const cabin = { id: "x", line: "minute" as const, text: "Pose une cabane de bois", when: { type: "built" as const, build: "cabane_a", n: 1 } };
  assert(isNextAge(cabin, s.state, rules));
  assert(!isNextAge({ ...cabin, when: { type: "built" as const, build: "grow_home1", n: 1 } }, s.state, rules));
});

// ---------- le tracé des chemins ----------
import { blockAt, edgeTile, elbow, follow, planErase, planRoute, straightLine, touches, type RouteInput } from "../../../libs/web/gameUi/routing.ts";

const P = (x: number, y: number) => ({ x, y });
const keys = (l: { x: number; y: number }[]) => l.map((p) => `${p.x},${p.y}`).join(" ");
/** Un monde sans rien de gênant, que chaque test garnit. */
const route = (o: Partial<RouteInput> & Pick<RouteInput, "start" | "end">): ReturnType<typeof planRoute> =>
  planRoute({ buildings: [], hasPath: () => false, reasonOf: () => null, isWater: () => false, bridge: { cost: 2, max: 16, wood: 100 }, ...o });

Deno.test("chemins : un seul coude en L, le grand côté d'abord, jamais de diagonale", () => {
  assertEquals(keys(elbow(P(0, 0), P(3, 1), true)), "0,0 1,0 2,0 3,0 3,1");
  assertEquals(keys(elbow(P(0, 0), P(3, 1), false)), "0,0 0,1 1,1 2,1 3,1");
  const r = route({ start: P(0, 0), end: P(5, 2) });
  assertEquals(r.horizFirst, true); // 5 > 2 : on va d'abord en x
  assertEquals(keys(r.all), "0,0 1,0 2,0 3,0 4,0 5,0 5,1 5,2");
  assertEquals(route({ start: P(0, 0), end: P(2, 6) }).horizFirst, false);
  // R inverse le coude ; vers la gauche et le haut aussi
  assertEquals(keys(route({ start: P(0, 0), end: P(5, 2), flip: true }).all), "0,0 0,1 0,2 1,2 2,2 3,2 4,2 5,2");
  assertEquals(keys(route({ start: P(4, 4), end: P(2, 3) }).all), "4,4 3,4 2,4 2,3");
  // jamais de diagonale : deux cases qui se suivent se touchent par un côté
  for (const [a, b, f] of [[P(0, 0), P(7, -4), false], [P(9, 9), P(1, 2), true], [P(3, 3), P(3, 3), false]] as const) {
    const all = route({ start: a, end: b, flip: f }).all;
    for (let i = 1; i < all.length; i++) assertEquals(Math.abs(all[i].x - all[i - 1].x) + Math.abs(all[i].y - all[i - 1].y), 1);
  }
  // Maj : la ligne droite, sur le grand côté
  assertEquals(keys(straightLine(P(0, 0), P(5, 2))), "0,0 1,0 2,0 3,0 4,0 5,0");
  assertEquals(keys(route({ start: P(0, 0), end: P(1, 4), straight: true }).all), "0,0 0,1 0,2 0,3 0,4");
});

Deno.test("chemins : on s'accroche au bord d'un bâtiment, au départ et à l'arrivée", () => {
  const hut = { id: 1, cells: [P(0, 0), P(1, 0), P(0, 1), P(1, 1)] };
  const pile = { id: 2, cells: [P(8, 1)] };
  // clic dans la hutte, glisser vers la réserve : le départ est la case libre la plus proche de la réserve
  assertEquals(edgeTile(hut, P(8, 1), [hut, pile]), P(2, 1)); // le côté est, à la hauteur de la réserve
  const r = route({ start: P(0, 0), end: P(8, 1), buildings: [hut, pile] });
  assertEquals(r.all[0].x >= 2 || r.all[0].y >= 2 || r.all[0].x < 0 || r.all[0].y < 0, true);
  assertEquals(blockAt(r.all[0], [hut, pile]), null); // jamais sur un bâtiment
  assertEquals(r.all[r.all.length - 1], P(7, 1)); // l'arrivée : le bord ouest de la réserve
  assertEquals(r.linked.sort(), [1, 2]);
  assertEquals(r.ok, true);
  assertEquals(r.dangling, false);
  // un bout qui ne touche rien : on le dit, sans bloquer
  const lone = route({ start: P(0, 0), end: P(5, 0) });
  assertEquals([lone.dangling, lone.ok, lone.linked], [true, true, []]);
  // même bâtiment aux deux bouts : rien à tracer
  assertEquals(route({ start: P(0, 0), end: P(1, 1), buildings: [hut] }).tiles, []);
  assert(touches([P(5, 5)], (p) => p.x === 6 && p.y === 5));
});

Deno.test("chemins : cases gênées en rouge avec la raison, l'autre coude d'abord, le minerai ne gêne pas", () => {
  const tree = P(3, 0);
  const reasonOf = (p: { x: number; y: number }) => (p.x === tree.x && p.y === tree.y ? "plant_in_way" : null);
  // le coude par le haut passe sur l'arbre : le jeu prend l'autre coude, sans rien refuser
  const r = route({ start: P(0, 0), end: P(5, 3), reasonOf });
  assertEquals(r.bad, []);
  assertEquals(r.horizFirst, false);
  assert(r.ok);
  // deux coudes gênés : le sentier contourne tout seul
  const blocked = (p: { x: number; y: number }) => (p.x === 3 && p.y === 0) || (p.x === 0 && p.y === 2) ? "plant_in_way" : p.x === 4 && p.y === 3 ? "too_steep" : null;
  const round = route({ start: P(0, 0), end: P(5, 3), reasonOf: blocked });
  assert(round.ok && round.all.every((t) => !blocked(t)));
  // l'arrivée enfermée : aucun chemin, une seule raison, rien à poser
  const shut = route({ start: P(0, 0), end: P(5, 3), reasonOf: (p) => Math.abs(p.x - 5) + Math.abs(p.y - 3) === 1 ? "too_steep" : null });
  assertEquals(shut.ok, false);
  assert(shut.bad.length >= 1 && shut.bad.every((b) => b.reason === "no_way"));
  // un bâtiment sur le trajet : sol pris
  const wall = route({ start: P(0, 0), end: P(5, 0), straight: true, buildings: [{ id: 9, cells: [P(2, 0)] }] });
  assertEquals(wall.bad.map((b) => b.reason), ["ground_taken"]);
  // un chemin déjà posé ne gêne plus et n'est pas reposé
  const old = route({ start: P(0, 0), end: P(3, 0), hasPath: (p) => p.x === 1, reasonOf: (p) => (p.x === 1 ? "plant_in_way" : null) });
  assertEquals(keys(old.tiles), "0,0 2,0 3,0");
  assert(old.ok);
});

Deno.test("chemins : l'eau demande le pont de rondins, compte le bois et ses limites", () => {
  const wet = (p: { x: number; y: number }) => p.x >= 2 && p.x <= 4;
  const none = route({ start: P(0, 0), end: P(6, 0), isWater: wet, bridge: { cost: undefined, max: 16, wood: 50 } });
  assertEquals([none.ok, none.bad.length, none.bad[0].reason], [false, 3, "need_bridge"]);
  const ok = route({ start: P(0, 0), end: P(6, 0), isWater: wet, bridge: { cost: 2, max: 16, wood: 50 } });
  assertEquals([ok.ok, ok.water, ok.wood], [true, 3, 6]);
  const poor = route({ start: P(0, 0), end: P(6, 0), isWater: wet, bridge: { cost: 2, max: 16, wood: 4 } });
  assertEquals([poor.ok, poor.short, poor.bad.length], [false, true, 0]);
  const long = route({ start: P(0, 0), end: P(6, 0), isWater: wet, bridge: { cost: 2, max: 2, wood: 50 } });
  assertEquals([long.ok, long.bad[0].reason], [false, "too_much_water"]);
});

Deno.test("chemins : effacer suit la même forme et ne touche que les chemins", () => {
  const road = new Set(["1,0", "2,0", "5,0"]);
  const gone = planErase({ start: P(0, 0), end: P(5, 0), buildings: [], hasPath: (p) => road.has(`${p.x},${p.y}`) });
  assertEquals(keys(gone), "1,0 2,0 5,0");
});

Deno.test("trails by hand: the tiles under the mouse, a step back shortens, a loop closes, blocked tiles are gone round", () => {
  const draw = (...pts: { x: number; y: number }[]) => pts.reduce<{ x: number; y: number }[]>(follow, []);
  // a U shape stays a U: the game used to answer with one bend from the first tile to the last
  const u = draw(P(0, 0), P(0, 4), P(4, 4), P(4, 0));
  assertEquals(keys(route({ start: P(0, 0), end: P(4, 0), trail: u }).all), "0,0 0,1 0,2 0,3 0,4 1,4 2,4 3,4 4,4 4,3 4,2 4,1 4,0");
  // a quick mouse skips tiles: they are filled, never in diagonal
  const fast = draw(P(0, 0), P(5, 3));
  for (let i = 1; i < fast.length; i++) assertEquals(Math.abs(fast[i].x - fast[i - 1].x) + Math.abs(fast[i].y - fast[i - 1].y), 1);
  assertEquals(keys(draw(P(0, 0), P(6, 0), P(3, 0))), "0,0 1,0 2,0 3,0");
  const loop = draw(P(0, 0), P(4, 0), P(4, 4), P(0, 4), P(0, 0));
  const ring = route({ start: P(0, 0), end: P(0, 0), trail: loop });
  assertEquals([ring.tiles.length, ring.ok], [16, true]);
  // a tree under the line: round it, the rest exactly as drawn
  const tree = route({ start: P(0, 0), end: P(6, 0), trail: draw(P(0, 0), P(6, 0)), reasonOf: (p) => p.x === 3 && p.y === 0 ? "plant_in_way" : null });
  assert(tree.ok && tree.all.some((t) => t.x === 3 && Math.abs(t.y) === 1) && tree.all.some((t) => t.x === 5 && t.y === 0));
  // from inside a hut to inside a pile: only the ground between them
  const hut = { id: 1, cells: [P(0, 0), P(1, 0)] }, pile = { id: 2, cells: [P(6, 0)] };
  const link = route({ start: P(0, 0), end: P(6, 0), trail: draw(P(0, 0), P(6, 0)), buildings: [hut, pile] });
  assertEquals([keys(link.all), link.linked.sort(), link.ok], ["2,0 3,0 4,0 5,0", [1, 2], true]);
  // over the river, by hand too
  const wet = (p: { x: number; y: number }) => p.x === 2 || p.x === 3;
  assertEquals(route({ start: P(0, 0), end: P(5, 0), trail: draw(P(0, 0), P(5, 0)), isWater: wet }).wood, 4);
  assertEquals(route({ start: P(0, 0), end: P(5, 0), trail: draw(P(0, 0), P(5, 0)), isWater: wet, bridge: { cost: undefined, max: 16, wood: 0 } }).bad[0].reason, "need_bridge");
  // erasing by hand takes only what the mouse went over
  assertEquals(keys(planErase({ start: P(0, 0), end: P(2, 2), trail: draw(P(0, 0), P(0, 2), P(2, 2)), buildings: [], hasPath: () => true })), "0,0 0,1 0,2 1,2 2,2");
});
