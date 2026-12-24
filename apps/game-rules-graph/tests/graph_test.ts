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
