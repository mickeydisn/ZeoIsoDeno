/**
 * A tick copies only what time changes (clone.ts). Two things must hold: the state it was given is never
 * touched, and the game it plays is exactly the one a full copy would play.
 */
import { assert, assertEquals } from "@std/assert";
import { reduce, TICK_CLONE } from "../state.ts";
import type { GameState } from "../types.ts";
import { FIBRE, plants } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules((raw) => {
  raw.unlocks.push({ id: "pain", name: "Pain", text: "", cost: [{ id: "tablet", n: 1 }], seconds: 3, effects: { fed: { item: "bread", bonus: 0.25 } } });
  raw.unlocks.push({ id: "gros", name: "Gros", text: "", cost: [{ id: "tablet", n: 40 }], seconds: 3, effects: {} });
});
const H = harness(R);
const FOREST = plants("VoxTree", "vox_tree_oak", 80);

/** A busy little camp: posts, a relay, workshops (one chained to a school), a research, a crew of 2, a meal, a bag in use. */
function camp(): GameState {
  const h = H.hamlet([
    ["pile", "woodpile", 20], ["poste", "gatherer", 16, FOREST], ["fibres", "fibrepicker", 24, FIBRE], ["charpentier", "carpenter", 6],
    ["graveur", "engraver", 12], ["ecole", "school", 28], ["relais", "relay", 10],
  ], { wood: 40, rope: 10 });
  let s = { ...h.s, unlocks: ["hotte", "pain"] };
  s.placed.find((p) => p.id === h.id.pile)!.store.push({ id: "bread", n: 40 }); // a village that eats
  s = H.give(s, { tablet: 30 });
  s = H.sim(s, { type: "configure", id: h.id.poste, set: { crew: 2 } }).state;
  s = H.sim(s, { type: "research", unlock: "gros" }).state;
  s = H.sim(s, { type: "craft", recipe: "rope", n: 2 }).state;
  return s;
}

Deno.test("clone : un tick ne touche pas à l'état reçu, et joue le même jeu qu'une copie entière", () => {
  let fast = camp(), full = camp();
  for (let i = 0; i < 1200; i++) { // 5 minutes, un quart de seconde à la fois
    const before = JSON.stringify(fast);
    TICK_CLONE.fast = true;
    const a = reduce(fast, { type: "tick", dt: 0.25 }, R, i % 3 ? FOREST : undefined);
    assertEquals(JSON.stringify(fast), before, `l'état reçu a changé au tick ${i}`);
    fast = a.state;
    TICK_CLONE.fast = false;
    full = reduce(full, { type: "tick", dt: 0.25 }, R, i % 3 ? FOREST : undefined).state;
    TICK_CLONE.fast = true;
    if (i % 100 === 99) assertEquals(fast, full, `les deux parties diffèrent au tick ${i}`);
  }
  assertEquals(fast, full);
  assert(fast.citizens.length >= 4 && (fast.stats.produced.plank ?? 0) > 0 && fast.research !== null, "le camp a vraiment tourné");
  assertEquals(JSON.stringify(fast), JSON.stringify(full));
});

Deno.test("clone : un état gardé de côté (annuler) n'est pas changé par les ticks qui suivent", () => {
  const start = camp();
  const saved = JSON.stringify(start);
  let s = start;
  for (let i = 0; i < 400; i++) s = reduce(s, { type: "tick", dt: 0.25 }, R, FOREST).state;
  assertEquals(JSON.stringify(start), saved);
});
