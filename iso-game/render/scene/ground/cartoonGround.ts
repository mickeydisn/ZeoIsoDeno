/**
 * The land in the cartoon look: the tiles of the sheet `life_ground` (@iso-engine/asset/isoLife/land/ground.ts), soft joins
 * between two lands and along the water, plain sides. The levels are whole steps, so a slope reads as wide terraces.
 */
import { FOAM, LANDS, reach, type Rgb, TONES } from "@iso-engine/asset/isoLife/land/ground.ts";
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import { COATS } from "@iso-engine/game/land/terraform.ts";
import type { PaintLabel } from "./groundPictures.ts";
import type { SceneLand, TownPaint } from "./land.ts";
import { VOID, WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

const css = ([r, g, b]: Rgb, light: number): string => `rgb(${r * light | 0},${g * light | 0},${b * light | 0})`;
/** Colours of a kind: its top; its sides for a step of one level (a soft edge), of two or three, and for a cliff. */
const GREY: Rgb = [122, 124, 128];
const shades = (c: Rgb) => ({
  top: css(c, 1),
  step: [css(c, 0.96), css(c, 0.92)],
  slope: [css(c, 0.92), css(c, 0.86)],
  cliff: [css(c, 0.84), css(c, 0.72)],
});
const COLORS = [...LANDS.map((l) => TONES[l][0]), TONES.water[0], GREY].map(shades);

/**
 * The paints of the game (engine/game/terraform.ts, COATS, by number): the land each one looks like, so it takes its
 * tufts, stones and soft joins. 2 is grass with flowers, 4 bare earth tinted ochre.
 */
export const COAT_KINDS = [0, 3, 3, 1, 1, 2, 0, 4];
/** The colours of the sets (engine/game/groundSets.ts), by paint number: flat, with a few pebbles of their own tone. */
const SET_COLORS: ReadonlyMap<number, string> = new Map(COATS.filter((c) => c.set).map((c) => [c.id, c.color]));
// stone, the lowest land: no soft join of theirs spills over another ground
for (const id of SET_COLORS.keys()) COAT_KINDS[id] = 0;
const FLOWERS = ["#fff4a8", "#ffffff", "#f29ac0", "#c9a6f5"];
const OCHRE = "#cc8438";

/** What a paint adds over its land: flowers here and there, the warm tone of ochre. */
function coatMarks(ctx: Ctx, coat: number, x: number, y: number, px: number, py: number, detail: boolean): void {
  const own = SET_COLORS.get(coat);
  if ((coat !== 2 && coat !== 4 && !own) || !detail) return;
  let seed = (x * 73856093 ^ y * 19349663) >>> 0;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000;
  if (own) {
    const rgb = [1, 3, 5].map((i) => parseInt(own.slice(i, i + 2), 16)) as Rgb;
    for (let i = 0; i < 3; i++) {
      const u = 0.15 + next() * 0.7, v = 0.15 + next() * 0.7;
      ctx.fillStyle = css(rgb, i & 1 ? 1.08 : 0.9);
      ctx.beginPath();
      ctx.ellipse(px + (u - v) * SX, py - (u + v) * SY, 2 + next() * 2.5, 1 + next(), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (coat === 4) {
    // pebbles of the earth, darker and lighter
    for (let i = 0; i < 5; i++) {
      const u = 0.1 + next() * 0.8, v = 0.1 + next() * 0.8;
      ctx.fillStyle = i & 1 ? "#e3a457" : "#a9652a";
      ctx.beginPath();
      ctx.ellipse(px + (u - v) * SX, py - (u + v) * SY, 2 + next() * 2.5, 1.2 + next(), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  for (let i = 0; i < 5; i++) {
    const u = 0.12 + next() * 0.76, v = 0.12 + next() * 0.76, fx = px + (u - v) * SX, fy = py - (u + v) * SY;
    ctx.fillStyle = FLOWERS[(next() * FLOWERS.length) | 0];
    for (const [dx, dy] of [[-2.2, 0], [2.2, 0], [0, -1.6], [0, 1.6]]) {
      ctx.beginPath();
      ctx.ellipse(fx + dx, fy + dy, 2, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#e8a020";
    ctx.beginPath();
    ctx.ellipse(fx, fy, 1.4, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Where a point of a tile is on the screen, from its front corner: u towards NE, v towards NW, 0 to 1 inside. */
const on = (px: number, py: number, u: number, v: number): [number, number] => [px + (u - v) * SX, py - (u + v) * SY];
function quad(ctx: Ctx, color: string, px: number, py: number, points: [number, number][]): void {
  ctx.beginPath();
  for (const [u, v] of points) ctx.lineTo(...on(px, py, u, v));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** The sides of a tile, in AROUND's order: its two corners, then the same moved inwards by `w`. */
const EDGES: ((w: number) => [number, number][])[] = [
  (w) => [[1, 0], [1, 1], [1 - w, 1], [1 - w, 0]],
  (w) => [[1, 1], [0, 1], [0, 1 - w], [1, 1 - w]],
  (w) => [[0, 1], [0, 0], [w, 0], [w, 1]],
  (w) => [[0, 0], [1, 0], [1, w], [0, w]],
];
/** Width of a kerb, in tiles. */
const KERB = 0.09;

/**
 * The town ground of a tile: its colour with a light grain, and an edge where it meets the land: the land's own soft
 * join over a garden or a village, a kerb round what is paved or built. Town tiles beside one another have none.
 */
function paintTown(ctx: Ctx, land: SceneLand, paintLabel: PaintLabel, town: TownPaint, x: number, y: number, z: number, px: number, py: number): boolean {
  const { color, ground } = town, garden = ground === "garden";
  let seed = (x * 73856093 ^ y * 19349663) >>> 0;
  const next = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000;
  const tones = [css(color, 0.9), css(color, 1.08)];
  for (let i = 0; i < 6; i++) {
    const [fx, fy] = on(px, py, 0.14 + next() * 0.72, 0.14 + next() * 0.72);
    ctx.fillStyle = tones[i & 1];
    ctx.beginPath();
    // blades in a garden, chips of stone elsewhere
    if (garden) ctx.ellipse(fx, fy, 1.1, 2.6, i & 1 ? 0.5 : -0.5, 0, Math.PI * 2);
    else ctx.ellipse(fx, fy, 2.4 + next() * 2, 1.1 + next(), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  let whole = true;
  for (let i = 0; i < 4; i++) {
    const [dir, dx, dy] = AROUND[i];
    if (land.town(x + dx, y + dy)) continue;
    const kind = land.kind(x + dx, y + dy);
    if ((garden || town.soft) && kind < LANDS.length && Math.abs(land.level(x + dx, y + dy) - z) <= JOIN_STEP) {
      whole = paintLabel(ctx, `ground_${LANDS[kind]}_edge_${dir}`, px, py) && whole;
    } else {
      quad(ctx, css(color, 0.74), px, py, EDGES[i](KERB));
      quad(ctx, css(color, 1.14), px, py, EDGES[i](KERB * 0.4));
    }
  }
  return whole;
}

/** The top of a kind of land, without its details. */
export const cartoonColor = (kind: number): string => COLORS[kind].top;
const sides = (c: ReturnType<typeof shades>, fall: number): string[] => fall > 3 ? c.cliff : fall > 1 ? c.slope : c.step;

/** The neighbours of a tile: the side or corner of it where they lie. The sides first. */
const AROUND: [string, number, number][] = [
  ["NE", 1, 0], ["NW", 0, 1], ["SW", -1, 0], ["SE", 0, -1], ["N", 1, 1], ["W", -1, 1], ["S", -1, -1], ["E", 1, -1],
];
/** The two sides next to each corner, in AROUND. */
const BESIDE: Record<number, [number, number]> = { 4: [0, 1], 5: [1, 2], 6: [2, 3], 7: [3, 0] };
const TURNS = ["NE", "NW", "SW", "SE"];
/** Above this difference of level two lands do not join. */
const JOIN_STEP = 1;

/** How far from the middle of a bend the round join goes, tiles. */
const BEND = 0.42;
/** What a join is made of, from the outside in: a colour, and how wide it is where the join reaches `w`. */
type Bands = [Rgb, (w: number) => number][];
const SHORE: Bands = [[FOAM, (w) => w * 0.85 + 0.07], [TONES.sand[1], (w) => w * 0.85], [TONES.sand[0], (w) => w * 0.6]];
const BORDERS: Record<string, Bands> = Object.fromEntries([["shore", SHORE], ...LANDS.map((l): [string, Bands] => [l, [[TONES[l][1], (w) => w], [TONES[l][0], (w) => w - 0.035]]])]);

/**
 * Two sides of the same join meet inside a tile: each is a picture of its own, and the edge of the second lies over the
 * first. A round bend over both. `corner`: in AROUND.
 */
function bend(ctx: Ctx, bands: Bands, corner: number, px: number, py: number): void {
  const [, cu, cv] = AROUND[corner], U = cu > 0 ? 1 : 0, V = cv > 0 ? 1 : 0;
  // from the corner: `s` along u, `t` along v, both inwards
  const at = (s: number, t: number): [number, number] => on(px, py, U ? 1 - s : s, V ? 1 - t : t);
  const alongU = reach(U ? 1 - BEND : BEND), alongV = reach(V ? 1 - BEND : BEND);
  for (const [color, wide] of bands) {
    const a = wide(alongV), b = wide(alongU);
    ctx.beginPath();
    ctx.moveTo(...at(0, 0));
    ctx.lineTo(...at(BEND, 0));
    ctx.lineTo(...at(BEND, b));
    ctx.quadraticCurveTo(...at(a, b), ...at(a, BEND));
    ctx.lineTo(...at(0, BEND));
    ctx.closePath();
    ctx.fillStyle = css(color, 1);
    ctx.fill();
  }
}

/** The same number for a tile each time, 0 .. 15: which of the pictures it takes. */
const pick = (x: number, y: number): number => ((x * 73856093 ^ y * 19349663) >>> 7) & 15;

function side(ctx: Ctx, color: string, px: number, py: number, way: 1 | -1, down: number): void {
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + way * SX, py - SY);
  ctx.lineTo(px + way * SX, py - SY + down);
  ctx.lineTo(px, py + down);
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.fill();
  ctx.stroke();
}

/**
 * The tile whose front corner is at (px, py), px at zoom 1. `detail` false: only its colours (far away). False when the
 * sheet is not there yet: the colours were painted instead.
 */
export function paintCartoonTile(ctx: Ctx, land: SceneLand, paintLabel: PaintLabel, x: number, y: number, z: number, px: number, py: number, detail: boolean): boolean {
  const kind = land.kind(x, y), coat = kind === WATER ? 0 : land.coat?.(x, y) ?? 0;
  // what the player painted wins over the town
  const town = kind === WATER || coat ? null : land.town?.(x, y) ?? null;
  const colors = town ? shades(town.color) : COLORS[kind], se = z - land.level(x, y - 1), sw = z - land.level(x - 1, y);
  if (se > 0) side(ctx, sides(colors, se)[0], px, py, 1, se * LEVEL_PX);
  if (sw > 0) side(ctx, sides(colors, sw)[1], px, py, -1, sw * LEVEL_PX);
  const own = land.painted(x, y) ?? SET_COLORS.get(coat) ?? (coat === 4 ? OCHRE : null);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + SX, py - SY);
  ctx.lineTo(px, py - 2 * SY);
  ctx.lineTo(px - SX, py - SY);
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle = own ?? colors.top;
  ctx.fill();
  ctx.stroke();
  if (!detail) return coatMarks(ctx, coat, x, y, px, py, false), true;
  if (town && !own) return paintTown(ctx, land, paintLabel, town, x, y, z, px, py);
  if (SET_COLORS.has(coat)) return coatMarks(ctx, coat, x, y, px, py, true), true;
  if ((own && coat !== 4) || kind === VOID) return true;

  const n = pick(x, y);
  let whole = true;
  if (kind === WATER) whole = paintLabel(ctx, `ground_water_${n & 3}_${TURNS[n >> 2]}`, px, py);
  // one tile in three has its tufts or stones: more would be noise
  else if (n % 3 === 0 && coat !== 4) whole = paintLabel(ctx, `ground_${LANDS[kind]}_${n % 5 % 3}_${TURNS[n >> 2]}`, px, py);

  const near = AROUND.map(([, dx, dy]) => Math.abs(land.level(x + dx, y + dy) - z) <= JOIN_STEP ? land.kind(x + dx, y + dy) : kind);
  const join = (name: string, isOver: (other: number) => boolean) => {
    for (let i = 0; i < 8; i++) {
      if (!isOver(near[i]) || BESIDE[i]?.some((s) => isOver(near[s]))) continue;
      whole = paintLabel(ctx, `ground_${name}_edge_${AROUND[i][0]}`, px, py) && whole;
      // its picture stops at the edge of the tile: no thread of the ground under it is seen between the two
      if (i < 4) quad(ctx, css(BORDERS[name].at(-1)![0], 1), px, py, EDGES[i](0.03));
    }
    for (let i = 4; i < 8; i++) if (BESIDE[i].every((s) => isOver(near[s]))) bend(ctx, BORDERS[name], i, px, py);
  };
  if (kind === WATER) join("shore", (other) => other !== WATER);
  else for (let k = kind + 1; k < LANDS.length; k++) join(LANDS[k], (other) => other === k);
  coatMarks(ctx, coat, x, y, px, py, true);
  return whole;
}
