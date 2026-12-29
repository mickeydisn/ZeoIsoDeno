/** The light masks of the buildings (lightMask.ts): what a px faces, the shapes kept once, the file read back. */
import { assert, assertEquals } from "@std/assert";
import { HEIGHTS, LightMasks, maskOf, MaskShapes, packMasks, WAYS, zip } from "@iso-engine/asset/lightMask.ts";
import { LightFaces } from "@iso-game/render/scene/lightFaces.ts";
import { tree } from "@iso-engine/asset/isoLife/trees.ts";
import { PX_LEVEL, PX_TILE } from "@iso-engine/asset/isoLife/solid.ts";
import { columnsOf, volumeOf } from "@iso-engine/asset/plantVolume.ts";
import type { Vec3 } from "@iso-engine/generator/voxelBuilding/types.ts";

/** A box of one unit a side. */
const box: { pts: Vec3[] }[] = [
  [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
  [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
].map((pts) => ({ pts: pts as Vec3[] }));

const mask = maskOf(box, 0, { w: 192, h: 224, dx: 0, dy: 0, ax: 96, ay: 216 })!;

Deno.test("a box shows its top, its left wall and its right wall", () => {
  const seen = new Set([...mask.px].filter((v) => v).map((v) => v & 7));
  assertEquals([...seen].sort(), [WAYS.up, WAYS.left, WAYS.right]);
  for (const v of mask.px) if ((v & 7) === WAYS.up) assertEquals(v >> 3, HEIGHTS);
  // the left wall is on the left
  const row = [...mask.px.subarray((mask.h - 6) * mask.w, (mask.h - 5) * mask.w)].map((v) => v & 7).filter((v) => v);
  assertEquals([row[0], row.at(-1)], [WAYS.left, WAYS.right]);
});

Deno.test("shapes nearly the same are kept once, and found by name in the file", async () => {
  const shapes = new MaskShapes(), px = mask.px.slice(), other = mask.px.map((v) => v ? WAYS.round : 0);
  px[px.findIndex((v) => v > 0)] ^= 1;
  const ids = [mask, { ...mask, px }, { ...mask, px: other }].map((m) => shapes.add(m));
  assertEquals(ids, [0, 0, 1]);
  const names = new Map([["bld_a_NE", { shape: 0, x: -3, y: -9 }], ["b_SW", { shape: 1, x: 2, y: 1 }]]);
  const bytes = await zip(await zip(packMasks(names, shapes.shapes), new CompressionStream("gzip")), new DecompressionStream("gzip")), read = new LightMasks(bytes);
  assertEquals(read.named("bld_a_NE"), { ...mask, x: -3, y: -9 });
  assertEquals(read.named("fill_a_2_NE"), read.named("bld_a_NE"));
  assertEquals(read.named("b_SW_3#red")?.px, other);
  assert(read.named("nobody_NE") === null);
});

Deno.test("the shadow of a tree starts at its foot as it is drawn, not in the middle of its tile", () => {
  // a crown 48 px wide over a trunk of 8, its foot on the front corner of the tile
  const w = 6, h = 14, alpha = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i >> 2) < 6 * w || ((i >> 2) % w === 3 && (i >> 2) < 12 * w) ? 255 : 0);
  Object.assign(globalThis, { OffscreenCanvas: class { width = 64; height = 64; getContext = () => ({ canvas: this, clearRect() {}, drawImage() {}, getImageData: () => ({ data: alpha }) }); } });
  const screen = { w: 640, h: 480, zoom: 1, ox: 320, oy: 400, view: { z: 0 } }, faces = new LightFaces({ named: () => null } as never, { level: () => 0 } as never);
  faces.begin(screen as never, 2);
  const cell = { name: "tree", box: { x0: 68, y0: 120, x1: 116, y1: 232 }, shape: { cw: 192, ch: 224 }, image: {}, sx: 0, sy: 0 };
  // drawn at the corner of the tile (5, 5)
  faces.stand(screen as never, cell as never, 320, 240, 1, 1, 0);
  const t = faces.picture.tops!, parts = t.n / t.side, at: [number, number][] = [];
  for (let k = 0; k < t.n * t.n; k++) if (t.heights[k * 2 + 1]) at.push([t.x + (k % t.n + .5) / parts, t.y + (Math.floor(k / t.n) + .5) / parts]);
  assert(at.length > 0);
  for (const [x, y] of at) assert(Math.hypot(x - 5, y - 5) < .6, `${x} ${y}`);
});

