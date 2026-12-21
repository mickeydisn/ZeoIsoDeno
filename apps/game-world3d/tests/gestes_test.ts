/**
 * Les gestes du joueur, sans navigateur : états et débits (fanions, panneau P, alertes),
 * barre rapide, annuler et refaire. Sur le vrai fichier de règles, avec un faux navigateur.
 *
 *   deno test -A apps/game-world3d/tests/gestes_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { flows } from "@iso-engine/game/flows.ts";
import type { Action, WorldView } from "@iso-engine/game/types.ts";
import { GameSession, type Store } from "../web/game/session.ts";
import { lookOf } from "../web/game/status.ts";
import { alertsOf, MAX_ALERTS } from "../web/game/alerts.ts";
import { rowsOf } from "../web/game/flowsPanel.ts";
import { Hotbar, hotbarKey, PATH, SLOTS } from "../web/game/hotbar.ts";
import { clickAmount, sortBag, tabOf, useCode } from "../web/game/bagLogic.ts";
import { chainOf, isNextAge, questsOf } from "../web/game/quests.ts";
import { History, HISTORY_SIZE, type Piece } from "../web/game/undo.ts";

const text = await Deno.readTextFile(new URL("../../../iso-config/game-rules/prehistoire.json", import.meta.url));
const { rules } = checkRules(JSON.parse(text));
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
  const ids = [put(s, "campfire", 3, 3, 1), put(s, "hut", 0, 0), put(s, "woodpile", 6, 6, 1), put(s, "gatherer", 8, 0)].map((p) => p!.id);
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
  const piece = put(s, "hut", 0, 0)!;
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
  // toutes les quêtes du fichier, chacune une fois, en chaînes
  assertEquals(q.map((x) => x.id).sort(), rules.objectives.map((o) => o.id).sort());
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
  assert(!isNextAge({ ...cabin, when: { type: "built" as const, build: "hut", n: 1 } }, s.state, rules));
});
