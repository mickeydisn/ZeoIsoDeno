/**
 * The graphs of the growing quarters laid out by grow/research.ts, written from the files that say their kinds
 * (grow/quarters/): iso-config/generator-building-graph/grow_*.json.
 *
 *   deno run --allow-read --allow-write=./iso-config ./apps/generator-building-graph/tools/quarters.ts          what differs (exit code 1)
 *   deno run --allow-read --allow-write=./iso-config ./apps/generator-building-graph/tools/quarters.ts --write  writes them
 */
import { BUILDING_GRAPH_DIR } from "@iso-engine/config/paths.ts";
import { checkGraph, formatGraph } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingGraph } from "@iso-engine/generator/building/assemble/types.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { quarterGraph } from "@iso-engine/generator/building/grow/quarters/siteGraph.ts";

const ROOT = new URL("../../../", import.meta.url), write = Deno.args.includes("--write");
const graphs: Record<string, BuildingGraph> = Object.fromEntries(Object.entries(QUARTERS).map(([id, { site, age }]) => [site.ages[age].graph ?? id, quarterGraph(id)]));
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
