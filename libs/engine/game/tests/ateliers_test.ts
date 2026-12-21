/**
 * The workshops and the relay: a workshop that works, carriers that bring the inputs and take the
 * outputs, the causes of a stop, and a save of the first age that still opens.
 */
import { assert, assertEquals } from "@std/assert";
import { parse, serialize } from "../save.ts";
import { flowOf, give, hamlet, FIBRE, pass, perMin, put, R, sim, TREES, why } from "./hameau.ts";
import { flows } from "../flows.ts";
import { fullByProduct, outputRoom, workshopWhy } from "../workshops.ts";

// ---------- tests ----------

Deno.test("atelier : sans porteur, le cordier fait 0 corde par minute, et dit pourquoi ; avec le relais, environ 10", () => {
  const parts: Parameters<typeof hamlet>[0] = [["pile", "woodpile", 14], ["cordier", "ropewalk", 6]];
  // la réserve est pleine de fibres, le cordier a son habitant, mais personne ne porte
  let h = hamlet(parts, { fiber: 60 });
  let s = pass(h.s, 130);
  assertEquals(flowOf(s, h.id.cordier).producedPerMin, 0);
  assertEquals(perMin(s, "rope"), 0);
  assertEquals(why(s, h.id.cordier), "no_relay");
  assertEquals(flowOf(s, h.id.cordier).status, "blocked");

  // le relais est bâti : deux porteurs arrivent, la corde sort sans qu'on touche à rien
  h = hamlet([...parts, ["relais", "relay", 10]], { fiber: 60 });
  s = pass(h.s, 40); // le temps que chacun s'installe
  s = give(s, {}); // (rien : on ne triche pas)
  s = pass(s, 90);
  const f = flowOf(s, h.id.cordier);
  console.log(`cordier avec relais : ${f.producedPerMin} cordes/min, mange ${f.consumedPerMin} fibres/min`);
  assert(f.producedPerMin >= 8 && f.producedPerMin <= 11, `cordes/min : ${f.producedPerMin}`);
  assertEquals(f.status, "ok");
  // et la corde finit dans la réserve, portée par les habitants
  const pile = s.placed.find((p) => p.id === h.id.pile)!;
  assert((pile.store.find((x) => x.id === "rope")?.n ?? 0) > 5, JSON.stringify(pile.store));
});

Deno.test("atelier : un cordier, le relais et 3 postes de fibres tournent seuls, environ 10 cordes par minute", () => {
  const h = hamlet([
    ["pile", "woodpile", 12],
    ["p1", "fibrepicker", 14, FIBRE],
    ["p2", "fibrepicker", 15, FIBRE],
    ["p3", "fibrepicker", 16, FIBRE],
    ["cordier", "ropewalk", 8],
    ["relais", "relay", 10],
  ]);
  let s = give(h.s, {});
  s = { ...s, unlocks: ["hotte"] }; // la hotte : charge de 8 (essai : état modifié à la main)
  s = pass(s, 240);
  s = pass(s, 60);
  const f = flowOf(s, h.id.cordier);
  const fibres = flows(s, R).items.find((i) => i.item === "fiber")!;
  console.log(`3 postes : fibres ${fibres.producedPerMin}/min, corde ${f.producedPerMin}/min, cause : ${f.why?.code ?? "aucune"}`);
  assert(s.citizens.length >= 6, `habitants : ${s.citizens.length}`);
  assert(f.producedPerMin >= 7.5 && f.producedPerMin <= 11, `cordes/min : ${f.producedPerMin}`);
});

Deno.test("atelier : deux postes de bois nourrissent un charpentier", () => {
  const h = hamlet([
    ["pile", "woodpile", 12],
    ["p1", "gatherer", 14, TREES],
    ["p2", "gatherer", 15, TREES],
    ["charpentier", "carpenter", 8],
    ["relais", "relay", 10],
  ]);
  let s = { ...h.s, unlocks: ["hotte"] };
  s = pass(s, 240);
  s = pass(s, 60);
  const f = flowOf(s, h.id.charpentier);
  console.log(`2 postes de bois : charpentier ${f.producedPerMin} planches/min, bois ${perMin(s, "wood")}/min`);
  assert(f.producedPerMin >= 8, `planches/min : ${f.producedPerMin}`); // au plus 12 : 24 bois par minute
  assert(f.producedPerMin <= 12.1);
  assertEquals(f.status, "ok");
});

