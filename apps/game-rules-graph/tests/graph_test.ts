/**
 * The tech tree graph, built from the real rules (iso-config/game-rules, read only) and from
 * small hand-made files; the edits of edit.ts; the layout.
 *
 *   deno test -A apps/game-rules-graph/tests/graph_test.ts
 */
import { assert, assertEquals, assertThrows } from "@std/assert";
import { formatPhase, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { buildGraph, countBy, reach } from "../web/model/graph.ts";
import { addEntry, addLink, linkCandidates, newEntry, removeLink, setField, setLinkAmount } from "../web/model/edit.ts";
import { layout, NODE_H, NODE_W } from "../web/model/layout.ts";
import { LINK_FIELDS } from "../web/model/links.ts";
import { drawLinks } from "../web/model/derived.ts";
import { defaultFilters, neighbourhood, visibleIds } from "../web/model/filters.ts";
import { Simulation } from "../web/model/sim.ts";
import { crossings, type Order, regionLayout } from "../web/model/regions.ts";
import { ALL_NAMES, labelBox, labelLines } from "../web/model/labels.ts";
import { frenchMessage } from "../web/model/names.ts";

const realFiles = async (): Promise<PhaseFiles> =>
  Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));

const fieldOf = (owner: string, path: string) => LINK_FIELDS.findIndex((f) => f.owner === owner && f.path === path);

/** Two tiny ages: an item made from another at a table, a technology that opens the table. */
const tiny = (): PhaseFiles => ({
  a1: {
    version: 1,
    ages: [{ id: 1, name: "Âge 1" }],
    items: [{ id: "wood", name: "Bois", stack: 20 }, { id: "plank", name: "Planche", stack: 20 }],
    builds: [{ id: "slab", name: "Établi", cost: [{ id: "wood", n: 4 }] }],
    recipes: [{ id: "plank", name: "Planche", at: "slab", in: [{ id: "wood", n: 2 }], out: { id: "plank", n: 1 }, seconds: 4 }],
    objectives: [{ id: "o1", text: "Fais une planche", when: { type: "produced", item: "plank", n: 1 } }],
  },
  a2: {
    version: 1,
    needs: ["a1"],
    ages: [{ id: 2, name: "Âge 2" }],
    unlocks: [{ id: "atelier", name: "L'atelier", cost: [{ id: "plank", n: 3 }], effects: { builds: ["slab"] } }],
    objectives: [{ id: "o1", next: "o2" }, { id: "o2", text: "Ouvre l'atelier", when: { type: "unlocked", unlock: "atelier" } }],
  },
});

Deno.test("graph of tiny files: nodes, merged entries, edges", () => {
  const g = buildGraph(tiny());
  assertEquals(countBy(g.nodes, (n) => n.type), { age: 2, item: 2, recipe: 1, build: 1, unlock: 1, objective: 2 });
  const o1 = g.byId.get("objective:o1")!;
  assertEquals(o1.files, ["a1", "a2"]);
  assertEquals(o1.entry.next, "o2");
  assertEquals(o1.age, 1);
  assertEquals(g.byId.get("unlock:atelier")!.age, 2);
  const has = (from: string, to: string, kind: string) => g.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
  assert(has("item:wood", "recipe:plank", "input"));
  assert(has("recipe:plank", "item:plank", "output"));
  assert(has("build:slab", "recipe:plank", "made at"));
  assert(has("item:wood", "build:slab", "cost"));
  assert(has("item:plank", "unlock:atelier", "cost"));
  assert(has("unlock:atelier", "build:slab", "unlocks"));
  assert(has("objective:o1", "objective:o2", "next"));
  assert(has("item:plank", "objective:o1", "goal"));
  assert(has("age:1", "age:2", "next age"));
  assert(has("age:2", "unlock:atelier", "age"));
  assertEquals(g.dangling, []);
  assertEquals([...reach(g, "item:wood", "down", (k) => k !== "age")].sort(), ["build:slab", "item:plank", "objective:o1", "objective:o2", "recipe:plank", "unlock:atelier"]);
});

Deno.test("a link to an entry that does not exist is dangling, not an edge", () => {
  const f = tiny();
  ((f.a1 as { recipes: { in: unknown[] }[] }).recipes[0].in).push({ id: "ghost", n: 1 });
  const g = buildGraph(f);
  assertEquals(g.dangling, [{ owner: "recipe:plank", path: "in", id: "ghost" }]);
});

