/**
 * Age 2, second part: ore on the ground (mine, coal, smelter, a mine that runs dry), researches
 * that need others, and the log bridge over water.
 */
import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { checkRules } from "../rules.ts";
import { parse, serialize } from "../saves/save.ts";
import type { Point, WorldView } from "../types.ts";
import { flowOf, give, hamlet, pass, R, sim, why } from "./hameau.ts";

/** Ore tiles around (x, y): `n` tiles of one label, each on its own case. */
const ore = (list: { x: number; y: number; label: string }[]): WorldView => ({
  near: (x, y, r) => list.filter((o) => Math.hypot(o.x - x, o.y - y) <= r).map((o) => ({ ...o, sheet: "VoxRock" })),
});
const field = (cx: number, cy: number, label: string, n = 6) =>
  Array.from({ length: n }, (_, i) => ({ x: cx - 1 + (i % 3), y: cy + 2 + Math.floor(i / 3), label }));

Deno.test("minerai : à la main, un geste donne 1 pièce, et la case n'est finie qu'après 30 pièces", () => {
  let s = sim(give(hamlet([]).s, {}), { type: "move", x: 40, y: 40 }).state;
  let got = 0;
  for (let i = 0; i < 40; i++) {
    s = pass(s, 1);
    const r = sim(s, { type: "harvest", x: 40, y: 41, sheet: "VoxRock", label: "vox_ore_iron_low" });
    s = r.state;
    const g = r.events.find((e) => e.type === "gesture");
    if (g && g.type === "gesture") got += g.n;
  }
  assertEquals(got, 30);
  assertEquals(s.harvested["40,41"], null); // elle ne repousse jamais
  assertEquals(s.stats.produced.iron_ore, 30);
});

Deno.test("minerai : une mine de fer, un charbonnage et un bas fourneau sortent des lingots sans toi", () => {
  const world = ore([...field(22, 0, "vox_ore_iron_low", 6), ...field(32, 0, "vox_ore_coal_low", 6)]);
  const h = hamlet([
    ["pile", "woodpile", 14],
    ["fer", "ironmine", 22, world],
    ["charbon", "coalmine", 32, world],
    ["fourneau", "smelter_iron", 8],
    ["relais", "relay", 11],
  ]);
  let s = { ...h.s, unlocks: ["hotte"] };
  s = pass(s, 360, world);
  const ingots = s.stats.produced.iron_ingot ?? 0;
  const f = flowOf(s, h.id.fourneau);
  console.log(`bas fourneau : ${ingots} lingots en 6 min, ${f.producedPerMin}/min, cause : ${f.why?.code ?? "aucune"}`);
  assert(ingots >= 6, `lingots : ${ingots}`);
  // 2 minerais + 1 charbon : le fourneau ne fait jamais plus de 5 lingots par minute (12 s)
  assert(f.producedPerMin <= 5.1);
  // le minerai pris est retiré du sol : la mine voit ce qu'il en reste
  const mine = flows(s, R, world).buildings.find((b) => b.id === h.id.fer)!;
  assert(mine.left && mine.left.pieces < 180 && mine.left.pieces > 0, JSON.stringify(mine.left));
});

Deno.test("minerai : une mine s'épuise avec sa cause, et le temps restant diminue", () => {
  // 4 cases de 30 pièces autour de la mine : 120 pièces, 12 minutes à 10 par minute
  const world = ore(field(22, 0, "vox_ore_iron_low", 4));
  const h = hamlet([["pile", "woodpile", 14], ["fer", "ironmine", 22, world]]);
  let s = h.s;
  const first = flows(s, R, world).buildings.find((b) => b.id === h.id.fer)!.left!;
  assertEquals(first.pieces, 120);
  assertEquals(first.minutes, 12);
  s = pass(s, 120, world);
  const mid = flows(s, R, world).buildings.find((b) => b.id === h.id.fer)!.left!;
  assert(mid.pieces < 120 && mid.pieces > 0, `reste ${mid.pieces}`);
  for (let t = 0; t < 1500 && why(s, h.id.fer) !== "plants_gone"; t += 5) {
    s = pass(s, 5, world);
    // the player spends what the mine brings: the reserve never fills
    s = { ...s, placed: s.placed.map((p) => (p.id === h.id.pile ? { ...p, store: [] } : p)) };
  }
  assertEquals(why(s, h.id.fer), "plants_gone");
  assertEquals(flows(s, R, world).buildings.find((b) => b.id === h.id.fer)!.left!.pieces, 0);
  assertEquals(s.stats.produced.iron_ore, 120);
});

