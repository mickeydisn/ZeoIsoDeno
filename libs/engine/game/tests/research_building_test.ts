/** The research buildings (grow_research1 to 4) and the school that becomes one: real rules, real generator. */
import { assert, assertEquals } from "@std/assert";
import { tradeAge } from "../dwellers.ts";
import { progressOf } from "../objectives.ts";
import { researchWait } from "../researchWait.ts";
import { availableBuilds } from "../rules.ts";
import { roomFor, storageFor } from "../stacks.ts";
import type { Action, GameState, Point } from "../types.ts";
import { def, game, problems, rules } from "./growGame.ts";

const AGES = [1, 2, 3, 4];
const square = (x: number, y: number): Point[] => [0, 1, 2].flatMap((a) => [0, 1, 2].map((b) => ({ x: x + a, y: y + b })));

Deno.test("the rules hold, and the school is no longer offered", () => {
  assertEquals(problems, []);
  for (const age of AGES) {
    const g = game(age), open = availableBuilds(g.s, rules).map((b) => b.id);
    assert(open.includes(`grow_research${age}`) && !open.includes("school") && !open.some((b) => b.startsWith("study")));
  }
});

Deno.test("each research building orders its first study, then grows to its full size", () => {
  for (const age of AGES) {
    const g = game(age), id = g.put(`grow_research${age}`, 0, 0), d = def(`grow_research${age}`);
    g.finish(id);
    assertEquals(g.at(id).grow!.done, [{ kind: d.grows!.first!, n: 1 }]);
    const part = g.s.placed.find((p) => p.part?.of === id)!;
    // the first piece: the study of its age, but for the house of knowledge (the elders' niche, the long house asks for it)
    const study = d.grows!.kinds.find((k) => k.id === d.grows!.first)!.gives!.work!.build;
    assertEquals([part.build, tradeAge(rules, part.build)], [study, tradeAge(rules, study)]);
    assertEquals(progressOf({ type: "built", build: "grow_research1", n: 1 }, g.s, rules).have, 1);
    g.at(id).level = 3;
    const count = () => g.at(id).grow!.done.reduce((n, u) => n + u.n, 0);
    // what found no room is not asked again: like a player, another block is chosen
    const noRoom = new Set<string>();
    for (let i = 0; count() < d.grows!.max && i < 2 * d.grows!.max; i++) {
      const next = g.room(id).next.filter((k) => !noRoom.has(k)); // judged as the game judges it: courts, `asks`, the people a monument waits for
      if (next.length) {
        const kind = next[i * 5 % next.length], n = count();
        g.order(id, kind);
        if (count() === n) noRoom.add(kind);
      }
      else {
        // only the monument is left: it is ordered once enough people live here
        const block = g.room(id).kinds.find((k) => k.why === "people")!;
        g.s.citizens = Array.from({ length: block.people!.need }, () => ({}) as unknown as GameState["citizens"][number]);
        g.act({ type: "growOrder", id, units: [{ kind: block.id, n: 1 }] });
        g.s.citizens = [];
        g.finish(id);
      }
    }
    assertEquals(count(), d.grows!.max, `age ${age}: ${g.events.filter((e) => e === "growFailed").length} units with no room`);
    // only the widest, the theatre and the great court, may lack ground in a quarter nearly full
    assertEquals([...noRoom].filter((k) => !["theatre", "court"].includes(k)), [], `age ${age}`);
  }
});

Deno.test("the archives take the things of research only, and the studies learn from them", () => {
  const g = game(2), id = g.put("grow_research2", 0, 0);
  g.finish(id);
  const p = g.at(id);
  assertEquals([roomFor(rules, p, "plank"), roomFor(rules, p, "tablet"), roomFor(rules, p, "scroll")], [0, 0, 0]);
  assertEquals(roomFor(rules, p, "bark"), 180);
  assert(!storageFor(rules, 2).includes("savoir"));
  const part = g.s.placed.find((q) => q.part?.of === id)!;
  const z = { id: 900, home: id, job: part.id, x: 0, y: 0, phase: "work" } as unknown as GameState["citizens"][number];
  g.s.citizens = [z];
  p.store = [{ id: "bark", n: 30 }];
  g.s.inventory = { size: 20, slots: [] };
  g.s.unlocks = g.s.unlocks.filter((u) => u !== "tissage");
  g.act({ type: "research", unlock: "tissage" } as Action);
  g.act({ type: "tick", dt: 0.1 });
  const take = rules.builds.find((b) => b.id === part.build)!.school!.inCap;
  assertEquals(g.at(part.id).input, [{ id: "bark", n: take }]);
  assertEquals(g.at(id).store, [{ id: "bark", n: 30 - take }]);
  assertEquals(researchWait(g.s, rules)?.colours[0].school, take);
});

Deno.test("a school becomes the building of age 1 where it stands: vials, price and first study are there", () => {
  const g = game(1);
  g.s.placed.push({ id: 500, build: "school", x: 0, y: 0, r: 0, cells: square(0, 0), age: 1, progress: 1, built: true, store: [], input: [{ id: "tablet", n: 7 }], worker: null, supply: null });
  g.fill(50);
  g.act({ type: "move", x: 1, y: 0 });
  g.act({ type: "upgrade", id: 500, build: "grow_research1" });
  for (let i = 0; i < 20; i++) g.step();
  const p = g.at(500);
  assertEquals([p.build, p.grow!.was, p.grow!.done, p.store], ["grow_research1", undefined, [{ kind: "elder", n: 1 }], [{ id: "tablet", n: 7 }]]);
  assert(g.events.includes("upgraded") && g.s.placed.some((q) => q.part?.of === 500 && q.build === "study1"));
});

Deno.test("a school shut in stays a school, with its vials, and the price comes back", () => {
  const g = game(1);
  g.s.placed.push({ id: 500, build: "school", x: 0, y: 0, r: 0, cells: square(0, 0), age: 1, progress: 1, built: true, store: [], input: [{ id: "tablet", n: 7 }], worker: null, supply: null });
  for (let i = -2; i <= 4; i++) for (const [x, y] of [[i, -2], [i, 4], [-2, i], [4, i]]) g.s.paths[`${x},${y}`] = "trail" as never;
  g.fill(50);
  const sum = () => ["wood", "stone", "rope", "tablet"].map((id) => g.s.inventory.slots.reduce((n, x) => n + (x.id === id ? x.n : 0), 0));
  g.act({ type: "move", x: 1, y: 0 });
  g.act({ type: "upgrade", id: 500, build: "grow_research1" });
  for (let i = 0; i < 20; i++) g.step();
  const p = g.at(500);
  assertEquals([p.build, p.grow, p.cells.length, p.input], ["school", undefined, 9, [{ id: "tablet", n: 7 }]]);
  assertEquals(sum(), [50, 50, 50, 50]);
  assert(g.events.includes("growFailed"));
});