Deno.test("real rules: every age, plausible counts, no dangling link", async () => {
  const g = buildGraph(await realFiles());
  const types = countBy(g.nodes, (n) => n.type);
  assertEquals(g.order.length, 10);
  assertEquals(new Set(g.nodes.map((n) => n.age)).size >= 10, true);
  assert(types.item > 100 && types.recipe > 40 && types.build > 100 && types.unlock > 50, JSON.stringify(types));
  const kinds = countBy(g.edges, (e) => e.kind);
  assert(kinds.input > 50 && kinds.output > 50 && kinds.unlocks > 50 && kinds.requires > 30, JSON.stringify(kinds));
  assertEquals(g.dangling, []);
  // every edge joins two nodes
  for (const e of g.edges) assert(g.byId.has(e.from) && g.byId.has(e.to), e.id);
});

Deno.test("real rules: no edit gives the same text, file by file", async () => {
  const files = await realFiles();
  buildGraph(files);
  const texts = await readRules();
  for (const [name, t] of Object.entries(texts)) assertEquals(formatPhase(files[name]), t, name);
});

Deno.test("edits: fields go to the file that gives the value", () => {
  const f = tiny();
  const g = buildGraph(f);
  const o1 = g.byId.get("objective:o1")!;
  setField(f, o1, "next", "o3");
  assertEquals((f.a2 as { objectives: { next: string }[] }).objectives[0].next, "o3");
  setField(f, o1, "text", "Autre");
  assertEquals((f.a1 as { objectives: { text: string }[] }).objectives[0].text, "Autre");
  assertThrows(() => setField(f, o1, "id", "x"));
});

Deno.test("edits: add, change and remove links of every shape", () => {
  const f = tiny();
  let g = buildGraph(f);
  const recipe = g.byId.get("recipe:plank")!;
  addLink(f, recipe, fieldOf("recipe", "in"), "plank", 3);
  setLinkAmount(f, recipe, fieldOf("recipe", "in"), "wood", 5);
  const r = (f.a1 as { recipes: Record<string, unknown>[] }).recipes[0];
  assertEquals(r.in, [{ id: "wood", n: 5 }, { id: "plank", n: 3 }]);
  removeLink(f, recipe, fieldOf("recipe", "in"), "plank");
  assertEquals(r.in, [{ id: "wood", n: 5 }]);
  removeLink(f, recipe, fieldOf("recipe", "at"), "slab");
  assertEquals("at" in r, false);
  addLink(f, recipe, fieldOf("recipe", "at"), "slab");
  assertEquals(r.at, "slab");
  addLink(f, recipe, fieldOf("recipe", "out"), "wood");
  assertEquals(r.out, { id: "wood", n: 1 });

  g = buildGraph(f);
  const tech = g.byId.get("unlock:atelier")!;
  addLink(f, tech, fieldOf("unlock", "needs"), "other");
  addLink(f, tech, fieldOf("unlock", "needs"), "other");
  const u = (f.a2 as { unlocks: Record<string, unknown>[] }).unlocks[0];
  assertEquals(u.needs, ["other"]);
  removeLink(f, tech, fieldOf("unlock", "effects.builds"), "slab");
  assertEquals(u.effects, { builds: [] });
  // key order kept: a new field goes last, old ones stay in place
  assertEquals(Object.keys(u), ["id", "name", "cost", "effects", "needs"]);
});

Deno.test("edits: link candidates between two nodes, new entries", () => {
  const f = tiny();
  const g = buildGraph(f);
  const c = linkCandidates(g.byId.get("item:wood")!, g.byId.get("recipe:plank")!);
  assertEquals(c.map((x) => LINK_FIELDS[x.field].path), ["in"]);
  const back = linkCandidates(g.byId.get("unlock:atelier")!, g.byId.get("build:slab")!);
  assertEquals(back.map((x) => LINK_FIELDS[x.field].path), ["effects.builds"]);
  const id = addEntry(f, "a2", "item", newEntry("item", "nail", "Clou"));
  assertEquals(id, "item:nail");
  assertThrows(() => addEntry(f, "a2", "item", newEntry("item", "nail", "Clou")));
  assertEquals(buildGraph(f).byId.get("item:nail")!.age, 2);
});

