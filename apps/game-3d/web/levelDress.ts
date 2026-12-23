/**
 * How a building of level 2 or 3 looks, one way for every kit: taller, a roof of a later time (tiles, then
 * slate), a stone base round it, crates and barrels at the front, and a chimney at level 3. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** How much taller the walls and roof stand, level 2 then 3. */
export const TALLER = [1.18, 1.38];
/** The roof colours: terracotta tiles, then blue slate. */
const ROOF = ["#c4552f", "#47658a"].map((c) => new THREE.Color(c));
const STONE = "#b9b3a6", WOOD = "#a9733f", IRON = "#44464a", BRICK = "#a4503a";

/** A box added round the building: size, place of its middle, colour. */
type Block = [number, number, number, number, number, number, string];

/** The stone base, the crates and, at level 3, the chimney: `w` x `h` cells centred on the building, ground at y = 0. */
export function levelBlocks(level: number, w: number, h: number): Block[] {
  const x = w / 2 - 0.04, z = h / 2 - 0.04, tall = level > 2 ? 0.24 : 0.16;
  // a low wall on the back and the sides, two pieces at the front (the door stays free)
  const out: Block[] = [[2 * x, tall, 0.1, 0, tall / 2, -z, STONE]];
  for (const side of [-1, 1]) {
    out.push([0.1, tall, 2 * z, side * x, tall / 2, 0, STONE]);
    out.push([0.55 * x, tall, 0.1, side * 0.72 * x, tall / 2, z, STONE]);
    out.push([0.2, tall * 2.4, 0.2, side * x, tall * 1.2, z, STONE]);
  }
  out.push([0.26, 0.26, 0.26, x - 0.16, tall + 0.13, z - 0.16, WOOD]);
  out.push([0.22, 0.34, 0.22, -x + 0.16, tall + 0.17, z - 0.16, WOOD]);
  if (level > 2) {
    out.push([0.2, 0.2, 0.2, x - 0.16, tall + 0.36, z - 0.16, WOOD]);
    out.push([0.26, 1.9, 0.26, x - 0.22, 0.95, -z + 0.22, BRICK]);
    out.push([0.36, 0.1, 0.36, x - 0.22, 1.95, -z + 0.22, IRON]);
  }
  return out;
}

const made = new Map<string, THREE.BufferGeometry>();

/** The geometry `g` with the boxes of `levelBlocks` in it (same attributes: one mesh, merged by the town like the others). */
function withBlocks(g: THREE.BufferGeometry, blocks: Block[]): THREE.BufferGeometry {
  const names = Object.keys(g.attributes), verts = g.getAttribute("position").count;
  const boxes = blocks.map(([sx, sy, sz, x, y, z, color]) => {
    const box = new THREE.BoxGeometry(sx, sy, sz);
    box.translate(x, y, z);
    return { box, color: new THREE.Color(color) };
  });
  const per = boxes[0].box.getAttribute("position").count, total = verts + per * boxes.length;
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const old = g.getAttribute(name) as THREE.BufferAttribute, size = old.itemSize, data = new Float32Array(total * size);
    data.set(old.array as Float32Array);
    boxes.forEach(({ box, color }, k) => {
      const at = (verts + k * per) * size;
      if (name === "position" || name === "normal") data.set(box.getAttribute(name).array as Float32Array, at);
      else if (name === "color") { for (let i = 0; i < per; i++) data.set([color.r, color.g, color.b], at + i * size); }
    });
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index = Array.from(g.index!.array);
  boxes.forEach(({ box }, k) => {
    for (const i of box.index!.array as unknown as number[]) index.push(verts + k * per + i);
    box.dispose();
  });
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
  out.computeBoundingSphere();
  return out;
}

/**
 * A copy of the model's geometry at this level: taller, the roof (the sloped faces of the upper half) in the
 * colour of the level, and the blocks round it. Shared by every building of the same drawing and level.
 */
export function levelGeometry(source: THREE.BufferGeometry, level: number, w: number, h: number): THREE.BufferGeometry {
  const key = `${source.uuid}|${level}|${w}x${h}`;
  let g = made.get(key);
  if (g) return g;
  const base = source.clone();
  const pos = base.getAttribute("position"), nor = base.getAttribute("normal"), col = base.getAttribute("color");
  let top = 0;
  for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
  const paint = ROOF[level - 2];
  for (let i = 0; i < pos.count; i++) {
    const up = nor.getY(i), high = pos.getY(i);
    pos.setY(i, high * TALLER[level - 2]);
    if (up < 0.3 || up > 0.97 || high < top * 0.45) continue;
    // a little light and shade stays, from the old colour
    const k = 0.8 + 0.4 * ((col.getX(i) + col.getY(i) + col.getZ(i)) / 3);
    col.setXYZ(i, paint.r * k, paint.g * k, paint.b * k);
  }
  g = withBlocks(base, levelBlocks(level, w, h));
  base.dispose();
  made.set(key, g);
  return g;
}
