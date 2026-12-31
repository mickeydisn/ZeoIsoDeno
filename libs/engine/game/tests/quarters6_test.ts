/** Les quartiers de l'âge 6 (grow_craft6, grow_home6) et ceux de l'âge 5 du savoir et du stockage : recherche, pleine taille, courant, dépêches. */
import { assert, assertEquals } from "@std/assert";
import { centerOf } from "../roads/graph.ts";
import { growRoom } from "../growing/room.ts";
import { powerFactor } from "../machines/power.ts";
import { availableBuilds } from "../rules/lookup.ts";
import { roomFor } from "../goods/stacks.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";
import { def, game, problems, rules } from "./growGame.ts";
import { growGives } from "../growing/lookup.ts";

const PAIRS = [["quartier_sciences", "grow_research5", 5], ["grands_entrepots", "grow_store5", 5], ["cite_electrique", "grow_craft6", 6], ["jardins_suspendus", "grow_home6", 6]] as const;

/** The unlock and every unlock that (transitively) needs it. */
function withDependents(id: string): Set<string> {
  const out = new Set([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const u of rules.unlocks) if (!out.has(u.id) && (u.needs ?? []).some((n) => out.has(n))) out.add(u.id), grew = true;
  }
  return out;
}

const crewed = (id: number, job: number) => ({ id, name: `n${id}`, home: null, job, depot: null, phase: "work", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null }) as unknown as GameState["citizens"][number];

Deno.test("quarters 6: researched on the book, the blueprint or the dispatch, then offered", () => {
  assertEquals(problems, []);
  for (const [id, b, age] of PAIRS) {
    const gone = withDependents(id);
    const before = rules.unlocks.filter((u) => !gone.has(u.id)).map((u) => u.id);
    const cost = rules.unlocks.find((u) => u.id === id)!.cost ?? [];
    const paid = id === "quartier_sciences" || id === "grands_entrepots" ? ["book"] : id === "cite_electrique" ? ["blueprint"] : ["dispatch"];
    assert(cost.every((c) => paid.includes(c.id)), `${id}: ${cost.map((c) => c.id)}`);
    const s = Object.assign(newGame(rules), { age, unlocks: before });
    assertEquals(reduce(s, { type: "research", unlock: id }, rules).state.research?.unlock, id);
    s.unlocks = [...before, id];
    assert(availableBuilds(s, rules).some((x) => x.id === b), b);
  }
});

/** A grown quarter: every kind of its own age once if it may, as soon as its size allows it, then whatever may still come. */
function full(b: string) {
  const t = game(6), id = t.put(b, 0, 0), g = def(b).grows!, age = b.slice(-1);
  t.finish(id);
  t.at(id).level = 3;
  const failed = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const done = t.at(id).grow!.done;
    const next = t.room(id).next.filter((k) => !failed.has(k));
    if (!next.length) break;
    const own = (k: string) => k.endsWith(age) && !done.some((d) => d.kind === k);
    const kind = next.find(own) ?? next[i % next.length];
    const n = () => t.at(id).grow!.done.reduce((a, d) => a + d.n, 0), had = n();
    t.order(id, kind);
    if (n() === had) failed.add(kind);
  }
  return { t, id, size: t.at(id).grow!.done.filter((d) => d.kind !== "crystal").reduce((a, d) => a + d.n, 0), done: new Set(t.at(id).grow!.done.map((d) => d.kind)) };
}

Deno.test("quarters 6: grown to full size, each piece at the work of its building", () => {
  for (const b of ["grow_research5", "grow_store5", "grow_craft6", "grow_home6"]) {
    const g = def(b).grows!, age = b.slice(-1), { t, id, size, done } = full(b);
    assertEquals(size, g.max, b);
    const mine = g.kinds.filter((k) => k.id.endsWith(age) && done.has(k.id));
    // a quarter holds few trades and branches: not every piece of the age, but those that stand work as their building
    assert(mine.some((k) => k.gives?.work || k.gives?.beds), `${b}: ${[...done]}`);
    for (const k of mine.filter((k) => k.gives?.work)) {
      const part = t.s.placed.find((p) => p.part?.of === id && p.part.kind === k.id);
      assertEquals(part?.build, k.gives!.work!.build, k.id);
    }
  }
});

Deno.test("quarters 6: beds of a full home, and the capacity of a full store", () => {
  const h6 = full("grow_home6"), h5 = full("grow_home5"), st = full("grow_store5");
  const h4 = full("grow_store4");
  const beds6 = growGives(rules, h6.t.at(h6.id)).beds, beds5 = growGives(rules, h5.t.at(h5.id)).beds;
  assert(beds6 > beds5, `beds ${beds6} <= ${beds5}`);
  const cap = growGives(rules, st.t.at(st.id)).capacity, before = growGives(rules, h4.t.at(h4.id)).capacity;
  assert(cap > before, `capacity ${cap} <= ${before}`);
});

