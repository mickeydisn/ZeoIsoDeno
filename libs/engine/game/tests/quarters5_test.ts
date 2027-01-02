/** Les quartiers de l'âge 5 (grow_craft5, grow_home5) : recherche, pose, pleine taille, chaque morceau à son métier. */
import { assert, assertEquals } from "@std/assert";
import { currentFactor } from "../current/current.ts";
import { availableBuilds } from "../rules/lookup.ts";
import { newGame, reduce } from "../state.ts";
import { def, game, problems, rules } from "./growGame.ts";

const QUARTERS = [["ateliers_vapeur", "grow_craft5"], ["quartier_brique", "grow_home5"]];

Deno.test("age 5 quarters: researched on the book, then offered", () => {
  assertEquals(problems, []);
  // the knowledge of the age comes first
  const before = [...rules.unlocks.filter((u) => (u.age ?? 1) < 5).map((u) => u.id), "quartier_sciences"];
  for (const [id, b] of QUARTERS) {
    const s = Object.assign(newGame(rules), { age: 5, unlocks: before });
    assertEquals(reduce(s, { type: "research", unlock: id }, rules).state.research?.unlock, id);
    s.unlocks = [...before, id];
    assert(availableBuilds(s, rules).some((x) => x.id === b), b);
  }
});

/** A grown quarter: every kind once if it may, as soon as its size allows it, then whatever may still come. */
function full(b: string) {
  const t = game(5), id = t.put(b, 0, 0), g = def(b).grows!;
  t.finish(id);
  t.at(id).level = 3;
  const failed = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const done = t.at(id).grow!.done, next = t.room(id).next.filter((k) => !failed.has(k));
    if (!next.length) break;
    const kind = next.find((k) => !done.some((d) => d.kind === k) && def(b).grows!.kinds.find((x) => x.id === k)!.id.endsWith("5")) ?? next[i % next.length];
    const n = () => t.at(id).grow!.done.reduce((a, d) => a + d.n, 0), had = n();
    t.order(id, kind);
    if (n() === had) failed.add(kind);
  }
  return { t, id, size: t.at(id).grow!.done.filter((d) => d.kind !== "crystal").reduce((a, d) => a + d.n, 0), done: new Set(t.at(id).grow!.done.map((d) => d.kind)) };
}

Deno.test("age 5 quarters: grown to full size, each piece at the work of its building", () => {
  for (const [, b] of QUARTERS) {
    const g = def(b).grows!, { t, id, size, done } = full(b);
    assertEquals(size, g.max, b);
    const mine = g.kinds.filter((k) => k.id.endsWith("5") && done.has(k.id));
    // a quarter holds few trades and branches: not every piece of the age, but those that stand work as their building
    assert(mine.some((k) => k.gives?.work || k.gives?.beds), `${b}: ${[...done]}`);
    for (const k of mine.filter((k) => k.gives?.work)) {
      const part = t.s.placed.find((p) => p.part?.of === id && p.part.kind === k.id);
      assertEquals(part?.build, k.gives!.work!.build, k.id);
    }
  }
});

Deno.test("age 5 works: the engine of the quarter feeds its own workshops", () => {
  const t = game(5), id = t.put("grow_craft5", 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  for (const k of ["engine5", "tool5", "pipe5"]) t.bring(id, k);
  const part = (build: string) => t.s.placed.find((p) => p.build === build)!;
  assertEquals(currentFactor(t.s, rules, part("toolroom")), 0);
  part("steamengine").input = [{ id: "coal", n: 10 }];
  t.s.time += 1;
  assertEquals(currentFactor(t.s, rules, part("toolroom")), 1);
});
