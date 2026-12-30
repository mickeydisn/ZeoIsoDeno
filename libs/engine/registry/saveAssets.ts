/**
 * Which assets a saved game uses, and how many times each. Pure.
 *
 * An Iso game world holds them itself: the items of its changed tiles. A game of Iso game 2 holds buildings, ways
 * and people: their pictures are chosen here by the same rules as the game's (buildingPictures.ts for buildings; a
 * test of apps/game-iso2 compares the rest with what the game draws on flat ground). Not counted: what the map grows
 * by itself (nature, towns), goods, vehicles, bridges other than a viaduct's.
 */
import { isTownTotem, totemParts } from "../game/goals/totem.ts";
import { itemAsset } from "../asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "../asset/sheetConfig.ts";
import { haulOf } from "../game/work/herds.ts";
import { citizenTrade } from "../game/people/trades.ts";
import type { GameState, PathTile, Placed, Rules } from "../game/types.ts";
import { openViaducts, viaductParts } from "../game/water/viaduct.ts";
import { buildingPicture, rocketOn } from "../generator/voxelBuilding/placeable/buildingPictures.ts";
import { VIADUCT_FEET, VIADUCT_UP } from "../generator/voxelBuilding/placeable/iso/viaduct.ts";
import type { Iso1Content } from "../saves/format.ts";
import { voxLabel } from "./castLabels.ts";
import { BORDER_PARTS } from "../asset/isoLife/ways/pathBorders.ts";
import { borderLabel } from "./drawnLabels.ts";

/** Label -> times used. */
export type AssetCounts = Map<string, number>;

export const countAsset = (counts: AssetCounts, label: string, n = 1): AssetCounts => counts.set(label, (counts.get(label) ?? 0) + n);

/** The assets placed on the changed tiles of an Iso game world (an item's key: label, direction, `#` recolour). */
export function iso1AssetCounts(content: Iso1Content): AssetCounts {
  const counts: AssetCounts = new Map();
  for (const chunk of content.chunks ?? []) {
    for (const tile of chunk.deltas ?? []) {
      for (const item of (Array.isArray(tile.items) ? tile.items : []) as { t?: string; key?: unknown }[]) {
        if (item?.t === "Asset" && typeof item.key === "string") countAsset(counts, itemAsset(item.key));
      }
    }
  }
  return counts;
}

/**
 * The counts against the sheets. What goes with a used asset is used too: the moving parts of a building, and every
 * gesture of a person or an animal. `missing`: asked for and in no sheet (`optional` ones are only pictures a
 * building may have, its lights or its levels: they are not missing).
 */
export function matchAssets(asked: AssetCounts, groups: readonly TypeAssetGroupConfig[], optional: ReadonlySet<string> = new Set(), kinds: ReadonlyMap<string, number> = new Map()) {
  const images = new Map(groups.flatMap((g) => g.images.map((image) => [image.label, { g, image }] as const)));
  const counts: AssetCounts = new Map(), missing: [string, number][] = [];
  const figures = new Map<TypeAssetGroupConfig, number>();
  for (const [label, n] of asked) {
    const found = images.get(label);
    if (!found) {
      if (!optional.has(label)) missing.push([label, n]);
      continue;
    }
    countAsset(counts, label, n);
    const { anim } = found.image;
    if (anim) { for (const part of [anim.base, ...Array.from({ length: anim.frames }, (_, i) => `${anim.part}_${i}`)]) if (images.has(part)) countAsset(counts, part, n); }
    if (/^life_(man|beast)_/.test(found.g.group)) figures.set(found.g, Math.max(figures.get(found.g) ?? 0, n));
  }
  for (const [start, n] of kinds) for (const label of images.keys()) if (label.startsWith(start)) countAsset(counts, label, n);
  for (const [g, n] of figures) for (const { label } of g.images) if (!counts.has(label)) counts.set(label, n);
  return { counts, missing: missing.sort((a, b) => a[0].localeCompare(b[0])) };
}

export interface Iso2Assets {
  counts: AssetCounts;
  /** Pictures laid over a building, which not every model has. */
  optional: Set<string>;
  /** Ways drawn by pieces of their shape: every label that starts so is counted, once per tile. */
  kinds: Map<string, number>;
}

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const familyOf = (t: PathTile) => t === "rail" ? "rail" : t === "belt" || t === "strap" ? "belt" : "road";

