/**
 * L'arbre sur les VRAIES règles (iso-config/game-rules/) : la halle mène à l'âge 3,
 * le beffroi à l'âge 4, les bâtiments attendent leur recherche, les minerais attendent leur découverte,
 * le fichier reste exactement celui que formatRules écrit, et le jeu n'a pas d'avertissement d'équilibre grave.
 *
 *   deno test -A apps/game-rules/tests/arbre_test.ts
 */
import { chainsOf } from "@iso-engine/game/goals/objectives.ts";
import { assert, assertEquals } from "@std/assert";
import { balanceIssues } from "@iso-engine/game/work/chain.ts";
import { add, count } from "@iso-engine/game/goods/inventory.ts";
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { availableBuilds, newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openBuilds } from "@iso-engine/game/rules/lookup.ts";

const text = await readGameText();
const { rules: R, problems } = checkRules(JSON.parse(text));

const sim = (s: GameState, a: Action, rules: Rules = R) => reduce(s, a, rules);
/** Le sac grandit pour un essai : c'est la preuve que le coût est payé, pas celle que le sac le porte (le test de sac est à part). */
function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  out.inventory.size = 60;
  for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, R.items, id, n).inv;
  return out;
}
/** Pose et bâtit (le joueur est à côté, la main fait tout le travail). */
function build(s: GameState, id: string, x: number, y: number): GameState {
  s = sim(s, { type: "move", x: x + 1, y }).state;
  const p = sim(s, { type: "place", build: id, x, y, r: 0, cells: [{ x, y }] });
  const placed = p.events.find((e) => e.type === "placed");
  if (!placed || placed.type !== "placed") throw new Error(`${id} : ${JSON.stringify(p.events)}`);
  return sim(p.state, { type: "work", id: placed.id, dt: 1000 }).state;
}

Deno.test("fichier : aucun problème, rien de perdu par formatRules, aucun avertissement sur un objet sans usage ou un coût impossible", () => {
  assertEquals(problems, []);
  assertEquals(checkRules(JSON.parse(formatRules(R))).rules, R);
  const bad = balanceIssues(R).filter((i) => !["post_faible"].includes(i.code));
  assertEquals(bad.map((i) => `${i.code} ${i.id}`), []);
});

Deno.test("sac : le coût de la halle et celui du beffroi tiennent dans le sac de leur époque", () => {
  const slots = (b: string) => R.builds.find((x) => x.id === b)!.cost.reduce((n, c) => n + Math.ceil(c.n / R.items.find((i) => i.id === c.id)!.stack), 0);
  assert(slots("hall") <= 16, `halle : ${slots("hall")} cases, le sac de la hotte en a 16`);
  assert(slots("belfry") <= 24, `beffroi : ${slots("belfry")} cases, le grand sac en a 24`);
});

Deno.test("recherches : chaque bâtiment de l'âge 2 et 3 attend sa recherche, et le minerai sa découverte", () => {
  let s = { ...newGame(R, { seed: 1 }), age: 3 };
  const open = (st: GameState) => availableBuilds(st, R).map((b) => b.id);
  for (const id of ["kiln", "claypit", "grinder", "loom", "resintap", "tarpit", "cabane_b", "coalmine", "ironmine", "smelter_iron", "coppermine", "forge", "bakery", "waterwheel", "timberhouse", "warehouse", "belfry", "scriptorium"]) {
    assert(!open(s).includes(id), `${id} est ouvert sans recherche`);
  }
  assert(!open(s).includes("flaxpicker"), "le lin attend sa recherche");
  assert(open(s).includes("grow_research1"), "grow_research1 doit être ouvert");
  // the workshops are had only inside their composed building
  for (const id of ["carpenter", "engraver"]) assert(!open(s).includes(id) && R.builds.find((b) => b.id === id)!.hidden, id);
  // une recherche de l'âge 3 attend l'âge 3
  const early = sim({ ...s, age: 2 }, { type: "research", unlock: "cuivre" });
  assertEquals((early.events[0] as { reason: string }).reason, "needs_first");
  // la sève, la suie, l'ocre, le métal et (cuisson, élevage) un peu de nourriture sont les seules choses des coûts de recherche
  const vials = new Set(["tablet", "bark", "soot", "scroll", "root", "smoked_meat", "book", "chart", "blueprint", "dispatch", "tape", "chip"]); // + the food of the two cooking researches, and one vial per age from 4
  assertEquals(R.unlocks.filter((u) => u.cost.some((c) => !vials.has(c.id))).map((u) => u.id), []);
  s = { ...s, unlocks: ["terre_cuite"] };
  // the clay pit, the kiln and the mortar are had as pieces: their research is what counts
  const had = (st: GameState) => openBuilds(st, R).map((b) => b.id);
  assert(had(s).includes("claypit") && !had(s).includes("kiln"));
  s = { ...s, unlocks: ["terre_cuite", "four_briques"] };
  assert(had(s).includes("kiln") && !had(s).includes("grinder") && !open(s).includes("kiln"));
  s = { ...s, unlocks: ["terre_cuite", "four_briques", "mortier"] };
  assert(had(s).includes("grinder"));
});

