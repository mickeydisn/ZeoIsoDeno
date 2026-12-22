/**
 * Looks of one layout: `cottage_a`, `cottage_b`, ... are files of their own, with
 * the same graph (phases, links, tile types) and another drawing. This lets the
 * editor show them as one line and save a graph edit in all of them. Pure.
 */
import { DRAWING_KEYS, layoutOf } from "@iso-engine/generator/building/assets/model.ts";
import type { BuildingConfig, TileDef } from "@iso-engine/generator/building/types.ts";

type Obj = Record<string, unknown>;
const LISTS = ["startTileOptions", "listFaceKey"] as const;
/** What a look keeps as its own: its names, and what the Building Asset Editor writes. */
const OWN = ["id", "name", "description", "game", "sizes", "layerTint"];

/** The files by layout, in the order given; a layout with one file is alone in its group. */
export function groupLooks(files: readonly string[]): { layout: string; files: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const f of files) {
    const key = layoutOf(f);
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  return [...groups].map(([layout, files]) => ({ layout, files }));
}

const sorted = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(sorted)
    : v && typeof v === "object"
    ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted((v as Obj)[k])]))
    : v;

/** The graph of a config as text: equal for two looks of the same graph. */
export function graphText(cfg: BuildingConfig): string {
  const out: Obj = { ...cfg };
  for (const k of OWN) delete out[k];
  for (const l of LISTS) {
    out[l] = (cfg[l] ?? []).map((t) =>
      Object.fromEntries(Object.entries(t).filter(([k]) => !(DRAWING_KEYS as readonly string[]).includes(k)))
    );
  }
  return JSON.stringify(sorted(out));
}

/** `look` with the graph of `edited`: its names, sizes, colours and drawings stay its own. */
export function withGraph(look: BuildingConfig, edited: BuildingConfig): BuildingConfig {
  const out = { ...look } as unknown as Obj, from = edited as unknown as Obj;
  for (const k of Object.keys(out)) if (!OWN.includes(k) && !(k in from)) delete out[k];
  for (const k of Object.keys(from)) if (!OWN.includes(k)) out[k] = structuredClone(from[k]);
  for (const l of LISTS) {
    const mine = look[l] ?? [], names = new Set((edited[l] ?? []).map((t) => t.name));
    out[l] = (edited[l] ?? []).map((t, i) => {
      // A tile type renamed in place: the one at the same index, whose name is gone.
      const old = mine.find((m) => m.name === t.name) ??
        (mine[i] && !names.has(mine[i].name) ? mine[i] : undefined);
      const tile = structuredClone(t) as unknown as Obj;
      for (const k of DRAWING_KEYS) {
        delete tile[k];
        if (old?.[k] !== undefined) tile[k] = structuredClone(old[k]);
      }
      tile.variants ??= [];
      return tile as unknown as TileDef;
    });
  }
  return out as unknown as BuildingConfig;
}