Deno.test("layout: ages left to right, inputs left of what they make, no overlap", async () => {
  const g = buildGraph(await realFiles());
  const nodes = g.nodes.filter((n) => ["age", "item", "recipe", "build", "unlock"].includes(n.type));
  const ids = new Set(nodes.map((n) => n.id));
  const l = layout(nodes, g.edges.filter((e) => ids.has(e.from) && ids.has(e.to)), "lanes");
  assert(l.lanes.length >= 10); // the ten ages (and the capsule, age 99: never built)
  for (let i = 1; i < l.lanes.length; i++) assert(l.lanes[i].x >= l.lanes[i - 1].x + l.lanes[i - 1].w);
  // most links of an age go left to right (a cycle has to break somewhere)
  const inAge = g.edges.filter((e) => e.kind !== "age" && ids.has(e.from) && ids.has(e.to) && g.byId.get(e.from)!.age === g.byId.get(e.to)!.age && !e.from.startsWith("age:"));
  const forward = inAge.filter((e) => l.pos.get(e.from)!.x < l.pos.get(e.to)!.x).length;
  assert(forward / inAge.length > 0.9, `${forward} / ${inAge.length}`);
  const spots = new Set<string>();
  for (const n of nodes) {
    const p = l.pos.get(n.id)!;
    assert(p, n.id);
    const k = `${Math.round(p.x / NODE_W)}:${Math.round(p.y / NODE_H)}`;
    assert(!spots.has(k), `overlap at ${n.id}`);
    spots.add(k);
  }
  const d = layout(nodes, g.edges, "depth");
  assertEquals(d.lanes.length, 0);
});

Deno.test("derived links: through hidden nodes only, to the first visible one", () => {
  const f = tiny();
  const a1 = f.a1 as { builds: Record<string, unknown>[] };
  a1.builds.push({ id: "shed", name: "Remise", cost: [{ id: "plank", n: 2 }] });
  const g = buildGraph(f);
  assertEquals(drawLinks(g, new Set(["build:slab", "build:shed"])), [{ from: "build:slab", to: "build:shed", derived: true, via: ["Planche"], common: false, users: 2 }]);
  // with the item shown, the path stops there
  const more = drawLinks(g, new Set(["build:slab", "item:plank", "build:shed"]));
  assertEquals(more.map((l) => `${l.from}>${l.to}:${l.derived}`).sort(), ["build:slab>item:plank:true", "item:plank>build:shed:false"]);
});

Deno.test("derived links on the real rules: merged, no hairball, the data untouched", async () => {
  const g = buildGraph(await realFiles());
  const before = JSON.stringify(g.edges);
  const links = drawLinks(g, visibleIds(g, defaultFilters()));
  assert(links.some((l) => l.derived && !l.common));
  assert(links.filter((l) => !l.common).length < 120, String(links.filter((l) => !l.common).length));
  assertEquals(new Set(links.map((l) => `${l.from}>${l.to}`)).size, links.length);
  assertEquals(JSON.stringify(g.edges), before);
});

Deno.test("default filters: the buildings of age 1 only", async () => {
  const g = buildGraph(await realFiles());
  const shown = [...visibleIds(g, defaultFilters())].map((id) => g.byId.get(id)!);
  assert(shown.length > 5);
  assert(shown.every((n) => n.type === "build" && n.age === 1));
});

const sample = async () => {
  const g = buildGraph(await realFiles());
  const ids = visibleIds(g, { ages: new Set([1, 2]), types: new Set(["build", "item"]) });
  const sim = new Simulation();
  sim.set([...ids].map((id) => ({ id, age: g.byId.get(id)!.age, r: 8 })), drawLinks(g, ids).filter((l) => !l.common));
  sim.alpha = 1;
  return sim;
};
const where = (s: Simulation) => s.nodes.map((n) => [n.x, n.y]);

Deno.test("simulation: settles and sleeps, no NaN, repeatable, pinned nodes stay", async () => {
  const a = await sample(), b = await sample();
  const pinned = a.nodes[0];
  pinned.fx = 123;
  pinned.fy = -45;
  Object.assign(b.nodes[0], { fx: 123, fy: -45 });
  a.settle(1000);
  b.settle(1000);
  assert(!a.awake);
  assert(a.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y)));
  assertEquals(where(a), where(b));
  assertEquals([pinned.x, pinned.y], [123, -45]);
  // almost no two dots on each other
  let touching = 0;
  for (let i = 0; i < a.nodes.length; i++) {
    for (let j = i + 1; j < a.nodes.length; j++) if (Math.hypot(a.nodes[i].x - a.nodes[j].x, a.nodes[i].y - a.nodes[j].y) < 14) touching++;
  }
  assert(touching < 3, String(touching));
});

