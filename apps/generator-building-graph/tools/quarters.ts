/**
 * The graphs of the growing quarters laid out by grow/research.ts, written from the code that says their kinds:
 * iso-config/generator-building-graph/grow_{farm2,harvest,home1-6,craft1-6,research1-5,store1-5}.json.
 *
 *   deno run --allow-read --allow-write=./iso-config ./apps/generator-building-graph/tools/quarters.ts          what differs (exit code 1)
 *   deno run --allow-read --allow-write=./iso-config ./apps/generator-building-graph/tools/quarters.ts --write  writes them
 */
import { BUILDING_GRAPH_DIR } from "@iso-engine/config/paths.ts";
import { checkGraph, formatGraph } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingGraph } from "@iso-engine/generator/building/assemble/types.ts";
import { craft1Graph } from "@iso-engine/generator/building/grow/families/crafts1Graph.ts";
import { craft2Graph } from "@iso-engine/generator/building/grow/families/crafts2Graph.ts";
import { craft3Graph } from "@iso-engine/generator/building/grow/families/crafts3Graph.ts";
import { craft5Graph } from "@iso-engine/generator/building/grow/families/crafts5Graph.ts";
import { craftGraph } from "@iso-engine/generator/building/grow/families/craftsGraph.ts";
import { farm2Graph } from "@iso-engine/generator/building/grow/families/farm2Graph.ts";
import { harvest1Graph } from "@iso-engine/generator/building/grow/families/harvest1Graph.ts";
import { home5Graph } from "@iso-engine/generator/building/grow/families/homes5Graph.ts";
import { HOME_AGES, homeGraph } from "@iso-engine/generator/building/grow/families/homesGraph.ts";
import { mine2Graph } from "@iso-engine/generator/building/grow/families/mine2Graph.ts";
import { quarterGraph, QUARTERS } from "@iso-engine/generator/building/grow/families/quarters6Graph.ts";
import { researchGraph } from "@iso-engine/generator/building/grow/families/researchGraph.ts";
import { storeGraph } from "@iso-engine/generator/building/grow/families/storeGraph.ts";

const ROOT = new URL("../../../", import.meta.url), write = Deno.args.includes("--write");
const graphs: Record<string, BuildingGraph> = {
  ...Object.fromEntries(HOME_AGES.map((age) => [`grow_home${age}`, homeGraph(age)])),
  ...Object.fromEntries(([1, 2, 3, 4] as const).map((age) => [`grow_research${age}`, researchGraph(age)])),
  grow_home5: home5Graph(),
  grow_harvest: harvest1Graph(),
  grow_farm2: farm2Graph(),
  grow_mine2: mine2Graph(),
  grow_craft1: craft1Graph(),
  ...Object.fromEntries(([1, 2, 3, 4] as const).map((age) => [`grow_store${age}`, storeGraph(age)])),
  grow_craft2: craft2Graph(),
  grow_craft3: craft3Graph(),
  grow_craft4: craftGraph(),
  grow_craft5: craft5Graph(),
  ...Object.fromEntries(Object.keys(QUARTERS).map((id) => [id, quarterGraph(id)])),
};
const read = (file: URL): string | null => {
  try {
    return Deno.readTextFileSync(file);
  } catch {
    return null;
  }
};
let differ = 0;
for (const [id, graph] of Object.entries(graphs)) {
  const file = new URL(`${BUILDING_GRAPH_DIR}/${id}.json`, ROOT), text = formatGraph(checkGraph(graph).conf), same = read(file) === text;
  if (!same && write) Deno.writeTextFileSync(file, text);
  if (!same) differ++;
  console.log(`${same ? "same  " : write ? "wrote " : "differs"} ${id}`);
}
Deno.exit(differ && !write ? 1 : 0);