/** The roads and rails on flat ground: the label of each tile by its joins. */
function ways(s: GameState, out: Iso2Assets): void {
  const own = viaductParts(s), built = new Set(s.placed.flatMap((p) => p.cells.map((c) => `${c.x},${c.y}`)));
  const family = (x: number, y: number) => {
    const t = s.paths[`${x},${y}`];
    return t === undefined ? undefined : familyOf(t);
  };
  const joins = (x: number, y: number, of: string) => SIDES.reduce((m, [dx, dy], i) => family(x + dx, y + dy) === of ? m | (1 << i) : m, 0);
  const straight = (m: number) => m === 5 || m === 10;
  const crossing = (x: number, y: number) => {
    const m = joins(x, y, "rail");
    return straight(m) && SIDES.every(([dx, dy], i) => (m & (1 << i)) !== 0 || family(x + dx, y + dy) === "road");
  };
  const wide = (x: number, y: number) =>
    [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([i, j]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => family(x + i + a, y + j + b) === "road"));
  for (const [k, tile] of Object.entries(s.paths)) {
    if (own.has(k) || k in s.bridges) continue;
    const of = familyOf(tile), kind = tile === true ? "planks" : tile, [x, y] = k.split(",").map(Number);
    if (of === "belt") {
      out.kinds.set(`${kind}_`, (out.kinds.get(`${kind}_`) ?? 0) + 1);
    } else if (of === "rail") {
      countAsset(out.counts, crossing(x, y) ? "rail_crossing" : `path_${kind}_${joins(x, y, "rail")}`);
    } else if (wide(x, y)) {
      countAsset(out.counts, `path_${kind}_fill`);
      // the quarters of its border depend on the land: any of them may show, counted once
      for (const label of BORDER_PARTS.map((part) => borderLabel(kind, part))) out.optional.add(label), out.counts.set(label, 1);
    } else {
      let m = joins(x, y, "road"), doors = 0;
      SIDES.forEach(([dx, dy], i) => {
        if (built.has(`${x + dx},${y + dy}`)) doors |= 1 << i;
        else if (family(x + dx, y + dy) === "rail" && crossing(x + dx, y + dy)) m |= 1 << i;
      });
      if (!(m & (m - 1))) m |= doors;
      countAsset(out.counts, `path_${kind}_${m}`);
    }
  }
}

export function iso2AssetCounts(save: Record<string, unknown>, rules: Rules): Iso2Assets {
  const s = { paths: {}, placed: [], citizens: [], bridges: {}, ...save } as unknown as GameState;
  const out: Iso2Assets = { counts: new Map(), optional: new Set(), kinds: new Map() };
  const defs = new Map(rules.builds.map((b) => [b.id, b]));
  for (const p of s.placed) {
    const def = defs.get(p.build);
    if (!def || !p.cells.length) continue;
    if (p.built && p.build === rules.settings.viaduct?.build && p.cells.length === 25) {
      viaduct(s, p, out.counts);
      continue;
    }
    if (isTownTotem(def)) {
      for (const t of totemParts(s, rules, p)) {
        countAsset(out.counts, t.label);
        for (const { label } of t.over) out.optional.add(label), countAsset(out.counts, label);
      }
      continue;
    }
    const xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y);
    const shown = buildingPicture(p, def, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1);
    if (!shown) continue;
    countAsset(out.counts, shown.label);
    for (const { label } of shown.over ?? []) out.optional.add(label), countAsset(out.counts, label);
    const rocket = rocketOn(s, rules, p, def);
    if (rocket) countAsset(out.counts, rocket);
    if (p.built && def.role === "fire") countAsset(out.counts, "fx_fire");
  }
  ways(s, out);
  for (const key of Object.keys(s.canals ?? {})) if (key) out.kinds.set("canal_stone_", (out.kinds.get("canal_stone_") ?? 0) + 1);
  // one gesture names the sheet of a person or of an animal: matchAssets takes the others with it
  for (const z of s.citizens) countAsset(out.counts, voxLabel(`man_${citizenTrade(s, rules, z)}_${z.id % 2 ? "f" : "m"}_stand`));
  for (const p of s.placed) {
    const herd = p.built ? defs.get(p.build)?.herd : undefined;
    if (herd && (p.heads ?? 0) > 0) countAsset(out.counts, `beast_${herd.kind}_stand`, p.heads);
  }
  for (const z of s.citizens) {
    const relay = z.job === null ? undefined : s.placed.find((p) => p.id === z.job);
    if (relay && defs.get(relay.build)?.role === "relay" && haulOf(s, rules, relay.id).load > 1) countAsset(out.counts, "beast_horse_walk");
  }
  return out;
}

/** The finished viaduct: its spans, a stop at its ends, what stands at its foot. */
function viaduct(s: GameState, p: Placed, counts: AssetCounts): void {
  if (!openViaducts(s).some((v) => v.id === p.id)) return;
  for (let k = 0; k < 5; k++) countAsset(counts, `bridge_arches_${k}_up${VIADUCT_UP}`);
  countAsset(counts, "bridge_arches_stop", 2);
  for (const name of Object.keys(VIADUCT_FEET)) countAsset(counts, `viaduct_${name}`);
}
