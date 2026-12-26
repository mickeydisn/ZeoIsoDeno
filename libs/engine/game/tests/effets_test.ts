/**
 * Les effets de l'âge 3 que le moteur ne savait pas faire : un test par effet.
 *   houses (toits goudronnés), fed (le pain), la roue à eau (boost + au bord de l'eau), bridgeMax,
 *   builders (les bâtisseurs), stamp (le plan de quartier).
 */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { count } from "../inventory.ts";
import type { GameState } from "../types.ts";
import { arbreRules, harness, waterAt } from "./arbre.ts";

const R = arbreRules((raw) => {
  const u = (id: string, effects: Record<string, unknown>, needs?: string[]) =>
    raw.unlocks.push({ id, name: id, text: "", cost: [{ id: "tablet", n: 1 }], ...(needs ? { needs } : {}), seconds: 3, effects });
  u("toits", { houses: 1 });
  u("pain", { fed: { item: "bread", bonus: 0.25 } });
  u("pont_pierre", { bridgeMax: 40 });
  u("plan", { stamp: true });
  u("batisseurs", { builders: 2 });
  // a very long building site (200 s of a pair of hands): to measure how fast the citizens build
  raw.builds.push({ id: "long", name: "Long", building: "long", look: "long", role: "other", age: 1, seconds: 200, cost: [] });
});
const { sim, give, pass, put, hamlet } = harness(R);
const with_ = (s: GameState, ...ids: string[]): GameState => ({ ...s, unlocks: [...s.unlocks, ...ids] }); // état modifié à la main : la recherche est faite

Deno.test("houses : après les toits goudronnés, chaque logis loge 1 de plus", () => {
  const base = () => {
    let s = give(hamlet([]).s, {});
    return s;
  };
  // 3 huttes de 2 : 6 lits ; avec les toits : 9
  const without = pass(base(), 120);
  assertEquals(without.citizens.length, 6);
  const withRoofs = pass(with_(base(), "toits"), 120);
  assertEquals(withRoofs.citizens.length, 9);
  // les habitants de plus se logent dans les mêmes huttes
  const perHome = new Map<number, number>();
  for (const z of withRoofs.citizens) perHome.set(z.home, (perHome.get(z.home) ?? 0) + 1);
  assertEquals([...perHome.values()].sort(), [3, 3, 3]);
});

/**
 * Planks made by a carpenter in 100 s when it never lacks wood (its input is refilled every second:
 * the carriers are not what we measure), the reserve holding 60 bread.
 */
function planks(build: (s: GameState, id: Record<string, number>) => GameState, ...done: string[]): number {
  const h = hamlet([["pile", "woodpile", 14], ["charpentier", "carpenter", 6]]);
  let s = with_(h.s, ...done);
  s = build(s, h.id);
  s.placed.find((p) => p.id === h.id.pile)!.store = [{ id: "bread", n: 60 }];
  const refill = (t: GameState) => {
    const c = t.placed.find((p) => p.id === h.id.charpentier)!;
    c.input = [{ id: "wood", n: 12 }];
    c.store = []; // nobody carries the planks away: empty the output by hand
    return t;
  };
  for (let t = 0; t < 60; t++) s = refill(pass(s, 1)); // the master arrives, the first meal is eaten
  const before = s.stats.produced.plank ?? 0;
  for (let t = 0; t < 100; t++) s = refill(pass(s, 1));
  return (s.stats.produced.plank ?? 0) - before;
}

