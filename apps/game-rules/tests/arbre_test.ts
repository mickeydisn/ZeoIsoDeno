/**
 * L'arbre sur les VRAIES règles (iso-config/game-rules/) : les bâtiments attendent leur recherche, les minerais
 * attendent leur découverte, le fichier reste celui que formatRules écrit, et pas d'avertissement d'équilibre grave.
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

Deno.test("sac : chaque étape de la halle et du beffroi tient dans le sac de son époque", () => {
  // a building in stages is paid one stage at a time, the rest brought by the carriers
  const bag = (id: string) => R.unlocks.find((u) => u.id === id)!.effects.bag!;
  const most = (b: string) => Math.max(...R.builds.find((x) => x.id === b)!.stages!.map((st) => st.cost.reduce((n, c) => n + Math.ceil(c.n / R.items.find((i) => i.id === c.id)!.stack), 0)));
  assert(most("hall") <= bag("hotte"), `halle : ${most("hall")} cases`);
  assert(most("belfry") <= bag("grand_sac"), `beffroi : ${most("belfry")} cases`);
});

Deno.test("recherches : un bâtiment attend sa recherche, et une recherche son âge", () => {
  const s = { ...newGame(R, { seed: 1 }), age: 3 };
  const open = availableBuilds(s, R).map((b) => b.id);
  const started = new Set(R.unlocks.filter((u) => u.start).flatMap((u) => u.effects.builds ?? []));
  for (const u of R.unlocks) {
    const had = openBuilds({ ...s, age: 7, unlocks: [u.id] }, R).map((b) => b.id);
    for (const id of u.effects.builds ?? []) {
      if (!started.has(id)) assert(!open.includes(id), `${id} est ouvert sans recherche`);
      if (!R.builds.find((b) => b.id === id)!.tableOf) assert(had.includes(id), `${u.id} n'ouvre pas ${id}`);
    }
  }
  // une recherche de l'âge 3 attend l'âge 3
  const later = R.unlocks.find((u) => u.age === 3 && !u.start)!;
  const early = sim({ ...s, age: 2 }, { type: "research", unlock: later.id });
  assertEquals((early.events[0] as { reason: string }).reason, "needs_first");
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
  const known = { ...s, unlocks: R.unlocks.map((u) => u.id) };
  assertEquals(hit(known, "vox_ore_iron").events.some((e) => e.type === "gesture"), true);
  assert(count(hit(known, "vox_ore_coal").state.inventory, "coal") > 0);
});

Deno.test("recherche : sans aucune école, la hotte se finit avec le sac", () => {
  const hotte = R.unlocks.find((u) => u.id === "hotte")!;
  let s = give(newGame(R, { seed: 1 }), Object.fromEntries(hotte.cost.map((c) => [c.id, c.n])));
  s = sim(s, { type: "research", unlock: "hotte" }).state;
  for (let t = 0; t < 1000 && !s.unlocks.includes("hotte"); t += 0.5) s = sim(s, { type: "tick", dt: 0.5 }).state;
  assert(s.unlocks.includes("hotte"));
  assertEquals(s.inventory.size, hotte.effects.bag);
});

Deno.test("réglages : les textes des causes et du refus sont dans le fichier, sans « Â » parasite", () => {
  for (const code of ["switched_off", "nowhere_to_store", "enough_stock", "conf_not_for", "ore_unknown", "research_wait", "reserve_full", "reserve_not_linked", "post_full", "crew_too_big", "crew_short"]) {
    assert(R.texts[code], code);
  }
  // un « Â » de trop vient d'un texte lu deux fois en UTF-8 : seul le mot « Âge » le porte légitimement
  for (const [k, v] of Object.entries(R.texts)) assert(!/Â(?!ge)/.test(v), `texts.${k} : ${v}`);
  // un réglage refusé parle français, avec le nom du bâtiment
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 } });
  const pile = R.builds.find((b) => b.id === "woodpile")!;
  s = give(s, Object.fromEntries(pile.cost.map((c) => [c.id, c.n])));
  s = build(s, "woodpile", 3, 3);
  const r = sim(s, { type: "configure", id: s.placed[0].id, set: { off: true } });
  assert((r.events[0] as { text: string }).text.includes(pile.name));
});

Deno.test("places : les porteurs d'un relais sont ses places", () => {
  for (const b of R.builds.filter((x) => x.role === "relay")) assertEquals(b.places, undefined, b.id);
});
