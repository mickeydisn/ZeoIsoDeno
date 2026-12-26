/**
 * One life sheet and its Asset Manager group: each image is a gesture, 8 rows
 * (the directions N NE E SE S SW W NW), one column per frame. The group says
 * where the front vertex of the tile is in a cell (`anchor`), its centre 32 px
 * higher; a person or an animal keeps the rule of the game's 192 x 224 cell,
 * (w / 2, h - 8). Pure.
 */
import { Raster } from "../../raster/raster.ts";
import { renderMesh } from "../voxelEnv/render.ts";
import { meshOf, PLAIN_LIGHT, type Poly, yaw } from "./solid.ts";

/** A gesture: its label, how many frames, and the faces of one of them, facing +x. */
export interface Anim {
  label: string;
  frames: number;
  draw: (frame: number) => Poly[];
  /** The image is a load: only what it changes over this drawing is kept, to be laid on top of it. */
  under?: () => Poly[];
  /** Drawn without the dark rim (ripples, foam: light marks on water). */
  bare?: boolean;
  /** A light rim in the place of the dark one. */
  rim?: Rim;
}

/** A rim round a drawing: its colour, its width in sheet px, its alpha (0 to 255). */
export interface Rim {
  color: readonly [number, number, number];
  width: number;
  alpha: number;
}

/** A cell size; `cy`: where the tile's centre is from its top (h - 40 as in the game's cell). */
export interface Cell {
  w: number;
  h: number;
  cy?: number;
}

const centreOf = (size: Cell): number => size.cy ?? size.h - 40;

/** Turn added to the first direction: 0 the 8 of the game, -22.5 the ones between them. */
export const HALF_TURN = -22.5;

/** Heading of row `r` of an image (N = up the screen): N NE E SE S SW W NW. */
export const headingOf = (r: number): number => 45 - 45 * r;

const EDGE = [38, 28, 34] as const;

const DARK: Rim = { color: EDGE, width: 1, alpha: 190 };

/** A thin darker rim round the drawn pixels, or `rim`. */
export function outline(cell: Raster, rim: Rim = DARK): Raster {
  let out = cell;
  for (let i = 0; i < rim.width; i++) out = grow(out, rim);
  return out;
}

/** One px more of rim. */
function grow(cell: Raster, rim: Rim): Raster {
  const { width: w, height: h, data } = cell;
  const out = new Raster(w, h, new Uint8ClampedArray(data));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y) || !(solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) continue;
      out.data.set([rim.color[0], rim.color[1], rim.color[2], rim.alpha], (y * w + x) * 4);
    }
  }
  return out;
}

/** Fewer distinct colours along the edges: the sheets pack far better, the eye sees no change. */
function calm(cell: Raster): Raster {
  for (let i = 0; i < cell.data.length; i += 4) {
    for (let c = 0; c < 3; c++) cell.data[i + c] = Math.min(255, Math.round(cell.data[i + c] / 6) * 6);
    cell.data[i + 3] = Math.min(255, Math.round(cell.data[i + 3] / 51) * 51);
  }
  return cell;
}

export function renderCell(faces: Poly[], heading: number, size: Cell, bare = false, rim?: Rim): Raster {
  const turned = faces.map((f) => ({ ...f, pts: f.pts.map((p) => yaw(p, heading)) }));
  const drawn = renderMesh(meshOf(turned), { light: PLAIN_LIGHT, supersample: 3 }, {
    w: size.w,
    h: size.h,
    dx: size.w / 2 - 96,
    dy: centreOf(size) - 184,
  });
  // the rim after the calming: its colour stays the one asked
  if (bare) return calm(drawn);
  return rim ? outline(calm(drawn), rim) : calm(outline(drawn));
}

/** What `over` changes in `base`. */
export function onlyNew(base: Raster, over: Raster): Raster {
  const out = new Raster(over.width, over.height);
  for (let i = 0; i < over.data.length; i += 4) {
    if ([0, 1, 2, 3].some((c) => base.data[i + c] !== over.data[i + c])) out.data.set(over.data.subarray(i, i + 4), i);
  }
  return out;
}

/** The sheet of the gestures (`turn`: degrees added to every row). */
export function lifeSheet(anims: Anim[], size: Cell, turn: (label: string) => number = () => 0): Raster {
  const cols = Math.max(...anims.map((a) => a.frames));
  const sheet = new Raster(cols * size.w, anims.length * 8 * size.h);
  anims.forEach((a, i) => {
    for (let f = 0; f < a.frames; f++) {
      const faces = a.draw(f);
      const under = a.under?.();
      for (let r = 0; r < 8; r++) {
        const heading = headingOf(r) + turn(a.label), drawn = renderCell(faces, heading, size, a.bare, a.rim);
        sheet.put(under ? onlyNew(renderCell(under, heading, size), drawn) : drawn, f * size.w, (i * 8 + r) * size.h);
      }
    }
  });
  return sheet;
}

/** The Asset Manager group of a sheet. */
export function lifeGroup(group: string, anims: Anim[], size: Cell) {
  return {
    version: 1,
    group,
    mgroup: "life",
    lazy: true,
    src: `life/${group}.png`,
    imgType: "anim" as const,
    imgWidth: size.w,
    imgHeight: size.h,
    anchor: [size.w / 2, centreOf(size) + 32],
    footprint: [1, 1],
    images: anims.map((a, i) => ({ row: i * 8, label: a.label, frames: a.frames })),
  };
}
