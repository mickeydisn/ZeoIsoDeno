/**
 * La chaîne de production : débits, rapports, porteur, coût brut, avertissements.
 *   deno test -A libs/engine/game/tests/chain_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { balanceIssues, carrierRate, chain, handRate, rawCost } from "../work/chain.ts";
import { checkRules } from "../rules.ts";
import type { Rules } from "../types.ts";
import { rules as base } from "./helpers.ts";

/** Les règles d'essai, avec un cordier : 30 fibres par minute pour 10 cordes (2 fibres -> 1 corde en 4 s... ). */
function withRopeMaker(): Rules {
  const r = structuredClone(base) as Rules;
  r.builds.push({
    id: "cordier", name: "Cordier", building: "x", look: "x", cost: [{ id: "wood", n: 5 }], role: "other", age: 1, seconds: 4,
    workshop: { in: [{ id: "fiber", n: 6 }], out: [{ id: "rope", n: 1 }], seconds: 12, inCap: 12, outCap: 12 },
  });
  return r;
}

Deno.test("chain : le porteur donne 27, 14 et 9 pièces par minute (charge 8, vitesse 1,2)", () => {
  assertEquals([10, 20, 30].map((d) => Math.round(carrierRate(8, 1.2, 1, d))), [27, 14, 9]);
});

Deno.test("chain : la main donne gives.n × 60 / (coups × secondes)", () => {
  // 3 bois, 3 coups, 0,8 s : 75 par minute ; avec la hache (x2) : 150
  assertEquals(handRate({ id: "wood", n: 3 }, 3, 0.8), 75);
  assertEquals(handRate({ id: "wood", n: 3 }, 3, 0.8, 2), 150);
  const wood = chain(base).items.find((i) => i.id === "wood")!;
  assert(wood.sources.some((s) => s.kind === "hand" && s.perMin === 75));
  assert(wood.sources.some((s) => s.kind === "post" && s.perMin === 7));
});

Deno.test("chain : un cordier à 30 fibres par minute = 3 cueilleurs de fibres (10 par minute)", () => {
  const r = withRopeMaker();
  const c = chain(r);
  const ratio = c.ratios.find((x) => x.workshop === "cordier")!;
  assertEquals(ratio.needPerMin, 30);
  assertEquals(ratio.supplierPerMin, 10);
  assertEquals(ratio.exact, 3);
  assertEquals(ratio.count, 3);
  assert(ratio.fromPost);
  assertEquals(c.items.find((i) => i.id === "rope")!.sources.some((s) => s.kind === "workshop" && s.perMin === 5), true);
});

Deno.test("chain : le coût brut déplie les recettes (3 fibres = 1 corde)", () => {
  assertEquals(rawCost(base, [{ id: "rope", n: 2 }, { id: "wood", n: 1 }]), [{ id: "fiber", n: 6 }, { id: "wood", n: 1 }]);
  const totem = chain(base).builds.find((b) => b.id === "totem")!;
  assert(totem.raw.every((s) => !["rope", "tablet"].includes(s.id)), "pas de corde ni de tablette dans le brut");
});

Deno.test("chain : avertissements — poste faible, objet inutile, âge jamais donné, réserve petite", () => {
  const r = structuredClone(base) as Rules;
  r.builds.find((b) => b.id === "gatherer")!.extractor!.perMin = 3; // < 30 % de 75
  r.builds.find((b) => b.id === "cabane_a")!.age = 5; // aucun ageUp ne donne l'âge 5
  r.builds.find((b) => b.id === "woodpile")!.capacity = 2; // < carry
  r.items.push({ id: "caillou", name: "Caillou", stack: 5 });
  const codes = balanceIssues(r).map((i) => `${i.code}:${i.id}`);
  for (const want of ["post_faible:gatherer", "age_jamais:cabane_a", "reserve_petite:woodpile", "jamais_produit:caillou"]) {
    assert(codes.includes(want), `${want} manque dans ${codes.join(", ")}`);
  }
});

Deno.test("chain : atelier dont l'entrée ne vient que de la main, et 5 postes demandés", () => {
  const r = withRopeMaker();
  r.builds.find((b) => b.id === "cordier")!.workshop!.in = [{ id: "fiber", n: 60 }]; // 300/min : 30 postes
  r.builds.find((b) => b.id === "fibrepicker")!.extractor!.perMin = 60; // on ne garde que 5 postes
  const codes = balanceIssues(r).map((i) => i.code);
  assert(codes.includes("trop_de_postes"), codes.join(","));
  // la corde ne se fait qu à la main : un atelier qui en veut est signalé
  const r2 = withRopeMaker();
  const w2 = r2.builds.find((b) => b.id === "cordier")!.workshop!;
  w2.in = [{ id: "rope", n: 1 }];
  w2.out = [{ id: "tablet", n: 1 }];
  assert(balanceIssues(r2).some((i) => i.code === "entree_main"));
});

Deno.test("chain : ne casse pas sur des règles avec problèmes", () => {
  const { rules } = checkRules({ items: [{ id: "a", name: "A", stack: 1 }], recipes: [{ id: "x", name: "X", at: "nowhere", in: [], out: { id: "ghost", n: 1 }, seconds: 1 }] });
  chain(rules);
  balanceIssues(rules);
});