Deno.test("atelier : chaque arrêt donne sa cause écrite", () => {
  const parts = (extra: Parameters<typeof hamlet>[0] = []): Parameters<typeof hamlet>[0] => [["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ...extra];
  // pas fini d'être bâti
  let h = hamlet(parts());
  let s = sim(sim(h.s, { type: "move", x: 30, y: 2 }).state, { type: "place", build: "ropewalk", x: 30, y: 1, r: 0, cells: [{ x: 30, y: 1 }] }).state;
  assertEquals(why(s, s.placed.at(-1)!.id), "under_construction");

  // personne : pas encore d'habitant
  assertEquals(why(h.s, h.id.cordier), "no_citizen");

  // pas de sentier : le cordier est loin de tout, sans sentier jusqu'à la hutte
  h = hamlet(parts());
  s = put(h.s, "ropewalk", 60, 8).s;
  const lone = s.placed.at(-1)!.id;
  s = pass(s, 30);
  assertEquals(why(s, lone), "no_path_home");

  // manque d'entrée : le relais est là, les porteurs aussi, la réserve est vide
  h = hamlet([...parts(), ["relais", "relay", 10]]);
  s = pass(h.s, 60);
  assertEquals(why(s, h.id.cordier), "input_empty");
  assertEquals(flowOf(s, h.id.cordier).producedPerMin, 0);

  // pas de relais, pas de porteur
  h = hamlet(parts(), { fiber: 20 });
  s = pass(h.s, 40);
  assertEquals(why(s, h.id.cordier), "no_relay");

  // pas de sentier jusqu'à une réserve
  h = hamlet([["cordier", "ropewalk", 6], ["pile", "woodpile", 50]]);
  s = pass(h.s, 40);
  assertEquals(why(s, h.id.cordier), "no_path_reserve");

  // sortie pleine : sans porteur, le cordier nourri à la main s'arrête quand sa sortie est pleine
  h = hamlet(parts());
  s = sim(give(h.s, { fiber: 60 }), { type: "move", x: 7, y: 1 }).state;
  for (let i = 0; i < 4; i++) s = sim(s, { type: "deposit", id: h.id.cordier, item: "fiber", n: 12 }).state, s = pass(s, 40);
  s = pass(s, 200);
  assertEquals(why(s, h.id.cordier), "output_full");
  assertEquals(s.placed.find((p) => p.id === h.id.cordier)!.store[0].n, 8);
});

Deno.test("atelier : à la main, on nourrit l'atelier et on reprend ce qu'il a fait", () => {
  const h = hamlet([["pile", "woodpile", 14], ["charpentier", "carpenter", 6]]);
  let s = sim(give(h.s, { wood: 20, rope: 1 }), { type: "move", x: 6, y: 2 }).state;
  // un atelier refuse ce qu'il n'utilise pas
  const no = sim(s, { type: "deposit", id: h.id.charpentier, item: "rope", n: 1 });
  assertEquals(no.events[0].type, "refused");
  s = sim(s, { type: "deposit", id: h.id.charpentier, item: "wood", n: 12 }).state;
  s = pass(s, 70);
  const out = sim(s, { type: "take", id: h.id.charpentier, item: "plank", n: 10 });
  assert(out.events.some((e) => e.type === "taken"));
  assertEquals(out.state.inventory.slots.find((x) => x.id === "plank")?.n, 6); // 12 bois = 6 planches
});

Deno.test("relais : le plus en manque d'abord, charge de la règle carry, et le résultat revient à la réserve", () => {
  const h = hamlet([
    ["pile", "woodpile", 14],
    ["cordier", "ropewalk", 6],
    ["charpentier", "carpenter", 9],
    ["relais", "relay", 12],
  ], { fiber: 30, wood: 30 });
  let s = h.s;
  const fedOrder: number[] = [];
  for (let t = 0; t < 60; t += 0.25) {
    const r = sim(s, { type: "tick", dt: 0.25 });
    s = r.state;
    for (const e of r.events) if (e.type === "fed") fedOrder.push(e.workshop);
  }
  console.log("ordre des livraisons :", fedOrder.join(" "), "(cordier", h.id.cordier, ", charpentier", h.id.charpentier + ")");
  // les deux ateliers sont vides : les deux porteurs vont chacun vers un atelier vide (pas deux fois au même)
  assertEquals([...fedOrder.slice(0, 2)].sort(), [h.id.cordier, h.id.charpentier].sort());
  // un porteur ne prend jamais plus que la règle carry (4 au départ), et ce que les ateliers font revient à la réserve
  const stored = new Set<string>();
  for (let t = 0; t < 120; t += 0.25) {
    const r = sim(s, { type: "tick", dt: 0.25 });
    s = r.state;
    for (const e of r.events) if (e.type === "stored") stored.add(e.item);
    for (const z of s.citizens) assert((z.carry?.n ?? 0) <= 4, `charge ${z.carry?.n}`);
  }
  assert(stored.has("rope") && stored.has("plank"), `rapporté à la réserve : ${[...stored]}`);
});

Deno.test("relais : un même état et les mêmes actions donnent la même partie, par pas de 0,25 s ou de 1 s", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ["relais", "relay", 10]], { fiber: 40 });
  const a = pass(h.s, 100);
  let b = h.s;
  for (let i = 0; i < 100; i++) b = sim(b, { type: "tick", dt: 1 }).state;
  assertEquals(a.placed.map((p) => [p.id, p.input, p.store]), b.placed.map((p) => [p.id, p.input, p.store]));
  assertEquals(a.citizens.map((z) => [z.x, z.y, z.phase]), b.citizens.map((z) => [z.x, z.y, z.phase]));
});

