/** The light masks of the buildings (lightMask.ts): what a px faces, the shapes kept once, the file read back. */
import { assert, assertEquals } from "@std/assert";
import { HEIGHTS, LightMasks, maskOf, MaskShapes, packMasks, WAYS, zip } from "@iso-engine/asset/lightMask.ts";
import { LightFaces } from "@iso-game/render/scene/lightFaces.ts";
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
