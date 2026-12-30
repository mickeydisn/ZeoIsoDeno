/**
 * The schools and the line of researches: a lesson takes the colours together, the teachers add up
 * (Ama with the bag, each school with its stock), the carriers bring the vials to the schools,
 * a colour that is missing stops the lesson and says which. And the ores that a research keeps closed.
 */
import { assert, assertEquals, assertNotEquals } from "@std/assert";
import { count } from "../goods/inventory.ts";
import { balanceIssues } from "../work/chain.ts";
import { holds } from "../goals/objectives.ts";
import { checkRules } from "../rules.ts";
import { researchStatus } from "../state.ts";
import { flows } from "../goods/flows.ts";
import { newGame } from "../state.ts";
import { arbreRaw, arbreRules, harness } from "./arbre.ts";

/** The rules: the hotte (5 tablets), a research of 2 colours, 6 small ones for the line, the ore of iron closed by `mines`. */
const R = arbreRules((raw) => {
  // the speed of the lessons alone: homes too far in age to help (dwellers_test.ts)
  raw.builds.find((b: { id: string }) => b.id === "hut").dwellerAge = 9;
  raw.unlocks.push({ id: "duo", name: "Le duo", text: "", cost: [{ id: "tablet", n: 4 }, { id: "bark", n: 4 }], seconds: 3, effects: {} });
  raw.unlocks.push({ id: "gros", name: "Le gros", text: "", cost: [{ id: "tablet", n: 40 }], seconds: 3, effects: {} });
  for (let i = 1; i <= 6; i++) raw.unlocks.push({ id: `x${i}`, name: `Petit ${i}`, text: "", cost: [{ id: "bark", n: 1 }], seconds: 3, effects: {} });
  raw.unlocks.find((u: { id: string }) => u.id === "mines").effects = { ores: ["iron_ore"], builds: ["ironmine", "smelter_iron"] };
});
const H = harness(R);
const { sim, give, pass, until } = H;
const done = (id: string) => (s: { unlocks: string[] }) => s.unlocks.includes(id);

/** A hamlet with `n` schools, waited until every school has its master. */
function schools(n: number, extra: [string, string, number][] = [], stock: Record<string, number> = {}) {
  const parts: [string, string, number][] = [...extra];
  for (let i = 0; i < n; i++) parts.push([`ecole${i + 1}`, "school", 6 + 4 * i]);
  const h = H.hamlet(parts, stock);
  const ids = Array.from({ length: n }, (_, i) => h.id[`ecole${i + 1}`]);
  const r = until(h.s, (s) => ids.every((id) => s.citizens.some((z) => z.id === s.placed.find((p) => p.id === id)!.worker && z.phase === "work")), 200);
  assert(r.t < 200, "every school has its master");
  return { s: r.s, id: h.id, ids };
}

/** Puts `n` vials of `item` in a school, by hand. */
function stockSchool(s: ReturnType<typeof give>, id: number, item: string, n: number) {
  const p = s.placed.find((q) => q.id === id)!;
  let t = give(s, { [item]: n });
  t = sim(t, { type: "move", x: p.x, y: p.y + 1 }).state;
  t = sim(t, { type: "deposit", id, item, n }).state;
  assertEquals(count(t.inventory, item), 0, "all the vials went to the school");
  return t;
}

Deno.test("école : sans maître elle ne consomme rien, et dit pourquoi", () => {
  let s = H.put(newGame(R, { seed: 1, start: { x: 0, y: 0 } }), "school", 4, 4);
  const id = s.id;
  const t = stockSchool(s.s, id, "tablet", 5);
  let g = sim(t, { type: "research", unlock: "hotte" }).state;
  g = pass(g, 60);
  assertEquals(researchStatus(g, R)?.fed, 0);
  assertEquals(g.placed.find((p) => p.id === id)!.input, [{ id: "tablet", n: 5 }]);
  const f = flows(g, R).buildings.find((b) => b.id === id)!;
  assertEquals([f.status, f.why?.code], ["blocked", "no_citizen"]);
});