Deno.test("grenier : seulement après la recherche, et il garde 200 pièces", () => {
  const h = hamlet([["pile", "woodpile", 14]]);
  const no = sim(h.s, { type: "place", build: "granary", x: 20, y: 1, r: 0, cells: [{ x: 20, y: 1 }] });
  assertEquals(no.events[0].type, "refused");
  let s = give(h.s, { bark: 1 });
  s = sim(s, { type: "research", unlock: "grenier" }).state;
  s = pass(s, 8);
  assert(s.unlocks.includes("grenier"));
  const r = put(s, "granary", 20, 1);
  assertEquals(R.builds.find((b) => b.id === "granary")!.capacity, 200);
  assert(r.s.placed.some((p) => p.build === "granary" && p.built));
});

Deno.test("sauvegarde : une partie de l'âge 1 (version 1) se rouvre et continue", () => {
  const text = Deno.readTextFileSync(new URL("./fixtures/save_v1.json", import.meta.url));
  assertEquals(JSON.parse(text).version, 1);
  const r = parse(text);
  assertEquals(r.problems, []);
  assert(r.state !== null);
  assertEquals(r.state!.version, 3);
  assert(r.state!.citizens.length > 0 && r.state!.placed.length > 0);
  // elle continue de tourner : le poste apporte du bois, et on peut la resauver et la relire
  const before = r.state!.stats.produced.wood ?? 0;
  const later = pass(r.state!, 60);
  assert((later.stats.produced.wood ?? 0) > before, "le poste de l'âge 1 travaille toujours");
  assertEquals(parse(serialize(later)).state, later);
});

Deno.test("relais : la mémoire des routes ne change aucun résultat", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ["relais", "relay", 10]], { fiber: 40 });
  const withMemory = pass(h.s, 80);
  let without = h.s;
  for (let t = 0; t < 80; t += 0.25) without = structuredClone(sim(structuredClone(without), { type: "tick", dt: 0.25 }).state); // chaque copie perd la mémoire
  assertEquals(withMemory, without);
});

Deno.test("relais : une réserve pleine qui prend l'objet le dit (reserve_full), ce n'est pas un défaut de sentier", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6], ["relais", "relay", 10]], { fiber: 30 });
  let s = pass(h.s, 60); // the carriers are at work
  const porter = s.citizens.find((z) => z.job === h.id.relais)!;
  assert(porter, "un porteur est au relais");
  // it holds a rope, and the only reserve (which takes rope) fills up with stones
  porter.carry = { id: "rope", n: 4 };
  porter.phase = "wait";
  porter.timer = 10;
  s.placed.find((p) => p.id === h.id.pile)!.store = [{ id: "stone", n: 60 }];
  s = pass(s, 5);
  assertEquals(s.citizens.find((z) => z.id === porter.id)!.why?.code, "reserve_full");
});

// ---------- by-products (sawdust, ash): their own heap, and the workshop stops when it is full ----------

const byRules = (() => {
  const rules = structuredClone(R);
  rules.items.push({ ...rules.items.find((i) => i.id === "rope")!, id: "sawdust", name: "Sciure" });
  const w = rules.builds.find((b) => b.id === "ropewalk")!.workshop!;
  w.out = [{ id: "rope", n: 1 }, { id: "sawdust", n: 1 }];
  w.byCap = 3;
  return rules;
})();

Deno.test("sous-produit : son tas plein arrête l'atelier, avec sa raison ; vidé, il repart", () => {
  const w = byRules.builds.find((b) => b.id === "ropewalk")!.workshop!;
  const at = (store: { id: string; n: number }[]) => ({ store }) as Parameters<typeof outputRoom>[0];
  // the by-product does not take the place of the product: 8 ropes are the limit, sawdust apart
  assert(outputRoom(at([{ id: "rope", n: 7 }, { id: "sawdust", n: 2 }]), w));
  assert(!outputRoom(at([{ id: "rope", n: 8 }]), w));
  assert(!outputRoom(at([{ id: "sawdust", n: 3 }]), w));
  assertEquals(fullByProduct(at([{ id: "sawdust", n: 3 }]), w), "sawdust");

  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6]], { fiber: 30 });
  const s = pass(h.s, 60);
  const shop = s.placed.find((p) => p.id === h.id.cordier)!;
  shop.input = [{ id: "fiber", n: 12 }];
  shop.store = [{ id: "sawdust", n: 3 }];
  const stopped = workshopWhy(s, byRules, shop);
  assertEquals(stopped?.code, "byproduct_full");
  assertEquals(stopped?.vars, { item: "Sciure" });
  shop.store = [{ id: "sawdust", n: 2 }];
  assertEquals(workshopWhy(s, byRules, shop), null);
});

Deno.test("sous-produit : sans byCap, deux sorties partagent le tas comme avant", () => {
  const w = { ...byRules.builds.find((b) => b.id === "ropewalk")!.workshop!, byCap: undefined };
  const p = { store: [{ id: "sawdust", n: 6 }] } as Parameters<typeof outputRoom>[0];
  assert(outputRoom(p, w));
  p.store = [{ id: "sawdust", n: 7 }];
  assert(!outputRoom(p, w));
});
