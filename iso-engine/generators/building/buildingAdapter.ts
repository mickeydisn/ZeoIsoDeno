/**
 * The game's side of the building generator. The algorithm is
 * `libs/engine/generator/building` (the same solver the Building editor
 * runs); this file gives it the game's map (frise tiles stay free) and draws
 * the result with the tile actions.
 */
import type { TileModel } from "./buildingActions.ts";
import type { Tile } from "../../map/object/tile.ts";
import type { TileActionConf } from "../../map/action/utils/types.ts";
import type { BuildingConfig, ClosePhase, GrowPhase, TileDef } from "@engine/generator/building/types.ts";
import { type GeneratedCell, type GenerationResult, generateLayout } from "@engine/generator/building/generate/generator.ts";
import { log } from "@engine/core/log.ts";

/** The mark a building leaves on a tile (`tile.building`): what the debug panel shows. */
export class BuildingMark {
  constructor(
    readonly type: string,
    readonly face: (string | null)[],
    readonly building: unknown,
  ) {}

  toJsonInfo() {
    return {
      possibleFace: [this.face],
      isFaceConfigured: true,
      isFaceConfiguredType: this.type,
      computePosibleFace: [this.face],
      score: 0,
      building: this.building,
    };
  }
}

const ATTEMPTS = 5;
const DIRECTIONS = ["_NW", "_NE", "_SE", "_SW"];

type Keyed = { key?: string; keyR?: number; sufix?: string; h?: number; off?: { x: number; y: number } };

/** An asset / function / tile key turned for quarter turn `r` (the `_NW`… suffix, the offset mirrored). */
function rotated<T extends Keyed>(item: T, r: number): T {
  const out = { ...item };
  if (!out.key) return out;
  const dir = (r + 4 - (out.keyR || 0)) % 4;
  out.key = out.key + DIRECTIONS[dir] + (out.sufix || "");
  if (out.off) {
    out.off = { x: dir < 2 ? out.off.x : -out.off.x, y: dir === 0 || dir === 3 ? out.off.y : -out.off.y };
  }
  return out;
}

type Drawn = TileDef & { lvl?: number };

/** Draws one tile of the building, in the rotation `r`. */
function drawTile(model: TileModel, x: number, y: number, def: TileDef, r: number, lvl: number): void {
  const act = (conf: Record<string, unknown>) => model.actions.doAction({ ...conf, x, y } as TileActionConf);
  const tile = rotated(def as Drawn & Keyed, r) as Drawn & Keyed;
  const assets = (def.assets as Keyed[]).map((a) => rotated(a, r));
  const functions = (def.functions as Keyed[]).map((f) => rotated(f, r));

  if (tile.rgbT) act({ func: "colorSquare", size: 1, color: tile.rgbT });
  if (tile.rgb) act({ func: "colorSquare", size: 1, color: tile.rgb });
  for (const f of functions) act(f as Record<string, unknown>);

  if (def.empty) act({ func: "clearItem" });
  if (assets.length) {
    act({ func: "clearItem" });
    for (const a of assets) {
      if (a.key) act({ func: "itemAddKey", assetKey: a.key, h: a.h ?? 0, off: a.off });
    }
  } else if (tile.key) {
    act({ func: "clearItem" });
    act({ func: "itemForceKey", assetKey: tile.key, h: def.h ?? 0 });
  }
  if (lvl) act({ func: "lvlSet", lvl });
  if (!def.allowMove) act({ func: "setBlocked", isBlock: true });
  if (def.isFrise) act({ func: "setFrise", isFrise: true });
}

/** The config with the caller's step counts: one grow phase of `grow` steps, one close phase of `close`. */
function withSteps(cfg: BuildingConfig, grow: number, close: number): BuildingConfig {
  const phases = structuredClone(cfg.phases);
  const firstGrow = phases.find((p): p is GrowPhase => p.kind === "grow");
  const firstClose = phases.find((p): p is ClosePhase => p.kind === "close");
  if (firstGrow) firstGrow.count = grow;
  if (firstClose) firstClose.maxSteps = close;
  return { ...cfg, phases };
}

/**
 * Frise tiles (roads) are fixed X X X X cells for the generator. Asked lazily,
 * so the map is only read around the cells the solver really touches.
 */
function friseCells(model: TileModel): ReadonlySet<string> {
  const lazy = {
    has: (key: string) => {
      const [x, y] = key.split(",").map(Number);
      return model.map.getTile(x, y).isFrise;
    },
  };
  return lazy as unknown as ReadonlySet<string>;
}

/** Grows a building of `cfg` at (x, y); false when the solver cannot place the start tile. */
export function generateBuilding(
  model: TileModel,
  cfg: BuildingConfig,
  x: number,
  y: number,
  growLoopCount: number,
  endLoopMax: number,
): boolean {
  const start: Tile = model.map.getTile(x, y);
  const stepped = withSteps(cfg, growLoopCount, endLoopMax);
  const baseSeed = Math.floor(start.rBuildTile * 0x7fffffff);
  // The start tile may not fit next to a road: try other seeds (other start rotations) a few times.
  let result: GenerationResult = { ok: false, error: "no attempt" };
  for (let attempt = 0; attempt < ATTEMPTS && !result.ok; attempt++) {
    result = generateLayout(stepped, {
      seed: baseSeed + attempt,
      blocked: friseCells(model),
      start: { x, y },
      startTile: null,
    });
  }
  if (!result.ok) {
    log.error(`[Building] ${cfg.id} at ${x},${y}: ${result.error}`);
    return false;
  }
  const lvl = start.lvl;
  const building = { x, y, config: cfg.id };
  for (const cell of result.cells.values()) {
    if (!cell.configured || cell.blocked) continue;
    const def = cell.conf?.t;
    const tile = model.map.getTile(cell.x, cell.y);
    if (def) drawTile(model, cell.x, cell.y, def, cell.conf!.r, lvl);
    tile.building = new BuildingMark(cell.type, cellFace(cell), building);
  }
  return true;
}

const cellFace = (cell: GeneratedCell) => cell.face ?? [null, null, null, null];
