import type { Tile } from "@engine/map/tile.ts";
import {
  ActionContext,
  BaseTileActionConfig,
  defineAction,
} from "../../utils/types.ts";
import { withLine, withShape } from "../../utils/withShape.ts";

/** The size × size tiles around (x, y): `[i][j]` is (x - floor(size / 2) + i, y - floor(size / 2) + j). */
function squareAround(map: ActionContext["fm"], size: number, x: number, y: number): Tile[][] {
  const half = Math.floor(size / 2);
  return Array.from(
    { length: size },
    (_, i) => Array.from({ length: size }, (_, j) => map.getTile(x - half + i, y - half + j)),
  );
}

// Shared helper: compute avg lvl over an N×N box and apply to the centre tile
// ---------------------
// Config
// ---------------------

export type LvlConfig = BaseTileActionConfig & {
  lvl?: number;
  size?: number;
};

// ---------------------
// ---------------------

function applyAvgLvl(
  x: number,
  y: number,
  size: number,
  ctx: ActionContext,
): void {
  const tile = ctx.fm.getTile(x, y);
  const box = squareAround(ctx.fm, size, x, y);
  let sum = 0;
  let count = 0;
  box.forEach((row) =>
    row.forEach((cell) => {
      sum += cell.lvl;
      count++;
      ctx.listTilesUpdated.add(cell);
    })
  );
  tile.lvl = sum / count;
}
function applyStepLvl(
  x: number,
  y: number,
  ctx: ActionContext,
): void {
  const tile = ctx.fm.getTile(x, y);
  tile.lvl = Math.floor(tile.lvl * 1) / 1; // Round down to nearest multiple of 3
}

// ---------------------
// clearLvl
// ---------------------

export const clearLvl = defineAction<"clearLvl", BaseTileActionConfig>(
  "clearLvl",
  (conf, ctx) => {
    const tile = ctx.fm.getTile(conf.x, conf.y);
    tile.clearLvl();
    ctx.listTilesUpdated.add(tile);
  },
  {
    label: "Level-Clear",
    fields: [],
  },
);

export const clearLvlSquare = withShape(clearLvl, "clearLvlSquare");
// ---------------------
// lvlSet — sets the level to an explicit value
// ---------------------

export const lvlSet = defineAction<"lvlSet", LvlConfig>(
  "lvlSet",
  (conf, ctx) => {
    const tile = ctx.fm.getTile(conf.x, conf.y);
    if (conf.lvl !== undefined) tile.lvl = conf.lvl;
    ctx.listTilesUpdated.add(tile);
  },
  {
    label: "Level-Set",
    fields: [
      {
        key: "lvl",
        type: "number",
        label: "Level",
        default: 1,
        min: 0,
        max: 255,
      },
      {
        key: "size",
        type: "range",
        label: "Brush Size",
        default: 1,
        min: 1,
        max: 21,
        step: 2,
      },
    ],
  },
);

// ─── lvlSetShape ──────────────────────────────────────────────────────────────

export const lvlSetShape = withShape(lvlSet, "lvlSetShape");
export const lvlSetLine = withLine(lvlSet, "lvlSetLine");

// ---------------------
// lvlUp — increments level by conf.lvl
// ---------------------

export const lvlUp = defineAction<"lvlUp", LvlConfig>(
  "lvlUp",
  (conf, ctx) => {
    const tile = ctx.fm.getTile(conf.x, conf.y);
    tile.lvl += conf.lvl ?? 0;
    ctx.listTilesUpdated.add(tile);
  },
  {
    label: "Level-Raise",
    fields: [
      {
        key: "lvl",
        type: "number",
        label: "Increment",
        default: 1,
        min: 1,
        max: 50,
      },
      {
        key: "size",
        type: "range",
        label: "Brush Size",
        default: 1,
        min: 1,
        max: 21,
        step: 2,
      },
    ],
  },
);

export const lvlUpSquare = withShape(lvlUp, "lvlUpSquare");

// ---------------------
// lvlFlatSquare — sets every tile in the box to the centre tile's level
// ---------------------

export const lvlFlatSquare = defineAction<"lvlFlatSquare", LvlConfig>(
  "lvlFlatSquare",
  (conf, ctx) => {
    const centre = ctx.fm.getTile(conf.x, conf.y);
    const box = squareAround(ctx.fm, conf.size ?? 1, conf.x, conf.y);
    box.forEach((row) =>
      row.forEach((cell) => {
        cell.lvl = centre.lvl;
        ctx.listTilesUpdated.add(cell);
      })
    );
  },
  {
    label: "Level-Flatten",
    description: "Sets every tile in a square to the centre tile's level",
    fields: [
      {
        key: "size",
        type: "range",
        label: "Area Size",
        default: 3,
        min: 1,
        max: 21,
        step: 2,
      },
    ],
  },
);

// ---------------------
// lvlAvgSquare — smooths every tile in the box using a 3×3 neighbourhood avg
// ---------------------

export const lvlAvgSquare = defineAction<"lvlAvgSquare", LvlConfig>(
  "lvlAvgSquare",
  (conf, ctx) => {
    const size = conf.size ?? 1;
    const box = squareAround(ctx.fm, size, conf.x, conf.y);
    box.forEach((row) =>
      row.forEach((cell) => applyAvgLvl(cell.x, cell.y, 3, ctx))
    );
  },
  {
    label: "Level-Smooth",
    description: "Smooths every tile in a square using neighbourhood average",
    fields: [
      {
        key: "size",
        type: "range",
        label: "Area Size",
        default: 3,
        min: 1,
        max: 21,
        step: 2,
      },
    ],
  },
);

// ---------------------
// lvlAvgBorder — smooths the ring of tiles just outside the selection box
// ---------------------

export const lvlAvgBorder = defineAction<"lvlAvgBorder", LvlConfig>(
  "lvlAvgBorder",
  (conf, ctx) => {
    const { x, y } = conf;
    const size = conf.size ?? 1;
    const fCenter = Math.floor(size / 2);

    const rangeX = Array.from({ length: size }, (_, i) => i - fCenter + x);
    const rangeY = Array.from({ length: size }, (_, i) => i - fCenter + y);

    rangeX.forEach((xx) => {
      applyAvgLvl(xx, y - fCenter - 1, 5, ctx);
      applyAvgLvl(xx, y + (size - fCenter), 5, ctx);
    });
    rangeY.forEach((yy) => {
      applyAvgLvl(x - fCenter - 1, yy, 5, ctx);
      applyAvgLvl(x + (size - fCenter), yy, 5, ctx);
    });
  },
);

// ---------------------
// lvlByStep — smooths the ring of tiles just outside the selection box
// ---------------------

export const lvlByStep = defineAction<"lvlByStep", LvlConfig>(
  "lvlByStep",
  (conf, ctx) => {
    const size = conf.size ?? 1;
    const box = squareAround(ctx.fm, size, conf.x, conf.y);
    box.forEach((row) =>
      row.forEach((cell) => applyStepLvl(cell.x, cell.y, ctx))
    );
  },
  {
    label: "Level-By-Step",
    description:
      "Smooths every tile in a square by rounding down to the nearest multiple of 3",
    fields: [
      {
        key: "size",
        type: "range",
        label: "Area Size",
        default: 3,
        min: 1,
        max: 21,
        step: 2,
      },
    ],
  },
);