Deno.test("minerais : fer, charbon, argile et cuivre refusés à la main sans leur découverte ; la pierre reste libre ; m_ironfind se valide au premier refus", () => {
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 } });
  const hit = (st: GameState, label: string) => sim(st, { type: "harvest", x: 1, y: 1, sheet: "VoxRock", label });
  for (const [label, item] of [["vox_ore_iron", "iron_ore"], ["vox_ore_coal", "coal"], ["vox_ore_clay", "clay"], ["vox_ore_copper", "copper_ore"]]) {
    const r = hit(s, label);
    assertEquals((r.events.find((e) => e.type === "refused") as { reason: string }).reason, "ore_unknown", label);
    assert(r.state.seen.includes(item));
  }
  assertEquals(hit(s, "vox_ore_stone").events.some((e) => e.type === "gesture"), true);
  // m_ironfind : on est allé toucher le fer
  let t = s;
  const chain = chainsOf(R, "minute")[0].map((o) => o.id);
  t = { ...t, done: chain.slice(0, chain.indexOf("m_ironfind")) };
  assert(!t.done.includes("m_ironfind"));
  t = hit(t, "vox_ore_iron").state;
  t = sim(t, { type: "move", x: 0, y: 0 }).state; // une action quelconque : les quêtes se relisent
  assert(t.done.includes("m_ironfind"), "m_ironfind validée par le refus");
  // après la découverte : accepté
  const known = { ...s, unlocks: ["charbon", "terre_cuite", "mines"] };
  assertEquals(hit(known, "vox_ore_iron").events.some((e) => e.type === "gesture"), true);
  assertEquals(count(hit(known, "vox_ore_coal").state.inventory, "coal"), 1);
});

Deno.test("recherche : sans aucune école, la hotte se finit avec le sac (Ama, 6 s par fiole)", () => {
  let s = give(newGame(R, { seed: 1 }), { tablet: 5 });
  s = sim(s, { type: "research", unlock: "hotte" }).state;
  for (let t = 0; t < 31 && !s.unlocks.includes("hotte"); t += 0.5) s = sim(s, { type: "tick", dt: 0.5 }).state;
  assert(s.unlocks.includes("hotte"));
  assertEquals(s.inventory.size, 16); // la hotte : le sac passe à 16 cases
});

Deno.test("réglages : les textes des causes et du refus sont dans le fichier, sans « Â » parasite", () => {
  for (const code of ["switched_off", "nowhere_to_store", "enough_stock", "conf_not_for", "ore_unknown", "research_wait", "reserve_full", "reserve_not_linked"]) {
    assert(R.texts[code], code);
  }
  // un « Â » de trop vient d'un texte lu deux fois en UTF-8 : seul le mot « Âge » le porte légitimement
  for (const [k, v] of Object.entries(R.texts)) assert(!/Â(?!ge)/.test(v), `texts.${k} : ${v}`);
  // un réglage refusé parle français, avec le nom du bâtiment
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 } });
  s = give(s, { wood: 20 });
  s = build(s, "woodpile", 3, 3);
  const r = sim(s, { type: "configure", id: s.placed[0].id, set: { off: true } });
  assertEquals((r.events[0] as { text: string }).text, "Réserve n'a pas ce réglage.");
});

Deno.test("places : 3 aux postes de l'âge 1, du lin et de la résine, 4 aux mines et à la glaisière, 2 aux ateliers et aux écoles, le relais garde ses porteurs", () => {
  const places = (id: string) => R.builds.find((b) => b.id === id)!.places;
  for (const id of ["gatherer", "stonepicker", "fibrepicker", "flaxpicker", "resintap", "grainpicker"]) assertEquals(places(id), 3, id);
  for (const id of ["ironmine", "coalmine", "coppermine", "claypit"]) assertEquals(places(id), 4, id);
  for (const b of R.builds.filter((x) => (x.workshop || x.role === "school") && !x.tableOf)) assertEquals(places(b.id), 2, b.id);
  assertEquals(places("relay"), undefined); // its `porters` is its places
  for (const t of ["post_full", "crew_too_big", "crew_short"]) assert(R.texts[t], t);
  // une seule personne garde le débit d'aujourd'hui : l'équipe voulue par défaut est 1 (un relais : toutes ses places)
  assertEquals(R.builds.filter((b) => b.role === "relay" && !b.robots && !b.carry).map((b) => b.porters), [2]);
});