Deno.test("recherche : sans école, 5 fioles du sac font 30 s (Ama, une fiole toutes les 6 s)", () => {
  const s = sim(give(newGame(R, { seed: 1 }), { tablet: 5 }), { type: "research", unlock: "hotte" }).state;
  const r = until(s, done("hotte"));
  console.log(`sans école : ${r.t} s`);
  assert(r.t >= 29.5 && r.t <= 31, `${r.t} s`);
  assertEquals(count(r.s.inventory, "tablet"), 0);
});

Deno.test("recherche : une école pleine et un sac vide font 15 s ; deux écoles pleines font 7,5 s", () => {
  const one = schools(1);
  const s1 = sim(stockSchool(one.s, one.ids[0], "tablet", 5), { type: "research", unlock: "hotte" }).state;
  const r1 = until(s1, done("hotte"));
  console.log(`1 école : ${r1.t} s`);
  assert(r1.t >= 14.5 && r1.t <= 16, `${r1.t} s`);
  // the bag is still empty: only the school taught
  assertEquals(count(r1.s.inventory, "tablet"), 0);

  const two = schools(2);
  let s2 = stockSchool(two.s, two.ids[0], "tablet", 5);
  s2 = stockSchool(s2, two.ids[1], "tablet", 5);
  s2 = sim(s2, { type: "research", unlock: "hotte" }).state;
  const r2 = until(s2, done("hotte"));
  console.log(`2 écoles : ${r2.t} s`);
  assert(r2.t >= 7 && r2.t <= 8.5, `${r2.t} s`);
});

Deno.test("recherche : Ama et l'école s'additionnent", () => {
  const one = schools(1);
  let s = stockSchool(one.s, one.ids[0], "tablet", 10);
  s = give(s, { tablet: 10 }); // de quoi enseigner : 10 dans l'école, 10 dans le sac
  s = sim(s, { type: "research", unlock: "gros" }).state; // 40 fioles : on ne finit pas, on mesure
  s = pass(s, 18);
  // 1/3 + 1/6 = 1/2 fiole par seconde : 9 en 18 s (l'école d'abord, puis le sac)
  const fed = researchStatus(s, R)!.fed;
  assert(fed >= 8 && fed <= 9, `fiole(s) : ${fed}`);
});

Deno.test("recherche à deux couleurs : la leçon prend les couleurs ensemble, et s'arrête à la couleur qui manque", () => {
  let s = give(newGame(R, { seed: 1 }), { tablet: 4 });
  s = sim(s, { type: "research", unlock: "duo" }).state;
  s = pass(s, 60);
  const st = researchStatus(s, R)!;
  // une fiole d'ocre, puis plus rien : l'écorce manque, et la leçon le dit
  assertEquals(s.research!.fed, { tablet: 1 });
  assertEquals(st.waiting?.code, "research_wait");
  assertEquals(st.waiting?.vars?.item, "Écorce peinte");
  // les deux couleurs arrivent : elles avancent côte à côte
  s = give(s, { bark: 4 });
  s = pass(s, 6.2);
  assertEquals(s.research!.fed, { tablet: 1, bark: 1 });
  s = pass(s, 6.2);
  assertEquals(s.research!.fed, { tablet: 2, bark: 1 });
  const r = until(s, done("duo"));
  assert(r.t < 40 && r.s.unlocks.includes("duo"));
});

