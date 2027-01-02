/**
 * Plusieurs personnes par bâtiment : places, équipe voulue (conf.crew), appel immédiat du plus proche,
 * départ du dernier arrivé après avoir posé ce qu'il porte, envoi d'une personne précise (assign, free),
 * attribution équitable, et les chiffres de flows (workers, wanted, crew_short).
 */
import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { parse, serialize } from "../saves/save.ts";
import type { GameEvent, GameState } from "../types.ts";
import { plants } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules((raw) => {
  const place = (id: string, n: number) => { raw.builds.find((b: { id: string }) => b.id === id).places = n; };
  place("gatherer", 3);
  place("carpenter", 2);
  place("ropewalk", 2);
  place("school", 2);
});
const H = harness(R);
const { sim, pass, hamlet, give } = H;
const FOREST = plants("VoxTree", "vox_tree_oak", 80); // plenty of trees: the post never runs dry
const conf = (s: GameState, id: number, set: Record<string, unknown>) => sim(s, { type: "configure", id, set } as never);
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const crew = (s: GameState, id: number) => s.citizens.filter((z) => z.job === id);
const reason = (events: GameEvent[]) => (events[0] as { reason?: string }).reason;

Deno.test("places : flows dit workers et wanted (1 et 1 au départ), une réserve ou une hutte n en a pas", () => {
  const h = hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST], ["charpentier", "carpenter", 6]]);
  const s = pass(h.s, 60, FOREST);
  const f = flows(s, R).buildings;
  const post = f.find((b) => b.id === h.id.poste)!, saw = f.find((b) => b.id === h.id.charpentier)!;
  assertEquals([post.workers, post.wanted], [1, 1]);
  assertEquals([saw.workers, saw.wanted], [1, 1]);
  assertEquals(f.find((b) => b.id === h.id.pile)!.wanted, undefined); // a reserve has no crew
  assertEquals(f.find((b) => b.id === h.id.hut1)!.workers, undefined);
});

Deno.test("crew : plus de monde appelle tout de suite le plus proche relié, un poste ramasse deux fois plus, un atelier 1,8 fois plus vite", () => {
  const h = hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST], ["charpentier", "carpenter", 6]]);
  let s = pass(h.s, 60, FOREST);
  const idle = s.citizens.filter((z) => z.job === null).length;
  assert(idle >= 3, `habitants libres : ${idle}`);
  // l'appel est immédiat : pas besoin d'un tick
  const r = conf(s, h.id.poste, { crew: 3 });
  assertEquals(crew(r.state, h.id.poste).length, 3);
  assertEquals(at(r.state, h.id.poste).conf, { stopAt: 60, crew: 3 });
  // trop de places demandées : refusé, avec le nombre de places
  const big = conf(s, h.id.poste, { crew: 4 });
  assertEquals(reason(big.events), "crew_too_big");
  assertEquals(big.state, s);
  // un poste : deux personnes ramassent deux fois plus (le bois de 180 s, une fois installés)
  const wood = (t: GameState) => t.stats.produced.wood ?? 0;
  const one = pass(s, 30, FOREST), oneB = pass(one, 180, FOREST);
  const two = pass(conf(s, h.id.poste, { crew: 2 }).state, 30, FOREST), twoB = pass(two, 180, FOREST);
  const rate1 = wood(oneB) - wood(one), rate2 = wood(twoB) - wood(two);
  console.log(`bois en 180 s : ${rate1} avec 1 personne, ${rate2} avec 2`);
  assert(rate2 >= 1.7 * rate1 && rate2 <= 2.3 * rate1, `${rate2} contre ${rate1}`);
  // un atelier : 2 personnes = 1,8 fois plus vite (l'entrée est toujours pleine, la sortie vidée à la main)
  const planks = (set: boolean) => {
    const w = hamlet([["pile", "woodpile", 14], ["charpentier", "carpenter", 6]]);
    let t = w.s;
    t = pass(t, 40);
    if (set) t = conf(t, w.id.charpentier, { crew: 2 }).state;
    const refill = (x: GameState) => {
      const c = at(x, w.id.charpentier);
      c.input = [{ id: "wood", n: 12 }];
      c.store = [];
      return x;
    };
    for (let i = 0; i < 40; i++) t = refill(pass(t, 1));
    const before = t.stats.produced.plank ?? 0;
    for (let i = 0; i < 100; i++) t = refill(pass(t, 1));
    return (t.stats.produced.plank ?? 0) - before;
  };
  // 20 and 36, 15 % faster: the crew lives in a home of the age of the trade (dwellers.ts)
  assertEquals([planks(false), planks(true)], [23, 41]);
});

