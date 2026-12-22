/**
 * Places a building on the shared map: runs the solver with the map's frise
 * tiles as blocked cells, and turns every placed cell into tile actions.
 * The caller applies the actions (`MapActions.doActions`), so the game, the
 * City editor and the Building editor draw the same result.
 */
import type { MapStore } from "../../map/store.ts";
import type { MapActions } from "../../map/actions/mapActions.ts";
import type { MapAction } from "../../map/actions/actions/registry.ts";
import type { BuildingConfig, ClosePhase, GrowPhase, TileAsset, TileDef } from "./types.ts";
import {
  type GenerateOptions,
  type GenerationResult,
  type GenerationSuccess,
  generateLayout,
  type StartTileChoice,
} from "./generate/generator.ts";
import { edgeTypeOf, tileLayer } from "./config/model.ts";
import { pickVariantIndex } from "./assets/pick.ts";
import { combineSufix } from "../../asset/sufix.ts";

/** The mark a building leaves on a tile (`tile.building`): what the debug panel shows. */
export class BuildingMark {
  constructor(
    readonly type: string,
    readonly face: (string | null)[],
    readonly building: unknown,
    /** The tile type (its name) and the variant it drew (-1: none). */
    readonly tile: string = "",
    readonly variant: number = -1,
  ) {}

  toJsonInfo() {
    return {
      possibleFace: [this.face],
      isFaceConfigured: true,
      isFaceConfiguredType: this.type,
      tile: this.tile,
      variant: this.variant,
      computePosibleFace: [this.face],
      score: 0,
      building: this.building,
    };
  }
}

/** A tile the building covers. */
export interface PlacedCell {
  x: number;
  y: number;
  type: string;
  face: (string | null)[];
  /** The tile type (its `name`, "" when unnamed). */
  tile: string;
  /** The variant the cell drew (index in the tile's `variants`), -1 when none. */
  variant: number;
}

export type PlaceResult =
  | { ok: true; actions: MapAction[]; cells: PlacedCell[]; building: { x: number; y: number; config: string } }
  | { ok: false; error: string };

const ATTEMPTS = 5;
/** Extra seeds when a building grows with no house, even with no `retryUnresolved`. */
const HOUSE_RETRIES = 8;
/**
 * The asset directions in the order a tile turns: the sheet's column order (ASSET_DIRS_4),
 * counter-clockwise on screen, as the faces turn (`expandRotations`: N -> E -> S -> W, on
 * screen bottom-right -> top-right -> top-left -> bottom-left). Each picture is named by
 * where the asset points: a corner fence `_NE` closes the right corner, `_NW` the top one.
 */
const DIRECTIONS = ["_NE", "_NW", "_SW", "_SE"];

type Keyed = { key?: string; keyR?: number; sufix?: string; h?: number; off?: { x: number; y: number } };

/** The direction suffix of index `dir` (0 NE, 1 NW, 2 SW, 3 SE). */
export const directionOf = (dir: number): string => DIRECTIONS[((dir % 4) + 4) % 4];

/** The direction index an asset with `keyR` shows on its tile turned `r` quarter turns. */
export const directionAt = (keyR: number, r: number): number => (((keyR + r) % 4) + 4) % 4;

/** The `keyR` that shows direction `dir` on the tile turned `r` (the other turns follow). */
export const keyRFor = (dir: number, r: number): number => (((dir - r) % 4) + 4) % 4;

/** An offset (tile units) turned `r` quarter turns with its tile: N (0, -1) -> E (1, 0). */
export function rotateOff(off: { x: number; y: number }, r: number): { x: number; y: number } {
  let { x, y } = off;
  for (let i = 0; i < ((r % 4) + 4) % 4; i++) [x, y] = [-y, x];
  return { x: x + 0, y: y + 0 };
}

/**
 * An asset / function key turned for quarter turn `r` of its tile: `keyR` is the picture
 * shown at r0 (0 NE, 1 NW, 2 SW, 3 SE), each turn takes the next one; the sufix
 * appended, the offset turned with the tile. Shared with the Building Asset Editor's previews.
 */
export function rotated<T extends Keyed>(item: T, r: number): T {
  const out = { ...item };
  if (!out.key) return out;
  out.key = out.key + directionOf(directionAt(out.keyR || 0, r)) + (out.sufix || "");
  if (out.off) out.off = rotateOff(out.off, r);
  return out;
}