Deno.test("the volume of a tree: a trunk down to the ground, a wide crown the light passes under, turned as its picture", () => {
  const oak = volumeOf(tree("oak", 0).map((f) => f.pts.map((p): Vec3 => [p[0] / PX_TILE, p[1] / PX_TILE, p[2] / PX_LEVEL])));
  const all = columnsOf(oak, 0), four = Array.from({ length: all.length / 4 }, (_, i) => [...all.subarray(i * 4, i * 4 + 4)]);
  const foot = four.filter((c) => c[2] < .1), high = four.filter((c) => c[2] > .5);
  assert(foot.length > 2 && foot.every(([x, y]) => Math.hypot(x, y) < .6), "the trunk and its roots");
  assert(high.length > foot.length && high.some(([x, y]) => Math.hypot(x, y) > .6), "the crown");
  const turned = columnsOf(oak, 1);
  for (let i = 0; i < all.length; i += 4) assertEquals([...turned.subarray(i, i + 4)], [-all[i + 1], all[i], all[i + 2], all[i + 3]]);
  assert(columnsOf(oak, 0, 2).length < all.length / 2);
});

Deno.test("the sun knows the volumes, with or without a direction in the name; a flame throws no shadow", () => {
  // one part, from 1 to 2 units up
  const screen = { w: 640, h: 480, zoom: 1, ox: 320, oy: 400, view: { z: 0 } }, volumes = { bush: [0, 0, 16, 32] };
  const alpha = new Uint8ClampedArray(6 * 14 * 4).fill(255);
  Object.assign(globalThis, { OffscreenCanvas: class { width = 64; height = 64; getContext = () => ({ canvas: this, clearRect() {}, drawImage() {}, getImageData: () => ({ data: alpha }) }); } });
  const parts = (name: string) => {
    const own = new LightFaces({ named: () => null } as never, { level: () => 0 } as never);
    own.volumes = volumes, own.sun = true, own.begin(screen as never, 2);
    own.stand(screen as never, { name, box: { x0: 68, y0: 120, x1: 116, y1: 232 }, shape: { cw: 192, ch: 224 }, image: {}, sx: 0, sy: 0 } as never, 320, 240, 1, 1, 0);
    const t = own.picture.tops!, out: number[][] = [];
    for (let k = 0; k < t.n * t.n; k++) if (t.heights[k * 2 + 1]) out.push([t.feet[k], t.heights[k * 2]]);
    return out;
  };
  for (const name of ["bush", "bush_NE", "bush_SW#H298_S52"]) assertEquals(parts(name), [[3, 6]], name);
  assertEquals(parts("fx_fire"), []);
  assert(parts("someone_S").length > 5, "the outline of who has no volume");
});

Deno.test("the shadow of a walker slides with it, a little at each px, and does not jump from part to part of a tile", () => {
  const screen = { w: 640, h: 480, zoom: 1, ox: 320, oy: 400, view: { z: 0 } }, alpha = new Uint8ClampedArray(6 * 14 * 4).fill(255);
  Object.assign(globalThis, { OffscreenCanvas: class { width = 64; height = 64; getContext = () => ({ canvas: this, clearRect() {}, drawImage() {}, getImageData: () => ({ data: alpha }) }); } });
  const faces = new LightFaces({ named: () => null } as never, { level: () => 0 } as never);
  // the middle of what is covered, for a walk of one px at a time
  const across = Array.from({ length: 12 }, (_, i) => {
    faces.begin(screen as never, 2);
    faces.stand(screen as never, { name: `man_NE_${i % 4}`, box: { x0: 68, y0: 120, x1: 116, y1: 232 }, shape: { cw: 192, ch: 224 }, image: {}, sx: 0, sy: 0 } as never, 320 + i, 240, 1, 1, 0);
    const t = faces.picture.tops!;
    let sum = 0, all = 0;
    for (let k = 0; k < t.n * t.n; k++) sum += (k % t.n - Math.floor(k / t.n)) * t.heights[k * 2 + 1], all += t.heights[k * 2 + 1];
    return sum / all * t.side / t.n;
  });
  const steps = across.slice(1).map((v, i) => v - across[i]), mean = (across[11] - across[0]) / 11;
  assert(mean > 0 && steps.every((d) => Math.abs(d - mean) < mean * .6), steps.join(" "));
});