Deno.test("minerai : une mine veut 4 cases de minerai à moins de 3 cases", () => {
  const world = ore(field(22, 0, "vox_ore_iron", 3));
  const h = hamlet([["pile", "woodpile", 14]]);
  const s = sim(h.s, { type: "move", x: 22, y: 2 }).state;
  const r = sim(s, { type: "place", build: "ironmine", x: 22, y: 1, r: 0, cells: [{ x: 22, y: 1 }] }, world);
  assertEquals(r.events[0].type, "refused");
});

Deno.test("science : une recherche demande les autres d'abord, avec le refus écrit", () => {
  let s = give(hamlet([]).s, { tablet: 3, bark: 3 });
  const no = sim(s, { type: "research", unlock: "pont" });
  assertEquals(no.events[0].type, "refused");
  assert(no.events[0].type === "refused" && no.events[0].text.includes("La hotte"), JSON.stringify(no.events[0]));
  // une fois la hotte découverte, le pont se cherche
  s = { ...s, unlocks: ["hotte"] };
  assert(sim(s, { type: "research", unlock: "pont" }).events.some((e) => e.type === "researchStarted"));
  // un prérequis inconnu ou en boucle est un problème de la règle
  const bad = JSON.parse(JSON.stringify(R));
  bad.version = 1;
  bad.unlocks[0].needs = ["pont"]; // hotte a besoin du pont, qui a besoin de la hotte
  const p = checkRules(bad).problems.join("\n");
  assert(p.includes("loop") && p.includes("hotte"), p);
  bad.unlocks[0].needs = ["ghost"];
  assert(checkRules(bad).problems.join("\n").includes('"ghost"'));
});

// ---------- le pont ----------

/** A river: the tiles of y = 5 and 6 between x = 10 and x = 40 are water. */
const river: WorldView = {
  water: (tiles: Point[]) => tiles.filter((t) => (t.y === 5 || t.y === 6) && t.x >= 10 && t.x <= 40),
};
const across = (from: number, to: number): Point[] => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y: 5 }));

Deno.test("pont : refusé sans la recherche, puis 2 bois par case d'eau, rendus quand on efface", () => {
  let s = give(hamlet([]).s, { wood: 100 });
  const woodOf = (st: typeof s) => st.inventory.slots.filter((x) => x.id === "wood").reduce((n, x) => n + x.n, 0);
  const before = woodOf(s);
  const no = sim(s, { type: "path", tiles: across(12, 15), on: true }, river);
  assertEquals(no.events[0].type, "refused");
  assert(no.events[0].type === "refused" && no.events[0].reason === "need_bridge");
  assertEquals(no.state, s); // rien n'a changé
  // sans le champ `water` de la page, rien ne change : le chemin se pose
  assert(sim(s, { type: "path", tiles: across(12, 15), on: true }).events.some((e) => e.type === "pathChanged"));
  s = { ...s, unlocks: ["hotte", "pont"] };
  const ok = sim(s, { type: "path", tiles: [...across(8, 15)], on: true }, river);
  const ev = ok.events.find((e) => e.type === "pathChanged");
  assert(ev && ev.type === "pathChanged" && ev.water === 6 && ev.n === 8, JSON.stringify(ev)); // x = 10..15 sont dans l'eau
  assertEquals(woodOf(ok.state), before - 12);
  // effacer rend le bois des cases d'eau
  const back = sim(ok.state, { type: "path", tiles: across(8, 15), on: false }, river);
  assertEquals(woodOf(back.state), before);
  assertEquals(Object.keys(back.state.bridges), []);
  // pas assez de bois : refusé, rien ne change
  const poor = sim({ ...s, inventory: { ...s.inventory, slots: [] } }, { type: "path", tiles: across(10, 12), on: true }, river);
  assert(poor.events[0].type === "refused" && poor.events[0].reason === "not_enough");
  // un pont trop long
  const long = sim(s, { type: "path", tiles: across(10, 30), on: true }, river);
  assert(long.events[0].type === "refused" && long.events[0].reason === "too_much_water");
  // la sauvegarde garde les ponts
  const saved = parse(serialize(ok.state));
  assertEquals(saved.problems, []);
  assertEquals(saved.state, ok.state);
});