Deno.test("simulation: new content keeps the nodes in place; dots on one spot part", () => {
  const sim = new Simulation();
  const node = (id: string) => ({ id, age: 1, r: 6 });
  sim.set([node("a"), node("b")], [{ from: "a", to: "b" }]);
  sim.alpha = 1;
  sim.settle();
  const before = [sim.node("a")!.x, sim.node("a")!.y];
  sim.set([node("a"), node("b"), node("c")], [{ from: "a", to: "c" }]);
  assertEquals([sim.node("a")!.x, sim.node("a")!.y], before);
  assert(Math.hypot(sim.node("c")!.x - before[0], sim.node("c")!.y - before[1]) < 40);
  for (const n of sim.nodes) (n.x = 0, n.y = 0);
  sim.heat(1);
  sim.settle();
  assert(sim.nodes.every((n) => Number.isFinite(n.x)));
  assert(Math.hypot(sim.node("a")!.x - sim.node("b")!.x, sim.node("a")!.y - sim.node("b")!.y) > 10);
});

Deno.test("live graph links at rest: one derived link per node, the others on hover; local graph by depth", async () => {
  const g = buildGraph(await realFiles());
  const links = drawLinks(g, visibleIds(g, defaultFilters()), "backbone");
  const rest = links.filter((l) => l.derived && !l.common);
  assertEquals(new Set(rest.map((l) => l.to)).size, rest.length);
  assert(rest.length > 8 && rest.length < 25, String(rest.length));
  const one = neighbourhood(g, "item:rope", 1), two = neighbourhood(g, "item:rope", 2);
  assert(one.size > 5 && two.size > one.size && [...one].every((id) => two.has(id)));
});

Deno.test("map order: left to right by production step, no overlap, stable, no more crossings than by name", async () => {
  const g = buildGraph(await realFiles());
  const every = [...new Set(g.nodes.map((n) => n.age))];
  for (const [ages, types] of [[[1], ["build"]], [[1, 2, 3], ["build"]], [[1, 2, 3], ["build", "item"]], [every, ["build"]]] as const) {
    const ids = visibleIds(g, { ages: new Set(ages), types: new Set(types) });
    const dots = [...ids].map((id) => {
      const n = g.byId.get(id)!;
      return { id, age: n.age, r: 20, type: n.type, name: n.label };
    });
    const links = drawLinks(g, ids).filter((l) => !l.common);
    const { pos, regions } = regionLayout(dots, links, 1.4);
    assertEquals(regionLayout([...dots].reverse(), [...links].reverse(), 1.4).pos, pos);
    const inner = links.filter((l) => g.byId.get(l.from)!.age === g.byId.get(l.to)!.age);
    const next = new Map<string, string[]>();
    for (const l of inner) (next.get(l.from) ?? next.set(l.from, []).get(l.from)!).push(l.to);
    const reaches = (from: string, to: string) => {
      const seen = new Set([from]);
      for (const id of seen) for (const n of next.get(id) ?? []) seen.add(n);
      return seen.has(to);
    };
    let cyclic = 0;
    for (const l of inner) {
      if (reaches(l.to, l.from)) cyclic++;
      else assert(pos.get(l.from)!.x < pos.get(l.to)!.x, `${l.from} > ${l.to}`);
    }
    const orders: Order[] = ["step", "type", "name", "linked"];
    for (const order of orders) {
      const other = regionLayout(dots, links, 1.4, order);
      const at = [...other.pos.values()];
      assertEquals(at.length, dots.length);
      for (let i = 0; i < at.length; i++) {
        for (let j = i + 1; j < at.length; j++) assert(Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) >= 50, order);
      }
      assertEquals(other.regions.map((r) => [r.x, r.y, r.w, r.h]), regions.map((r) => [r.x, r.y, r.w, r.h]));
    }
    const plain = regionLayout(dots, links, 1.4, "step", false).pos;
    assert(crossings(pos, inner) <= crossings(plain, inner));
    console.log(`ages ${ages.join()} ${types.join()}: ${dots.length} dots, ${inner.length} links inside ages (${cyclic} in cycles), crossings ${crossings(pos, inner)}, by name ${crossings(plain, inner)}`);
  }
});

