/**
 * The tech tree graph, built from the real rules (iso-config/game-rules, read only) and from
 * small hand-made files; the layout.
 *
 *   deno test -A apps/game-rules-graph/tests/graph_test.ts
 */
import { categoryOf, growBlock, GROWING } from "../web/model/growing.ts";
import type { GraphNode } from "../web/model/graph.ts";
import { assert, assertEquals } from "@std/assert";
import type { PhaseFiles } from "@iso-engine/game/phases.ts";
import { assetsOf, type SheetConf } from "../web/model/assets.ts";
import { buildCard, type Card } from "../web/model/card.ts";
import { readRules } from "../../../libs/server/rules/gameRules.ts";
import { buildGraph, countBy, reach } from "../web/model/graph.ts";
import { layout, NODE_H, NODE_W } from "../web/model/layout.ts";
import { drawLinks } from "../web/model/derived.ts";
import { defaultFilters, neighbourhood, visibleIds } from "../web/model/filters.ts";
import { Simulation } from "../web/model/sim.ts";
import { crossings, type Order, regionLayout } from "../web/model/regions.ts";
import { ALL_NAMES, labelBox, labelLines } from "../web/model/labels.ts";
import { noProblemText, shownIssues, warningCount } from "../web/model/issues.ts";
import { frenchMessage } from "../web/model/names.ts";

const realFiles = async (): Promise<PhaseFiles> =>
  Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));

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
  assertEquals(g.order.length, 8);
  assertEquals(new Set(g.nodes.map((n) => n.age)).size >= 8, true);
  assert(types.item > 100 && types.recipe > 40 && types.build > 100 && types.unlock > 50, JSON.stringify(types));
  const kinds = countBy(g.edges, (e) => e.kind);
  assert(kinds.input > 50 && kinds.output > 50 && kinds.unlocks > 50 && kinds.requires > 30, JSON.stringify(kinds));
  assertEquals(g.dangling, []);
  // every edge joins two nodes
  for (const e of g.edges) assert(g.byId.has(e.from) && g.byId.has(e.to), e.id);
});