/** `assets` with the colour of their layer (`layerTint`) over their own sufix. */
export function tintedAssets(assets: readonly TileAsset[], tint: string | undefined): TileAsset[] {
  if (!tint) return [...assets];
  return assets.map((a) => {
    const sufix = combineSufix(a.sufix, tint);
    const out = { ...a };
    if (sufix) out.sufix = sufix;
    else delete out.sufix;
    return out;
  });
}

/** The layer colour of tile `def` in `cfg` (start tiles: layer "start"). */
export const layerTintOf = (cfg: Pick<BuildingConfig, "layerTint">, def: TileDef): string | undefined =>
  cfg.layerTint?.[def.layer ?? "start"] || undefined;

/** The actions that draw one tile of the building, in the rotation `r`, with its picked assets. */
function drawTile(x: number, y: number, def: TileDef, r: number, lvl: number, assets: readonly TileAsset[]): MapAction[] {
  const out: MapAction[] = [];
  const act = (conf: Record<string, unknown>) => out.push({ ...conf, x, y } as unknown as MapAction);
  const functions = ((def.functions ?? []) as Keyed[]).map((f) => rotated(f, r));

  if (def.rgbT) act({ func: "colorSquare", size: 1, color: def.rgbT });
  if (def.rgb) act({ func: "colorSquare", size: 1, color: def.rgb });
  for (const f of functions) act(f as Record<string, unknown>);

  if (def.empty) act({ func: "clearItem" });
  if (assets.length) {
    act({ func: "clearItem" });
    for (const a of assets.map((a) => rotated(a, r))) {
      if (a.key) act({ func: "itemAddKey", assetKey: a.key, h: a.h ?? 0, off: a.off });
    }
  }
  if (lvl) act({ func: "lvlSet", lvl });
  if (!def.allowMove) act({ func: "setBlocked", isBlock: true });
  if (def.isFrise) act({ func: "setFrise", isFrise: true });
  return out;
}

/**
 * The config grown `grow` steps in all: its grow phases share them in their own ratio
 * (a phase of 0 stays 0; none above 0: the first one takes them all). `close`: the
 * steps of the first close phase (omitted: the config's).
 */
export function withSteps(cfg: BuildingConfig, grow: number, close?: number): BuildingConfig {
  const phases = structuredClone(cfg.phases);
  const grows = phases.filter((p): p is GrowPhase => p.kind === "grow");
  const total = grows.reduce((n, p) => n + p.count, 0);
  if (grows.length && total <= 0) grows[0].count = grow;
  else if (total > 0) {
    // Largest remainders: the counts add up to `grow` exactly.
    const exact = grows.map((p) => (p.count * grow) / total);
    const counts = exact.map(Math.floor);
    let left = Math.round(grow) - counts.reduce((a, b) => a + b, 0);
    const order = exact.map((e, i) => [e - counts[i], i] as const).sort((a, b) => b[0] - a[0]);
    for (const [, i] of order) {
      if (left <= 0) break;
      if (grows[i].count > 0) {
        counts[i]++;
        left--;
      }
    }
    grows.forEach((p, i) => (p.count = counts[i]));
  }
  const firstClose = phases.find((p): p is ClosePhase => p.kind === "close");
  if (firstClose && close !== undefined) firstClose.maxSteps = close;
  return { ...cfg, phases };
}

/** The building's main layer (its house): the target of the first grow phase that has steps. */
export function mainLayer(cfg: BuildingConfig): string | null {
  const first = cfg.phases.find((p): p is GrowPhase => p.kind === "grow" && p.count > 0 && !!p.target);
  return first?.target ?? null;
}

/** A tile with a side that opens outside (`outD`): a door, or a tunnel dock. */
const opens = (t: TileDef) => t.face.some((label) => label !== null && edgeTypeOf(label).startsWith("outD"));

/** True when `result` has a tile of `layer` that passes `test` (the close phase may remove them). */
function hasTile(result: GenerationSuccess, layer: string, test: (t: TileDef) => boolean = () => true): boolean {
  for (const c of result.cells.values()) {
    const t = c.configured && !c.cleaned && !c.blocked ? c.conf?.t : null;
    if (t && tileLayer(t) === layer && test(t)) return true;
  }
  return false;
}

/** How good the house of `result` is: 0 none, 1 a house, 2 with a door (or no door tile to grow). */
function houseScore(cfg: BuildingConfig, result: GenerationSuccess): number {
  const main = mainLayer(cfg);
  if (main === null) return 2;
  if (!hasTile(result, main)) return 0;
  const doors = cfg.listFaceKey.some((t) => t.weight > 0 && tileLayer(t) === main && opens(t));
  return !doors || hasTile(result, main, opens) ? 2 : 1;
}