Deno.test("forces: a data link ends shorter than a hidden one; hidden weight 0 changes nothing", () => {
  const run = (links: { from: string; to: string; derived?: boolean }[], hidden = 0.25) => {
    const sim = new Simulation();
    sim.forces.hidden = hidden;
    sim.set(["a", "b"].map((id) => ({ id, age: 1, r: 8 })), links);
    sim.alpha = 1;
    sim.settle(1000);
    return where(sim);
  };
  const length = ([a, b]: number[][]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert(length(run([{ from: "a", to: "b" }])) < length(run([{ from: "a", to: "b", derived: true }])));
  assertEquals(run([{ from: "a", to: "b", derived: true }], 0), run([]));
});

Deno.test("columns wrapped to the screen: everything fits its shape, nothing overlaps", async () => {
  const g = buildGraph(await realFiles());
  const l = layout(g.nodes, g.edges, "lanes", 1.5);
  assert(l.width / l.height < 4 && l.width / l.height > 0.5, `${l.width} x ${l.height}`);
  const spots = [...l.pos.entries()].filter(([id]) => !id.startsWith("age:")).map(([, p]) => `${Math.round(p.x)}:${Math.round(p.y)}`);
  assertEquals(new Set(spots).size, spots.length);
});

Deno.test("issue messages use the names of the data", () => {
  const g = buildGraph(tiny());
  assertEquals(frenchMessage(g, 'item "plank" waits for recipe:plank and "ghost"'), 'item « Planche » waits for recipe « Planche » and "ghost"');
});

/** No two boxes on each other. */
const apart = (boxes: { x: number; y: number; w: number; h: number }[]) =>
  boxes.every((a, i) => boxes.slice(i + 1).every((b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y));

Deno.test("age sections: in order, apart, every dot in its own (map and live graph)", async () => {
  const g = buildGraph(await realFiles());
  const ids = visibleIds(g, { ages: new Set(g.nodes.map((n) => n.age)), types: new Set(["build", "item"]) });
  const dots = [...ids].map((id) => ({ id, age: g.byId.get(id)!.age, r: 8, type: g.byId.get(id)!.type, name: id }));
  const links = drawLinks(g, ids).filter((l) => !l.common);
  const map = regionLayout(dots, links, 1.4);
  const ages = map.regions.map((r) => r.age);
  assertEquals(ages, [...ages].sort((a, b) => a - b));
  // reading order: to the right on a row, else on a lower row
  for (let i = 1; i < map.regions.length; i++) {
    const a = map.regions[i - 1], b = map.regions[i];
    assert(b.y >= a.y + a.h || (b.y === a.y && b.x >= a.x + a.w), `age ${b.age}`);
  }
  assert(apart(map.regions));
  const within = (b: { x: number; y: number; w: number; h: number }, p: { x: number; y: number }) =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;
  for (const d of dots) assert(within(map.regions.find((r) => r.age === d.age)!, map.pos.get(d.id)!), d.id);

  const sim = new Simulation();
  sim.forces.groupByAge = true;
  sim.set(dots, links);
  sim.alpha = 1;
  const held = sim.nodes[0];
  held.fx = 1e6;
  held.fy = 1e6;
  sim.settle(1000);
  assert(apart([...sim.cells.values()]));
  for (const n of sim.nodes) assert(within(sim.cells.get(n.age)!, n), n.id);
});

Deno.test("map names: whole, apart from each other and from the dots, all written at first fit", async () => {
  const g = buildGraph(await realFiles());
  // the drawing area of a 1600x900 window
  const W = 1010, H = 655;
  for (const ages of [[1], [1, 2, 3]]) {
    const ids = visibleIds(g, { ages: new Set(ages), types: new Set(["build"]) });
    const dots = [...ids].map((id) => ({ id, age: g.byId.get(id)!.age, r: 14, type: "build", name: g.byId.get(id)!.label }));
    for (const d of dots) assertEquals(labelLines(d.name).join(" "), d.name);
    const links = drawLinks(g, ids).filter((l) => !l.common);
    const { pos, regions } = regionLayout(dots, links, W / H);
    const zoom = Math.min(W / Math.max(...regions.map((r) => r.x + r.w)), H / Math.max(...regions.map((r) => r.y + r.h)));
    assert(zoom >= ALL_NAMES, `ages ${ages}: zoom ${zoom}`);
    const boxes = dots.flatMap((d) => {
      const p = pos.get(d.id)!;
      return [{ id: d.id, ...labelBox(p.x, p.y, d.r, d.name) }, { id: d.id, x: p.x - d.r, y: p.y - d.r, w: d.r * 2, h: d.r * 2 }];
    });
    for (const a of boxes) {
      for (const b of boxes) {
        if (a.id !== b.id) assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} on ${b.id}`);
      }
    }
  }
});
