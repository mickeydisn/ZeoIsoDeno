/**
 * What the biomes of the cards need: the maps and the plants read (reads only), their tiles counted in a
 * worker and the count kept in the browser, then each rule answered once (libs/engine/registry/harvestBiomes.ts).
 */
import { MAP_FILES, type MapConf } from "../../../libs/engine/generator/map/types.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import type { PlantFiles } from "../../../libs/engine/generator/map/plants.ts";
import { harvestPlaces, type HarvestPlaces, type Samplings, sheetLabels, type World, worldsOf } from "../../../libs/engine/registry/harvestBiomes.ts";
import { mergePhases, type PhaseFiles } from "../../../libs/engine/game/phases.ts";
import type { HarvestRule, Rules } from "../../../libs/engine/game/types.ts";
import type { Places } from "./model/biomes.ts";

/** The file texts of each map config. */
export type MapTexts = Record<string, Partial<Record<typeof MAP_FILES[number], string>>>;

export interface WorldsInput {
  planets: Rules["planets"];
  maps: MapTexts;
  at?: Samplings;
}

export function worldsFrom({ planets, maps, at }: WorldsInput): World[] {
  const confs: Record<string, MapConf> = Object.fromEntries(Object.entries(maps).map(([name, texts]) => [name, parseMapFiles(texts).conf]));
  return worldsOf({ planets }, confs, at);
}

const rulesOf = (files: PhaseFiles) => mergePhases(files).value as unknown as Rules;

export function placesOf(files: PhaseFiles, worlds: World[], plants: PlantFiles): Places {
  const rules = rulesOf(files), labels = sheetLabels(plants), known = new Map<HarvestRule, HarvestPlaces>();
  return {
    worlds,
    rule: (sheet, label) => rules.harvest.find((h) => h.sheet === sheet && h.label === label),
    of: (rule) => known.get(rule) ?? known.set(rule, harvestPlaces(rules, rule, worlds, labels)).get(rule)!,
  };
}

async function read<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/** A new number when the way of counting changes: an old count is not read. */
const KEPT = "game-rules-graph.worlds.v2";

/** JSON that keeps the Maps and Sets of a count (`$map`: a world has a `map` of its own, the name). */
export const pack = (_: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
export const unpack = (_: string, v: unknown) => {
  const o = v as { $map?: [unknown, unknown][]; $set?: unknown[] } | null;
  return o?.$map ? new Map(o.$map) : o?.$set ? new Set(o.$set) : v;
};

function hashOf(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}:${h >>> 0}`;
}

/** The count of these maps: the one kept, else made in the worker. */
function counted(input: WorldsInput): Promise<World[]> {
  const of = hashOf(JSON.stringify(input));
  try {
    const kept = JSON.parse(localStorage.getItem(KEPT) ?? "null", unpack);
    if (kept?.of === of) return Promise.resolve(kept.worlds);
  } catch { /* a broken entry: counted again */ }
  return new Promise((ok, no) => {
    const worker = new Worker(new URL("./placesWorker.ts", import.meta.url), { type: "module" });
    worker.onerror = (e) => (worker.terminate(), no(new Error(e.message || "the counting worker failed")));
    worker.onmessage = (e: MessageEvent<World[]>) => {
      worker.terminate();
      try {
        localStorage.setItem(KEPT, JSON.stringify({ of, worlds: e.data }, pack));
      } catch { /* no room: counted again next time */ }
      ok(e.data);
    };
    worker.postMessage(input);
  });
}

export async function loadPlaces(files: PhaseFiles): Promise<Places> {
  const [state, plants] = await Promise.all([
    read<{ configs: MapTexts }>("/generator-map/api/state"),
    read<PlantFiles>("/asset-voxel-env/api/state"),
  ]);
  const planets = rulesOf(files).planets ?? [];
  const used = ["bois-vallee", ...planets.map((p) => p.map)];
  const maps = Object.fromEntries(Object.entries(state.configs).filter(([name]) => used.includes(name)));
  return placesOf(files, await counted({ planets, maps }), plants);
}