Deno.test("layout: ages left to right, inputs left of what they make, no overlap", async () => {
  const g = buildGraph(await realFiles());
  const nodes = g.nodes.filter((n) => ["age", "item", "recipe", "build", "unlock"].includes(n.type));
  const ids = new Set(nodes.map((n) => n.id));
  const l = layout(nodes, g.edges.filter((e) => ids.has(e.from) && ids.has(e.to)), "lanes");
  assert(l.lanes.length >= 8); // the eight ages (and the capsule, age 99: never built)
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

// ---------- the read-only card ----------

const cardSource = async () => {
  const files = await realFiles();
  const root = new URL("../../../iso-config/", import.meta.url);
  const confs: SheetConf[] = [];
  for await (const f of Deno.readDir(new URL("asset-manager/", root))) {
    if (f.name.endsWith(".json")) confs.push(JSON.parse(await Deno.readTextFile(new URL(`asset-manager/${f.name}`, root))));
  }
  return { graph: buildGraph(files), files, assets: assetsOf(confs.filter((c) => Array.isArray(c.images))) };
};
const section = (c: Card, title: string) => c.sections.find((s) => s.title === title);
const ids = (rows: { id?: string }[] = []) => rows.map((r) => r.id);
const fact = (c: Card, label: string) => c.facts.find((f) => f.label === label)?.value;
const hrefs = (c: Card) => c.links.map((l) => l.href);

Deno.test("card of an item: where it comes from, what uses it, its links", async () => {
  const c = buildCard(await cardSource(), "item:plank")!;
  // made in workshops, drawn like recipes
  assert(section(c, "Produced by buildings")!.flows!.every((f) => f.outputs.some((o) => o.id === "item:plank") && f.inputs.length));
  assertEquals([c.title, c.typeLabel, c.picture.kind], ["Planche", "Item", "item"]);
  assert(fact(c, "Stack")!.endsWith("per bag slot"));
  const rope = buildCard(await cardSource(), "item:rope")!;
  assert(section(rope, "Made by recipes")!.flows!.some((f) => f.outputs.some((o) => o.id === "item:rope") && f.inputs.length && f.at));
  assert(section(c, "Needed to build")!.rows!.length > 0);
  assert(section(c, "Used in recipes")!.flows!.length > 0);
  assert(hrefs(c)[0].match(/^\/game-rules\/#age\d\w+\/items\/plank$/), hrefs(c)[0]);
  assert(hrefs(c).includes("/asset-manager/#life/life_icons.png@icon_plank"), hrefs(c).join());
});

Deno.test("card of a recipe: inputs, output, where and after which research", async () => {
  const src = await cardSource();
  const c = buildCard(src, "recipe:rope")!;
  assertEquals(c.flow!.inputs.map((r) => [r.id, r.amount]), [["item:fiber", "×3"]]);
  assertEquals(ids(c.flow!.outputs), ["item:rope"]);
  assertEquals([c.flow!.at!.name, c.flow!.seconds], ["By hand", 3]);
  assertEquals(section(c, "Inputs"), undefined);
  const locked = src.graph.nodes.find((n) => n.type === "recipe" && n.entry.needs)!;
  assertEquals(buildCard(src, locked.id)!.flow!.needs!.id, `unlock:${locked.entry.needs}`);
});

Deno.test("card of a building: cost, what it gathers or makes, its models", async () => {
  const src = await cardSource();
  const c = buildCard(src, "build:gatherer")!;
  assertEquals(c.picture.kind, "build");
  assert(section(c, "Gathers")!.rows!.some((r) => r.id === "item:wood" && r.amount === undefined && r.note!.endsWith("/min")));
  assert(section(c, "Building cost")!.rows!.length > 0);
  assert(fact(c, "Needs nearby")!.includes("tiles"));
  assert(hrefs(c).includes("/asset-voxel-building/#poste_cueilleur"));
  assert(hrefs(c).includes("/asset-manager/#voxel-single/Single_poste_cueilleur.png"), hrefs(c).join());
  const table = buildCard(src, "build:slab")!;
  assert(section(table, "Recipes made here")!.flows!.length > 0);
  const monument = src.graph.nodes.find((n) => n.type === "build" && n.entry.stages)!;
  assert(buildCard(src, monument.id)!.sections.some((s) => s.title.startsWith("Stage 1: ")));
});

Deno.test("card of a technology and of an objective", async () => {
  const src = await cardSource();
  const next = src.graph.nodes.find((n) => n.type === "unlock" && Array.isArray(n.entry.needs) && (n.entry.effects as { builds?: string[] }).builds?.length)!;
  const c = buildCard(src, next.id)!;
  assert(c.description);
  assert(section(c, "Research cost")!.rows!.length && section(c, "Prerequisites")!.rows!.length && section(c, "Unlocks buildings")!.rows!.length);
  const before = (next.entry.needs as string[])[0];
  assert(ids(section(buildCard(src, `unlock:${before}`)!, "Leads to")!.rows).includes(next.id));

  const o = buildCard(src, "objective:m_wood")!;
  assertEquals(o.title, "Objective m_wood");
  assert(o.description && /^[A-Z][a-z]+ /.test(fact(o, "Condition")!), fact(o, "Condition"));
  assert(section(o, "Previous objective")!.rows!.length && section(o, "Next objective")!.rows!.length);
});

Deno.test("card of every node: no error, no raw value, related ids exist, links resolve", async () => {
  const src = await cardSource();
  const json = async (path: string) => JSON.parse(await Deno.readTextFile(new URL(`../../../iso-config/${path}`, import.meta.url)));
  const rows = new Map<string, string[]>();
  for (const s of ["VoxTree", "VoxRock", "VoxFlower"]) rows.set(s, (await json(`asset-voxel-env/sheets/${s}.json`)).rows.map((r: { label: string }) => r.label));
  const seen = new Set<string>();
  for (const n of src.graph.nodes) {
    const c = buildCard(src, n.id)!;
    const text = JSON.stringify(c);
    assert(!/undefined|NaN|\[object|(?<!"most)":null|\{\\"/.test(text), `${n.id}: ${text}`);
    const flows = [c.flow, ...c.sections.flatMap((s) => s.flows ?? [])].filter((f) => !!f);
    const rels = [...c.sections.flatMap((s) => s.rows ?? []), ...flows.flatMap((f) => [...f.inputs, ...f.outputs, f.at, f.needs].filter((r) => !!r))];
    for (const r of rels) assert((!r.id || src.graph.byId.has(r.id)) && r.note !== "missing", `${n.id} -> ${r.name}`);
    assert(c.links.length && c.links[0].app === "Game Rules", n.id);
    for (const f of c.facts) assert(!f.value.includes("no words"), `${n.id}: ${f.label}`);
    for (const l of c.links) {
      const env = l.href.match(/^\/asset-voxel-env\/#sheet\/(\w+)\/(.+)$/);
      if (env) assert(rows.get(env[1])!.includes(decodeURIComponent(env[2])), `${n.id}: ${l.href}`);
      const map = l.href.match(/^\/generator-map\/#(.+)$/);
      if (map) await Deno.stat(new URL(`../../../iso-config/generator-map/${map[1]}`, import.meta.url));
    }
    seen.add(n.type);
  }
  assertEquals(seen.size, 13); // no "part" node: the capsule has no piece to find any more
  assertEquals(buildCard(src, "item:nothing"), null);
});

Deno.test("columns: after the tech tree in the selector, one hidden link per box at rest, nothing to edit", async () => {
  const page = await Deno.readTextFile(new URL("../web/index.html", import.meta.url));
  assert(page.includes('<select id="mode" title="View"><option value="tree">Tech tree</option><option value="columns">'));
  assertEquals([...page.matchAll(/<(textarea|input type="(text|number)")/g)], []);
  const g = buildGraph(await realFiles());
  const rest = drawLinks(g, visibleIds(g, defaultFilters()), "backbone").filter((l) => l.derived && !l.common);
  assertEquals(new Set(rest.map((l) => l.to)).size, rest.length);
});

/** The columns as the page lays them out: the filters' nodes, and `shown` put in for a moment. */
const columnsOf = (g: ReturnType<typeof buildGraph>, own: Set<string>, shown: string[] = [], aspect = 1.55) => {
  const ids = new Set([...own, ...shown]), late = new Set(shown);
  const links = drawLinks(g, ids, "backbone");
  const all = late.size ? [...drawLinks(g, own, "backbone"), ...links.filter((l) => late.has(l.from) || late.has(l.to))] : links;
  const edges = all.map((l, i) => ({ id: String(i), from: l.from, to: l.to, kind: "link", field: -1, owner: l.to }));
  return { links, ...layout(g.nodes.filter((n) => ids.has(n.id)), edges, "lanes", aspect, late) };
};
const columnSets = (g: ReturnType<typeof buildGraph>) =>
  ([[[1], ["build"]], [[1, 2, 3], ["build"]], [[1, 2, 3], ["build", "item", "recipe", "unlock"]]] as const).map(([ages, types]) =>
    visibleIds(g, { ages: new Set(ages), types: new Set(types) }));

/** Every drawn link inside an age goes to a later column, unless it closes a cycle. */
const forward = (g: ReturnType<typeof buildGraph>, l: ReturnType<typeof columnsOf>) => {
  const inner = l.links.filter((x) => g.byId.get(x.from)!.age === g.byId.get(x.to)!.age);
  const next = new Map<string, string[]>();
  for (const x of inner) (next.get(x.from) ?? next.set(x.from, []).get(x.from)!).push(x.to);
  for (const x of inner) {
    if (l.pos.get(x.from)!.x < l.pos.get(x.to)!.x) continue;
    const seen = new Set([x.to]);
    for (const id of seen) for (const n of next.get(id) ?? []) seen.add(n);
    assert(seen.has(x.from), `backward: ${x.from} > ${x.to}`);
  }
};

Deno.test("columns: the steps of an age stay on one row, and links go forward (ages 1-3)", async () => {
  const g = buildGraph(await realFiles());
  for (const own of columnSets(g)) {
    for (const aspect of [1.55, 1.2, 0.8]) {
      const l = columnsOf(g, own, [], aspect);
      for (const band of l.lanes) {
        const at = [...own].filter((id) => g.byId.get(id)!.age === band.age).map((id) => l.pos.get(id)!);
        // every column starts at the top of its band: none goes on under another
        const top = Math.min(...at.map((p) => p.y));
        for (const x of new Set(at.map((p) => p.x))) assertEquals(Math.min(...at.filter((p) => p.x === x).map((p) => p.y)), top);
      }
      forward(g, l);
    }
  }
});

Deno.test("columns: a node shown for a moment moves no other (ages 1-3)", async () => {
  const g = buildGraph(await realFiles());
  for (const own of columnSets(g)) {
    const before = columnsOf(g, own);
    const hidden = ["recipe:rope", "item:plank", "unlock:hotte", "objective:m_wood", "item:wood", "planet:lune"].filter((id) => !own.has(id));
    for (const id of hidden) {
      const after = columnsOf(g, own, [id]);
      for (const age of new Set([...own].map((i) => g.byId.get(i)!.age))) {
        const ids = [...own].filter((i) => g.byId.get(i)!.age === age);
        const column = (l: typeof after) => {
          const xs = [...new Set(ids.map((i) => l.pos.get(i)!.x))].sort((a, b) => a - b);
          const top = Math.min(...ids.map((i) => l.pos.get(i)!.y));
          return ids.map((i) => [i, xs.indexOf(l.pos.get(i)!.x), l.pos.get(i)!.y - top]);
        };
        assertEquals(column(after), column(before), `${id}, age ${age}`);
      }
      assert(after.pos.has(id), id);
      forward(g, after);
    }
  }
});

Deno.test("warnings are hidden until asked for; errors and what follows from them always show", () => {
  const i = (code: string, severity: "error" | "warning" | "info", refs: string[], causedBy?: string[]) => ({ code, severity, refs, causedBy });
  const all = [i("e", "error", ["a"]), i("w", "warning", ["b"]), i("n", "info", ["c"]), i("fromE", "warning", ["d"], ["a"]), i("fromW", "warning", ["f"], ["b"])];
  assertEquals(shownIssues(all, false).map((x) => x.code), ["e", "fromE"]);
  assertEquals(shownIssues(all, true), all);
  assertEquals(warningCount(all), 1);
  assertEquals(noProblemText(false, 10), "No errors. Turn on Warnings to see 10 warnings.");
  assertEquals(noProblemText(true, 0), "No problems in the tree.");
});

Deno.test("growing buildings: a category of their own, one kit row per part, missing ones said", () => {
  const entry = { grows: { config: "c", max: 4, reach: 3, tiers: [{ upTo: 4, most: { yard: 2 } }], kinds: [
    { id: "yard", name: "Yard", target: "FP", cost: [{ id: "wood", n: 1 }] },
    { id: "lost", name: "Lost", target: "nope", cost: [] },
  ] } };
  const node = { id: "build:g", type: "build", key: "g", age: 1, label: "G", entry } as unknown as GraphNode;
  assertEquals(categoryOf(node), GROWING);
  const recipes = { c: { graph: "gr", layers: { FP: { kit3d: { kit: "yardkit" } }, F: { kit3d: { kit: "rails", colors: "timber" } } } } };
  const block = growBlock(node, recipes, (sheet) => sheet === "3d-yardkit", (id) => id)!;
  assertEquals(block.rows.map((r) => [r.kit, r.sheet, r.missing]), [["yardkit", "3d-yardkit", undefined], [undefined, undefined, "layer not in the config"]]);
  assertEquals(block.rows[0].limits, [{ upTo: 4, most: 2 }]);
  assertEquals(block.others.map((r) => [r.layer, r.missing]), [["F", "no pictures (3d-rails-timber)"]]);
  assertEquals(growBlock(node, {}, () => true, (id) => id)!.missing, 'no building config "c"');
});