Deno.test("fed : un village qui mange son pain travaille 25 % plus vite, et le pain est mangé", () => {
  const plain = planks((s) => s);
  const fed = planks((s) => s, "pain");
  console.log(`planches en 100 s : ${plain} sans pain, ${fed} avec`);
  assert(plain >= 20, `${plain}`); // 100 s à 5 s la planche, un peu plus avec le métier
  assertAlmostEquals(fed / plain, 1.25, 0.05); // +25 %
  // le pain a été mangé : un par habitant à chaque repas
  const h = hamlet([["pile", "woodpile", 14]]);
  let s = with_(h.s, "pain");
  s.placed.find((p) => p.id === h.id.pile)!.store = [{ id: "bread", n: 60 }];
  s = pass(s, 130);
  const eaten = s.stats.consumed.bread ?? 0;
  assert(eaten >= s.citizens.length * 2, `pain mangé : ${eaten} pour ${s.citizens.length} habitants`);
  assertEquals(60 - eaten, s.placed.find((p) => p.id === h.id.pile)!.store.find((x) => x.id === "bread")?.n);
  // sans pain en réserve : rien n'est mangé, pas de bonus, et rien ne casse
  const hungry = pass(with_(hamlet([["pile", "woodpile", 14]]).s, "pain"), 130);
  assertEquals(hungry.stats.consumed.bread ?? 0, 0);
  assertEquals(hungry.fedUntil, undefined);
});

Deno.test("roue à eau : elle accélère les ateliers à 5 cases (+50 %), seulement au bord de l'eau", () => {
  const water = waterAt((x, y) => y >= 5 && y <= 8); // une rivière sous le hameau
  const plain = planks((s) => s);
  const wheel = planks((s) => put(s, "wheel", 8, 4, water).s);
  console.log(`planches en 100 s : ${plain} sans roue, ${wheel} avec`);
  assertAlmostEquals(wheel / plain, 1.5, 0.05); // +50 %
  // trop loin du charpentier (x = 6) : pas de bonus
  const far = planks((s) => put(s, "wheel", 24, 4, water).s);
  assertEquals(far, plain);
  // pas d'eau à côté : refusé
  const s = sim(give(hamlet([]).s, {}), { type: "move", x: 8, y: 3 }).state;
  const dry = sim(s, { type: "place", build: "wheel", x: 8, y: 2, r: 0, cells: [{ x: 8, y: 2 }] }, water);
  assertEquals((dry.events[0] as { reason: string }).reason, "need_water");
  const wet = sim(s, { type: "place", build: "wheel", x: 8, y: 4, r: 0, cells: [{ x: 8, y: 4 }] }, water);
  assert(wet.events.some((e) => e.type === "placed"));
});

Deno.test("bridgeMax : le pont de pierre allonge de 16 à 40 cases d'eau", () => {
  const sea = waterAt((_x, y) => y >= 10 && y < 70);
  const far = Array.from({ length: 30 }, (_, i) => ({ x: i, y: 12 }));
  const ready = give(with_(hamlet([]).s, "hotte", "pont"), { wood: 200 });
  const short = sim(ready, { type: "path", tiles: far, on: true }, sea);
  assertEquals((short.events[0] as { reason: string }).reason, "too_much_water");
  assertEquals((short.events[0] as { text: string }).text.includes("16"), true);
  const long = sim(with_(ready, "pont_pierre"), { type: "path", tiles: far, on: true }, sea);
  assertEquals(long.events[0].type, "pathChanged");
  assertEquals(count(long.state.inventory, "wood"), count(ready.inventory, "wood") - 30 * 2);
  // 41 cases d'eau : encore trop, même avec le pont de pierre
  const tooFar = Array.from({ length: 41 }, (_, i) => ({ x: i, y: 12 }));
  const no = sim(with_(ready, "pont_pierre"), { type: "path", tiles: tooFar, on: true }, sea);
  assertEquals((no.events[0] as { reason: string }).reason, "too_much_water");
});