Deno.test("recherche : la file de 5, on change l'ordre ou on annule sans rien perdre, la suivante démarre seule", () => {
  let s = give(newGame(R, { seed: 1 }), { tablet: 6, bark: 6 });
  s = sim(s, { type: "study", unlock: "hotte" }).state; // rien ne tourne : elle démarre
  assertEquals(s.research?.unlock, "hotte");
  for (const id of ["pont", "grenier", "mines"]) s = sim(s, { type: "study", unlock: id }).state;
  assertEquals(s.studies, ["pont", "grenier", "mines"]);
  // "mines" demande "grenier" : il ne peut pas passer devant
  const refusedMove = sim(s, { type: "restudy", from: 2, to: 0 });
  assertEquals(refusedMove.events[0].type, "refused");
  assertEquals(refusedMove.state, s);
  // "pont" et "grenier" ne dépendent pas l'un de l'autre
  s = sim(s, { type: "restudy", from: 1, to: 0 }).state;
  assertEquals(s.studies, ["grenier", "pont", "mines"]);
  // on ne retire pas "grenier" tant que "mines" l'attend ; on retire "mines" sans rien perdre
  assertEquals(sim(s, { type: "unstudy", index: 0 }).events[0].type, "refused");
  s = sim(s, { type: "unstudy", index: 2 }).state;
  assertEquals(s.studies, ["grenier", "pont"]);
  assertEquals(count(s.inventory, "bark"), 6);
  // la même recherche deux fois, ou une 6e : refusé
  assertEquals((sim(s, { type: "study", unlock: "pont" }).events[0] as { reason: string }).reason, "study_twice");
  for (const id of ["x1", "x2", "x3"]) s = sim(s, { type: "study", unlock: id }).state;
  assertEquals(s.studies.length, 5);
  assertEquals((sim(s, { type: "study", unlock: "x4" }).events[0] as { reason: string }).reason, "study_full");
  // la hotte finit : la première de la file démarre sans qu'on touche à rien
  const r = until(s, (t) => t.unlocks.includes("hotte") && t.research !== null, 100);
  assertEquals(r.s.research?.unlock, "grenier");
  assertEquals(r.s.studies, ["pont", "x1", "x2", "x3"]);
  // arrêter la recherche en cours garde ses fioles avec elle : la reprendre repart de là
  let g = give(newGame(R, { seed: 1 }), { tablet: 5 });
  g = sim(g, { type: "research", unlock: "gros" }).state;
  g = pass(g, 13);
  const fed = { ...g.research!.fed };
  assertEquals(fed, { tablet: 2 });
  const back = sim(g, { type: "stopResearch" }).state;
  assertEquals(back.research, null);
  assertEquals(back.kept, { gros: fed });
  assertEquals(count(back.inventory, "tablet"), 3); // rien n'est rendu au sac
  const again = sim(back, { type: "research", unlock: "gros" }).state;
  assertEquals(again.research!.fed, fed);
  assertEquals(again.kept, {});
});

Deno.test("porteurs : les fioles d'une réserve arrivent à l'école sans le joueur", () => {
  const h = schools(1, [["pile", "woodpile", 14], ["relais", "relay", 10]], { tablet: 5 });
  let s = sim(h.s, { type: "research", unlock: "hotte" }).state;
  assertEquals(count(s.inventory, "tablet"), 0); // le sac est vide
  const r = until(s, done("hotte"), 400);
  console.log(`réserve -> école par les porteurs : recherche finie en ${r.t} s`);
  assert(r.t < 400, "la recherche finit toute seule");
  assert((r.s.stats.consumed.tablet ?? 0) >= 5);
});

Deno.test("porteurs : une école bien fournie nourrit sa voisine, comme les bras entre deux laboratoires", () => {
  const h = schools(2, [["relais", "relay", 14]]);
  let s = stockSchool(h.s, h.ids[0], "tablet", 10); // l'école 1 est pleine, la 2 est vide
  s = sim(s, { type: "research", unlock: "gros" }).state;
  const b = (t: typeof s) => t.placed.find((p) => p.id === h.ids[1])!.input.find((x) => x.id === "tablet")?.n ?? 0;
  const r = until(s, (t) => b(t) >= 2, 200);
  console.log(`l'école voisine a reçu 2 fioles après ${r.t} s`);
  assert(r.t < 200, "l'école 2 reçoit des fioles de l'école 1");
  // et elle enseigne avec : la recherche avance plus vite que l'école 1 seule
  const fedBefore = r.s.research!.fed.tablet ?? 0;
  const later = pass(r.s, 6);
  assert((later.research!.fed.tablet ?? 0) - fedBefore >= 2, "deux écoles enseignent");
});