/**
 * Generates with seeds base, base + 1...: the first one that works, up to `attempts` (the start
 * tile may not fit next to a road: other seeds give other start rotations). Then more seeds while
 * the building has no house or no door (HOUSE_RETRIES) or has unresolved cells
 * (`cfg.retryUnresolved`), keeping the best one: the house first, then the fewest unresolved cells.
 */
export function generateWithRetries(
  cfg: BuildingConfig,
  opts: Omit<GenerateOptions, "seed">,
  baseSeed: number,
  attempts = 1,
): { result: GenerationResult; seed: number } {
  let result: GenerationResult = { ok: false, error: "no attempt" };
  let seed = baseSeed, n = 0;
  for (; n < attempts && !result.ok; n++) {
    seed = baseSeed + n;
    result = generateLayout(cfg, { ...opts, seed });
  }
  if (!result.ok) return { result, seed };

  const unresolvedRetries = Math.max(0, Math.floor(cfg.retryUnresolved ?? 0));
  const houseRetries = Math.max(HOUSE_RETRIES, unresolvedRetries);
  let score = houseScore(cfg, result);
  for (let retry = 0; retry < houseRetries; retry++) {
    const unresolved: boolean = result.totals.unresolved > 0 && retry < unresolvedRetries;
    if (score === 2 && !unresolved) break;
    const s = baseSeed + n++;
    const r = generateLayout(cfg, { ...opts, seed: s });
    if (!r.ok) continue;
    const better = houseScore(cfg, r);
    if (better > score || (better === score && r.totals.unresolved < result.totals.unresolved)) {
      [result, seed, score] = [r, s, better];
    }
  }
  return { result, seed };
}

/** A placed building as `placeBuilding` returns it. */
export type Placement = Extract<PlaceResult, { ok: true }>;

/** Draws a placed building on `map` and marks its tiles. */
export function applyPlacement(map: MapStore, actions: MapActions, placed: Placement): void {
  actions.doActions(placed.actions);
  for (const c of placed.cells) {
    map.getTile(c.x, c.y).building = new BuildingMark(c.type, c.face, placed.building, c.tile, c.variant);
  }
}

/**
 * Grows a building of `cfg` at (x, y) on `map`. Frise tiles (roads) stay free.
 * Nothing is written: apply `actions` to the map and mark `cells` yourself.
 * `steps`: the grow steps in all (shared by the grow phases, `withSteps`) and the close steps.
 */
export function placeBuilding(
  cfg: BuildingConfig,
  map: MapStore,
  x: number,
  y: number,
  steps: { grow: number; close?: number } | null = null,
  /**
   * The editor's own seed and start tile: one attempt with that seed (else the tile's seed, up to 5 tries).
   * `variantSeed`: the seed of the variant rolls (default: the layout's seed), to re-roll the looks only.
   */
  opts: { seed?: number; startTile?: StartTileChoice | null; variantSeed?: number } = {},
): PlaceResult {
  const start = map.getTile(x, y);
  const stepped = steps ? withSteps(cfg, steps.grow, steps.close) : cfg;
  const baseSeed = opts.seed ?? Math.floor(start.rBuildTile * 0x7fffffff);
  const attempts = opts.seed === undefined ? ATTEMPTS : 1;
  const { result, seed } = generateWithRetries(stepped, {
    isBlocked: (cx, cy) => map.getTile(cx, cy).isFrise,
    start: { x, y },
    startTile: opts.startTile ?? null,
  }, baseSeed, attempts);
  if (!result.ok) return { ok: false, error: `${cfg.id} at ${x},${y}: ${result.error}` };

  const lvl = start.lvl;
  const actions: MapAction[] = [];
  const cells: PlacedCell[] = [];
  const variantSeed = opts.variantSeed ?? seed;
  for (const cell of result.cells.values()) {
    if (!cell.configured || cell.blocked) continue;
    const def = cell.conf?.t;
    const variant = def ? pickVariantIndex(def, { seed: variantSeed, x: cell.x - x, y: cell.y - y }) : -1;
    if (def) {
      const assets = tintedAssets(def.variants?.[variant]?.assets ?? [], layerTintOf(cfg, def));
      actions.push(...drawTile(cell.x, cell.y, def, cell.conf!.r, lvl, assets));
    }
    cells.push({
      x: cell.x,
      y: cell.y,
      type: cell.type,
      face: cell.face ?? [null, null, null, null],
      tile: def?.name ?? "",
      variant,
    });
  }
  return { ok: true, actions, cells, building: { x, y, config: cfg.id } };
}
