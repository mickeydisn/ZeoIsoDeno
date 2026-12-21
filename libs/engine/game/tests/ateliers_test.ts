/**
 * The workshops and the relay: a workshop that works, carriers that bring the inputs and take the
 * outputs, the causes of a stop, and a save of the first age that still opens.
 * The rules are the fixture rules plus the age-2 builds written here (same numbers as the real file).
 */
import { assert, assertEquals } from "@std/assert";
import { add } from "../inventory.ts";
import { flows } from "../flows.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Point, Rules, WorldView } from "../types.ts";

// ---------- the rules of these tests ----------

const raw = JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)));
raw.settings.arrivalEvery = 2; // citizens come quickly: the tests are about the workshops
raw.settings.arrivalFirst = 2;
// the real numbers of the posts (the fixture has slower ones)
raw.builds.find((b: { id: string }) => b.id === "gatherer").extractor.perMin = 12;
raw.items.push(
  { id: "plank", name: "Planche", stack: 20 },
  { id: "bark", name: "Écorce peinte", stack: 20 },
);
const st = (id: string, n: number) => ({ id, n });
const ws = (i: unknown[], o: unknown[], seconds: number, inCap: number, outCap: number) => ({ in: i, out: o, seconds, inCap, outCap });
raw.builds.push(
  { id: "ropewalk", name: "Cordier", building: "cordier", look: "cordier", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("fiber", 3)], [st("rope", 1)], 6, 12, 8) },
  { id: "carpenter", name: "Charpentier", building: "charpentier", look: "charpentier", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("wood", 2)], [st("plank", 1)], 5, 12, 8) },
  { id: "engraver", name: "Graveur", building: "graveur", look: "graveur", role: "workshop", age: 1, seconds: 1, cost: [],
    workshop: ws([st("plank", 1), st("rope", 1)], [st("bark", 1)], 10, 6, 8) },
  { id: "relay", name: "Relais de porteurs", building: "relais", look: "relais", role: "relay", age: 1, seconds: 1, cost: [], porters: 2 },
  { id: "granary", name: "Grenier", building: "grenier", look: "grenier", role: "depot", age: 1, seconds: 1, cost: [], capacity: 200 },
);
raw.unlocks.push({ id: "grenier", name: "Le grenier", text: "", cost: [st("bark", 1)], seconds: 1, effects: { builds: ["granary"] } });
const checked = checkRules(raw);
assertEquals(checked.problems, []);
export const R: Rules = checked.rules;

// ---------- a small hamlet along one street ----------

/** A world with `n` plants of one kind near any point (for the posts). */
const plants = (sheet: string, label: string, n: number): WorldView => ({
  near: (x, y) => Array.from({ length: n }, (_, i) => ({ x: x + 1 + (i % 3), y: y + 1 + Math.floor(i / 3), sheet, label })),
});
const FIBRE = plants("VoxFlower", "vox_plant_bush", 8);
const TREES = plants("VoxTree", "vox_tree_oak", 8);

let sim = (s: GameState, a: Action, v?: WorldView) => reduce(s, a, R, v);

function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  out.inventory.size = 40;
  for (const [id, n] of Object.entries(items)) out.inventory = add(out.inventory, R.items, id, n).inv;
  return out;
}

export function pass(s: GameState, seconds: number): GameState {
  for (let t = 0; t < seconds - 1e-9; t += 0.25) s = sim(s, { type: "tick", dt: Math.min(0.25, seconds - t) }).state;
  return s;
}

/** Places and builds at once (the player stands next to it). Returns the new state and the id. */
function put(s: GameState, build: string, x: number, y: number, view?: WorldView): { s: GameState; id: number } {
  s = sim(s, { type: "move", x: x + 1, y }).state;
  const p = sim(s, { type: "place", build, x, y, r: 0, cells: [{ x, y }] }, view);
  const placed = p.events.find((e) => e.type === "placed");
  if (!placed || placed.type !== "placed") throw new Error(`place ${build}: ${JSON.stringify(p.events)}`);
  const w = sim(p.state, { type: "work", id: placed.id, dt: 100 });
  return { s: w.state, id: placed.id };
}

const street = (from: number, to: number): Point[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: 0 }));

interface Hamlet {
  s: GameState;
  /** ids by name */
  id: Record<string, number>;
}

/**
 * Along the street y = 0 (path tiles from x = 1): a hut at the west end, the buildings one tile
 * under the street. `parts` lists what to build, in this order, with its x position.
 */
export function hamlet(parts: [name: string, build: string, x: number, view?: WorldView][], stock: Record<string, number> = {}): Hamlet {
  let s = give(newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), { wood: 200, stone: 100, fiber: 100, rope: 20 });
  const id: Record<string, number> = {};
  for (const [name, build, x, view] of [["hut1", "hut", 0], ["hut2", "hut", -2], ["hut3", "hut", -4], ["fire", "campfire", -6], ...parts] as [string, string, number, WorldView?][]) {
    const y = name.startsWith("hut") || name === "fire" ? -1 : 1; // the huts above the street, the rest under it
    const r = put(s, build, x, y, view);
    s = r.s;
    id[name] = r.id;
  }
  s = sim(s, { type: "path", tiles: street(-5, 40), on: true }).state;
  // stock in the reserve, by hand
  const pileX = (parts.find((p) => p[0] === "pile") ?? ["", "", 0])[2];
  for (const [item, n] of Object.entries(stock)) {
    s = give(s, { [item]: n });
    s = sim(s, { type: "move", x: pileX, y: 2 }).state;
    s = sim(s, { type: "deposit", id: id.pile, item, n }).state;
  }
  return { s: sim(s, { type: "move", x: 0, y: 3 }).state, id };
}

export const flowOf = (s: GameState, id: number) => flows(s, R).buildings.find((b) => b.id === id)!;
const perMin = (s: GameState, item: string) => flows(s, R).items.find((i) => i.item === item)!.producedPerMin;
const why = (s: GameState, id: number) => flowOf(s, id).why?.code;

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
  s = pass(s, 5);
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
  assertEquals(r.state!.version, 2);
  assert(r.state!.citizens.length > 0 && r.state!.placed.length > 0);
  // elle continue de tourner : le poste apporte du bois, et on peut la resauver et la relire
  const before = r.state!.stats.produced.wood ?? 0;
  const later = pass(r.state!, 60);
  assert((later.stats.produced.wood ?? 0) > before, "le poste de l'âge 1 travaille toujours");
  assertEquals(parse(serialize(later)).state, later);
});