Deno.test("minerai : tant que la découverte manque, la récolte à la main est refusée, le minerai est vu, la mine est refusée", () => {
  let s = newGame(R, { seed: 1, start: { x: 0, y: 0 } });
  s = sim(s, { type: "move", x: 1, y: 1 }).state;
  const iron = { type: "harvest" as const, x: 2, y: 1, sheet: "VoxRock", label: "vox_ore_iron" };
  assertEquals(holds({ type: "seen", item: "iron_ore" }, s, R), false);
  const no = sim(s, iron);
  assertEquals((no.events[0] as { reason: string }).reason, "ore_unknown");
  assertEquals((no.events[0] as { text: string }).text, "Tu ne sais pas travailler ça. Pas encore.");
  assertEquals(no.state.seen, ["iron_ore"]); // le refus a appris quelque chose
  assertEquals(holds({ type: "seen", item: "iron_ore" }, no.state, R), true);
  assertEquals(count(no.state.inventory, "iron_ore"), 0);
  // une seule fois dans la liste
  assertEquals(sim(no.state, iron).state.seen, ["iron_ore"]);
  // la pierre reste libre
  const stone = sim(s, { type: "harvest", x: 2, y: 1, sheet: "VoxRock", label: "vox_ore_stone" });
  assertEquals(stone.events.some((e) => e.type === "gesture"), true);
  // la mine de fer est refusée avant la découverte
  const mine = give(no.state, { plank: 50, cutstone: 50, rope: 10 });
  const placed = sim(mine, { type: "place", build: "ironmine", x: 4, y: 4, r: 0, cells: [{ x: 4, y: 4 }] });
  assertEquals(placed.events[0].type, "refused");
  // après la découverte : récolte et mine acceptées
  const known = { ...mine, unlocks: ["grenier", "mines"] };
  const yes = sim(known, { ...iron, x: 3 });
  assertEquals(yes.events.some((e) => e.type === "gesture"), true);
  assertEquals(count(yes.state.inventory, "iron_ore"), 1);
  const ok = sim(known, { type: "place", build: "ironmine", x: 4, y: 4, r: 0, cells: [{ x: 4, y: 4 }] });
  assertEquals(ok.events.some((e) => e.type === "placed"), true);
});

Deno.test("règles : un minerai dans deux découvertes, un texte oublié, un savoir qui tourne en rond : chacun est listé", () => {
  const twice = checkRules(arbreRaw((raw) => {
    raw.unlocks.find((u: { id: string }) => u.id === "mines").effects = { ores: ["iron_ore"] };
    raw.unlocks.push({ id: "bis", name: "Bis", text: "", cost: [{ id: "tablet", n: 1 }], seconds: 3, effects: { ores: ["iron_ore"] } });
  }));
  assert(twice.problems.some((p) => p.includes("already opened")), JSON.stringify(twice.problems));
  const noText = checkRules(arbreRaw((raw) => {
    raw.unlocks.find((u: { id: string }) => u.id === "mines").effects = { ores: ["iron_ore"] };
    delete raw.texts.ore_unknown;
  }));
  assert(noText.problems.some((p) => p.includes("ore_unknown")), JSON.stringify(noText.problems));
  // la suie vient du charbon, que "charbon" ouvre : mettre de la suie dans son coût est un cercle
  const circle = (cost: { id: string; n: number }[]) => checkRules(arbreRaw((raw) => {
    raw.builds.push({ id: "grinder", name: "Mortier", building: "mortier", look: "mortier", role: "workshop", age: 1, seconds: 1, cost: [],
      workshop: { in: [{ id: "coal", n: 1 }], out: [{ id: "soot", n: 1 }], seconds: 10, inCap: 12, outCap: 8 } });
    raw.unlocks.push({ id: "charbon", name: "Le charbon", text: "", cost, seconds: 3, effects: { ores: ["coal"] } });
  }));
  assert(circle([{ id: "soot", n: 5 }]).problems.some((p) => p.includes("circle")), JSON.stringify(circle([{ id: "soot", n: 5 }]).problems));
  assertEquals(circle([{ id: "tablet", n: 5 }]).problems, []);
});

Deno.test("équilibre : un coût de bâtiment plus grand que le plus grand sac est signalé", () => {
  const big = arbreRules((raw) => {
    raw.builds.find((b: { id: string }) => b.id === "hut").cost = [{ id: "wood", n: 20 * 30 }];
  });
  assert(balanceIssues(big).some((i) => i.code === "cout_impossible" && i.id === "hut"));
  assertNotEquals(balanceIssues(R).some((i) => i.code === "cout_impossible"), true);
});