Deno.test("builders : les bâtisseurs construisent deux fois plus vite et viennent de plus loin (14 cases, puis 40)", () => {
  const prep = (done: string[], x: number, y: number) => {
    const h = hamlet([]);
    let s = with_(h.s, ...done);
    s = pass(s, 30); // les habitants sont là, sans travail
    s = sim(s, { type: "move", x: x + 1, y }).state;
    s = sim(s, { type: "place", build: "long", x, y, r: 0, cells: [{ x, y }] }).state;
    return s;
  };
  const progress = (st: GameState) => st.placed.at(-1)!.progress;
  // un habitant sans travail aide dès le début (au rythme de 0,5), la recherche double le rythme
  const a = pass(prep([], 2, 1), 60), b = pass(prep(["batisseurs"], 2, 1), 60);
  assert(progress(a) > 0.05, `sans la recherche : ${progress(a)}`);
  assert(progress(b) >= 1.9 * progress(a) && progress(b) <= 2.1 * progress(a), `avec la recherche : ${progress(b)} contre ${progress(a)}`);
  // un chantier loin du chemin (36 cases de la hutte) : personne sans la recherche, quelqu'un avec
  const far0 = pass(prep([], 30, 20), 150), far1 = pass(prep(["batisseurs"], 30, 20), 150);
  assertEquals(progress(far0), 0);
  assert(progress(far1) > 0, "avec la recherche, ils viennent de loin");
});

Deno.test("stamp : le plan de quartier copie bâtiments et chemins ailleurs, en chantiers payés, tout ou rien", () => {
  const h = hamlet([["pile", "woodpile", 14], ["cordier", "ropewalk", 6]]);
  const base = give(h.s, { wood: 60, stone: 30, fiber: 40, rope: 10 });
  const ids = [h.id.pile, h.id.cordier];
  const move = (s: GameState) => sim(s, { type: "move", x: 10, y: 12 }).state;
  // pas de recherche : refusé
  const no = sim(move(base), { type: "stamp", ids, dx: 0, dy: 10 });
  assertEquals((no.events[0] as { reason: string }).reason, "need_plan");
  // avec le plan
  const s = move(with_(base, "plan"));
  const r = sim(s, { type: "stamp", ids, dx: 0, dy: 10 });
  assert(r.events.some((e) => e.type === "stamped"), JSON.stringify(r.events));
  assertEquals(r.state.placed.length, s.placed.length + 2);
  const copies = r.state.placed.slice(-2);
  assertEquals(copies.map((p) => p.build), ["woodpile", "ropewalk"]);
  assertEquals(copies.map((p) => [p.x, p.y]), ids.map((id) => [s.placed.find((p) => p.id === id)!.x, s.placed.find((p) => p.id === id)!.y + 10]));
  assertEquals(copies.every((p) => !p.built), true);
  // les chemins du quartier sont copiés : la rue y = 0 devient la rue y = 10 (autour des bâtiments)
  assert(Object.keys(r.state.paths).length > Object.keys(s.paths).length);
  assert(r.state.paths["8,10"] === "earth" && r.state.paths["8,0"] === "earth"); // copied as the same kind
  // le coût est payé (réserve : 4 bois)
  assertEquals(count(r.state.inventory, "wood"), count(s.inventory, "wood") - 4);
  // pas assez de bois : les copies attendent ce qui manque, que les villageois apportent
  const poor = { ...s, inventory: { ...s.inventory, slots: s.inventory.slots.filter((x) => x.id !== "wood") } };
  const owed = sim(poor, { type: "stamp", ids, dx: 0, dy: 10 });
  assert(owed.state.placed.slice(-2).some((p) => p.due?.some((d) => d.id === "wood")));
  // sur un autre bâtiment : refusé
  const clash = sim(s, { type: "stamp", ids, dx: 0, dy: 0 });
  assertEquals(clash.events[0].type, "refused");
  // les copies, une fois bâties, tournent comme les autres
  let t = r.state;
  for (const p of copies) {
    t = sim(t, { type: "move", x: p.x + 1, y: p.y }).state;
    t = sim(t, { type: "work", id: p.id, dt: 100 }).state;
  }
  assertEquals(t.placed.slice(-2).every((p) => p.built), true);
});
