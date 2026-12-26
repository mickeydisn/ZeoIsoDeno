/** The app's tech tree is the game's: same places, same frames, same lines, for the real rules files. */
import { assert, assertEquals } from "@std/assert";
import type { PhaseFiles } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText, readRules } from "../../../libs/server/rules/gameRules.ts";
import { layoutTree, placeTree, TREE_SIZES } from "../../../libs/web/gameUi/researchTree.ts";
import { buildGraph } from "../web/model/graph.ts";
import { lineage, rulesOf, tilesFor, treeScene, treeSvg, wrap } from "../web/model/tree.ts";

const files: PhaseFiles = Object.fromEntries(Object.entries(await readRules()).map(([n, t]) => [n, JSON.parse(t)]));
const game = checkRules(JSON.parse(await readGameText())).rules;
const rules = rulesOf(files), scene = treeScene(rules), graph = buildGraph(files);

Deno.test("the app places the tree as the game does", () => {
  const lay = layoutTree(game), at = placeTree(lay, TREE_SIZES);
  assertEquals(scene.tiles.map((t) => [t.id, t.rect, t.frame]), lay.nodes.map((n) => [n.id, at.pos.get(n.id), n.frame]));
  assertEquals(scene.frames, at.frames);
  assertEquals(scene.others, at.others);
  assertEquals(scene.paths, at.paths);
  assertEquals(scene.bands.map(({ label: _, ...b }) => b), at.bands);
});

Deno.test("every research and every plain tile is a node of the graph", () => {
  for (const t of scene.tiles) assert(graph.byId.has(t.ref), t.ref);
  assertEquals(new Set(scene.tiles.filter((t) => !t.build).map((t) => t.id)), new Set(game.unlocks.map((u) => u.id)));
});

Deno.test("what a tile needs and opens; a node that is no tile lights its researches", () => {
  const way = lineage(rules, scene, "paysagistes");
  assert(way.up.has("jardins") && way.up.has("grands_gestes"));
  assertEquals(lineage(rules, scene, "paysagistes", 1).up.has("grands_gestes"), false);
  // the cooking is a choice in the farm's frame: it opens the smoking, not the farm
  const cooking = lineage(rules, scene, "cuisson").down;
  assert(cooking.has("fumage") && !cooking.has("ferme"));
  assert(lineage(rules, scene, "charpente").down.has("maconnerie"));
  assertEquals(tilesFor(scene, graph, "unlock:ferme"), ["ferme"]);
  assert(tilesFor(scene, graph, "build:forge").includes("forge_clous"));
  assert(tilesFor(scene, graph, "item:copper_ore").includes("cuivre"));
});

Deno.test("the drawing has each tile and says the parts of a group", () => {
  const svg = treeSvg(scene, { tile: () => undefined, item: () => undefined });
  assertEquals(svg.match(/class="t-tile/g)?.length, scene.tiles.length);
  for (const word of ["one workshop is enough", "parts are optional", "optional"]) assert(svg.includes(word), word);
  assert(!scene.tiles.some((t) => t.role === "must"), "no frame holds a research its group requires");
  assertEquals(wrap("Le camp d’artisans"), ["Le camp", "d’artisans"]);
});