Deno.test("crew : avec moins de monde, le dernier arrivé part, après avoir posé ce qu'il porte", () => {
  const h = hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST]]);
  let s = conf(pass(h.s, 40, FOREST), h.id.poste, { crew: 3 }).state;
  s = pass(s, 60, FOREST);
  const three = crew(s, h.id.poste);
  assertEquals(three.length, 3);
  const last = [...three].sort((a, b) => (b.since ?? 0) - (a.since ?? 0) || b.id - a.id)[0];
  // we wait for the last one to hold something in its hands
  let t = s;
  for (let i = 0; i < 400 && !(last.id && t.citizens.find((z) => z.id === last.id)!.carry?.n); i++) t = sim(t, { type: "tick", dt: 0.25 }, FOREST).state;
  const holding = t.citizens.find((z) => z.id === last.id)!;
  assert(holding.carry && holding.carry.n > 0, "it carries something");
  const carried = holding.carry.n;
  const before = (at(t, h.id.pile).store.find((x) => x.id === "wood")?.n ?? 0);
  const cut = conf(t, h.id.poste, { crew: 1 });
  t = cut.state;
  // it has not left yet (its hands are full), the other one (not the last) has been freed or goes on
  assertEquals(t.citizens.find((z) => z.id === last.id)!.quit, true);
  assertEquals(crew(t, h.id.poste).filter((z) => !z.quit).length, 1);
  const later = pass(t, 90, FOREST);
  assertEquals(crew(later, h.id.poste).length, 1, "only one person stays");
  assertEquals(later.citizens.find((z) => z.id === last.id)!.job, null);
  assertEquals(later.citizens.find((z) => z.id === last.id)!.quit, undefined);
  assert((at(later, h.id.pile).store.find((x) => x.id === "wood")?.n ?? 0) >= before + carried, "what it carried was put down in the reserve");
  assertEquals(at(later, h.id.poste).conf, { stopAt: 60 }); // 1 is the normal: no setting kept
});

Deno.test("crew : sans habitant libre l'appel attend, et le premier libéré vient ; tous pris : crew_short", () => {
  // deux habitants seulement (une hutte) ; un poste à 3 places veut 3 personnes
  let s = give(initial(), { wood: 300, stone: 100, fiber: 100, rope: 20 });
  const ids: Record<string, number> = {};
  for (const [name, b, x, y, v] of [["hut", "hut", 0, -1], ["fire", "campfire", -6, -1], ["pile", "woodpile", 14, 1], ["poste", "gatherer", 10, 1, FOREST]] as [string, string, number, number, typeof FOREST?][]) {
    const r = H.put(s, b, x, y, v);
    s = r.s;
    ids[name] = r.id;
  }
  s = sim(s, { type: "path", tiles: H.street(-5, 20), on: true }).state;
  s = pass(s, 60, FOREST);
  assertEquals(s.citizens.length, 2);
  s = conf(s, ids.poste, { crew: 3 }).state;
  assertEquals(crew(s, ids.poste).length, 2); // both free ones came, the third place waits
  const f = flows(s, R).buildings.find((b) => b.id === ids.poste)!;
  assertEquals([f.workers, f.wanted, f.why?.code, f.status], [2, 3, "crew_short", "ok"]);
  // a new citizen arrives (a second hut): it takes the third place by itself
  const grown = pass(H.put(s, "hut", -2, -1).s, 90, FOREST);
  assertEquals(crew(grown, ids.poste).length, 3);
  assertEquals(flows(grown, R).buildings.find((b) => b.id === ids.poste)!.why?.code === "crew_short", false);
});

import { newGame } from "../state.ts";
function initial(): GameState {
  return newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
}

Deno.test("attribution équitable : une personne par bâtiment d'abord, les places en plus ensuite", () => {
  // une hutte (2 habitants), un charpentier à 2 places réglé sur 2 personnes, un cordier : A + B, pas A + A
  let s = give(initial(), { wood: 200, stone: 100, fiber: 100, rope: 20 });
  const id: Record<string, number> = {};
  for (const [name, b, x, y] of [["hut", "hut", 0, -1], ["fire", "campfire", -6, -1], ["charpentier", "carpenter", 6, 1], ["cordier", "ropewalk", 12, 1]] as [string, string, number, number][]) {
    const r = H.put(s, b, x, y);
    s = r.s;
    id[name] = r.id;
  }
  s = sim(s, { type: "path", tiles: H.street(-5, 20), on: true }).state;
  s = conf(s, id.charpentier, { crew: 2 }).state;
  s = pass(s, 80);
  assertEquals(s.citizens.length, 2);
  assertEquals([crew(s, id.charpentier).length, crew(s, id.cordier).length], [1, 1]);
});