Deno.test("quarters 6: the electric pieces share the current of a pole that reaches any of their tiles", () => {
  const t = game(6), id = t.put("grow_craft6", 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  for (const k of ["bulb6", "crystal6"]) t.bring(id, k);
  // without the pole the quarter grew for itself: one from outside is judged here
  t.s.placed = t.s.placed.filter((p) => p.part?.of !== id || p.part.kind !== "power6");
  const quarter = t.at(id), piece = (kind: string) => t.s.placed.find((p) => p.part?.of === id && p.part.kind === kind) as Placed;
  const bulb = piece("bulb6"), crystal = piece("crystal6");
  // the edge of the quarter: a pole 5 tiles off its eastern cell reaches the quarter, not the centre of the bulb
  const edge = quarter.cells.reduce((a, c) => (c.x > a.x ? c : a));
  const pole = { x: edge.x + 5, y: edge.y };
  const reach = (p: { x: number; y: number }, r: number) => quarter.cells.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= r);
  assert(reach(pole, 7), "the pole reaches the quarter");
  assert(Math.hypot(centerOf(bulb).x - pole.x, centerOf(bulb).y - pole.y) > 7, "the pole does not reach the bulb");
  // the pole and the plant of an older game: they are now blocks of the quarter, no longer placed alone
  for (const b of ["pole", "powerplant"]) delete def(b).hidden;
  t.put("pole", pole.x, pole.y);
  const plant = t.put("powerplant", pole.x, pole.y + 2);
  const poleAt = t.s.placed.find((p) => p.build === "pole")!;
  assert(poleAt && plant);
  assertEquals(powerFactor(t.s, rules, bulb), 0);
  assertEquals(powerFactor(t.s, rules, crystal), 0);
  t.s.placed.find((p) => p.id === plant)!.input = [{ id: "coal", n: 10 }];
  t.s.time += 1;
  assertEquals(powerFactor(t.s, rules, bulb), 1);
  assertEquals(powerFactor(t.s, rules, crystal), 1);
  // the pole 30 tiles further: the quarter is on no grid
  Object.assign(poleAt, { x: poleAt.x + 30, y: poleAt.y, cells: poleAt.cells.map((c) => ({ x: c.x + 30, y: c.y })) });
  t.s.time += 1;
  assertEquals(powerFactor(t.s, rules, bulb), 0);
});

Deno.test("quarters 6: the telegraph of a grown research quarter makes its dispatches", () => {
  const t = game(6), id = t.put("grow_research5", 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  t.bring(id, "wire6");
  const p = t.s.placed.find((q) => q.part?.of === id && q.part.kind === "wire6")!;
  assertEquals(p?.build, "telegraph");
  const w = def("telegraph").workshop!;
  p.input = w.in.map((i) => ({ ...i })), p.store = [];
  t.s.citizens = [crewed(900, p.id)];
  for (let i = 0; i < 400 && !(t.s.stats.produced.dispatch ?? 0); i++) t.act({ type: "tick", dt: 0.5 });
  assert((t.s.stats.produced.dispatch ?? 0) > 0, "no dispatch");
});

Deno.test("quarters 5 and 6: at level 1, at its own age, a quarter of works has room for every trade of that age", () => {
  for (const b of ["grow_craft5", "grow_craft6"]) {
    const d = def(b), g = d.grows!, known = rules.unlocks.filter((u) => (u.age ?? 1) <= d.age).map((u) => u.id);
    const trades = g.kinds.filter((k) => k.gives?.work && k.id.endsWith(String(d.age)) && def(k.gives.work.build).workshop).map((k) => k.id);
    // a trade as soon as it may come, else a hall
    const done: { kind: string; n: number }[] = [];
    for (let left = trades; left.length;) {
      const next = growRoom(g, done, [], known, g.sizes![0]).next, kind = left.find((k) => next.includes(k)) ?? next.find((k) => k === g.first);
      assert(kind, `${b}: no room for ${left}`);
      done.push({ kind, n: 1 });
      left = left.filter((k) => k !== kind);
    }
  }
});

Deno.test("quarters 6: the silos hold any thing, the twin towers are the largest homes", () => {
  const t = game(6), id = t.put("grow_store5", 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  t.bring(id, "silos6");
  const silos = t.s.placed.find((p) => p.part?.of === id && p.part.kind === "silos6")!;
  assertEquals(silos?.build, "silos");
  for (const item of ["grain", "coal", "bulb"]) assert(roomFor(rules, silos, item) > 1000, item);
  const beds = def("grow_home6").grows!.kinds.map((k) => ({ id: k.id, n: k.gives?.beds ?? 0 })).sort((a, b) => b.n - a.n);
  assertEquals(beds[0].id, "twin6");
});