Deno.test("assign et free : le joueur envoie une personne précise, elle garde ce travail ; complet ou sans sentier : refusé", () => {
  const h = hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST], ["charpentier", "carpenter", 6]]);
  let s = pass(h.s, 60, FOREST);
  const free = s.citizens.filter((z) => z.job === null);
  assert(free.length >= 3);
  const [a, b, c3] = free;
  // a une personne précise au poste (qui voulait 1 personne) : l'équipe voulue monte à 2
  let r = sim(s, { type: "assign", citizen: a.id, post: h.id.poste }, FOREST);
  assertEquals(r.events.map((e) => e.type), ["citizenWorks", "assigned"]);
  s = r.state;
  const A = s.citizens.find((z) => z.id === a.id)!;
  assertEquals([A.job, A.pinned], [h.id.poste, true]);
  assertEquals(at(s, h.id.poste).conf, { stopAt: 60, crew: 2 });
  assertEquals(crew(s, h.id.poste).length, 2);
  // le troisième : complet à 3 places, le quatrième refusé
  s = sim(s, { type: "assign", citizen: b.id, post: h.id.poste }, FOREST).state;
  r = sim(s, { type: "assign", citizen: c3.id, post: h.id.poste }, FOREST);
  assertEquals(reason(r.events), "post_full");
  assertEquals((r.events[0] as { text: string }).text.includes("Â"), false);
  assertEquals(r.state, s);
  // une personne épinglée n'est pas déplacée par l'attribution automatique, même s'il y a mieux ailleurs
  const moved = pass(s, 120, FOREST);
  assertEquals(moved.citizens.find((z) => z.id === a.id)!.job, h.id.poste);
  // free : elle rentre, n'est plus épinglée
  const f = sim(moved, { type: "free", citizen: a.id });
  assertEquals(f.events.map((e) => e.type), ["freed"]);
  const FA = f.state.citizens.find((z) => z.id === a.id)!;
  assertEquals([FA.job, FA.pinned], [null, undefined]);
  assertEquals(reason(sim(f.state, { type: "free", citizen: a.id }).events), "unknown"); // plus de travail à quitter
  // un bâtiment sans sentier jusqu'à la hutte
  let lone = sim(f.state, { type: "move", x: 30, y: 30 }).state;
  lone = give(lone, { plank: 40, cutstone: 40, wood: 40 });
  lone = H.put(lone, "carpenter", 30, 30).s;
  const noPath = sim(lone, { type: "assign", citizen: a.id, post: lone.placed.at(-1)!.id });
  assertEquals(reason(noPath.events), "no_path_home");
  // une réserve n'a pas de place de travail
  assertEquals(reason(sim(lone, { type: "assign", citizen: a.id, post: h.id.pile }).events), "unknown");
});

Deno.test("sauvegarde : l'équipe voulue, les personnes épinglées et celles qui s'en vont sont gardées", () => {
  const h = hamlet([["pile", "woodpile", 14], ["poste", "gatherer", 10, FOREST]]);
  let s = pass(h.s, 40, FOREST);
  s = conf(s, h.id.poste, { crew: 3 }).state;
  const one = s.citizens.find((z) => z.job === null)!;
  s = pass(s, 5, FOREST);
  s = sim(s, { type: "assign", citizen: crew(s, h.id.poste)[0].id, post: h.id.poste }, FOREST).state;
  s = pass(s, 30, FOREST);
  const back = parse(serialize(s));
  assertEquals(back.problems, []);
  assertEquals(back.state, s);
  assert(back.state!.citizens.some((z) => z.pinned) && back.state!.citizens.every((z) => z.job === null || z.since !== undefined));
  assertEquals(crew(back.state!, h.id.poste).length, 3);
  assertEquals(at(back.state!, h.id.poste).conf, { stopAt: 60, crew: 3 });
  assert(one);
  // a save from before the crews (a citizen with a job, `worker` set, nothing else) still works the same
  const raw = JSON.parse(serialize(s));
  for (const z of raw.citizens) { delete z.since; delete z.pinned; }
  for (const p of raw.placed) delete p.conf;
  const old = parse(JSON.stringify(raw));
  assertEquals(old.problems, []);
  assertEquals(crew(old.state!, h.id.poste).length, 3);
  assert(at(old.state!, h.id.poste).worker !== null);
});
