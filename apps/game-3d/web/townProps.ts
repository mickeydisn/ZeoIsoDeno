/** Plain coloured boxes of a second town: scaffolds, window panes. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";

/** A box: middle of its foot (x east, y up, z south), size, colour. */
export type Block = [number, number, number, number, number, number, string];

const unit = new THREE.BoxGeometry(1, 1, 1);

/** All the boxes as one geometry, with the attributes of the buildings (so it merges with them). */
export function blocksGeometry(list: Block[]): THREE.BufferGeometry {
  const per = unit.attributes.position.count, from = unit.index!.array;
  const pos = new Float32Array(list.length * per * 3), nor = new Float32Array(list.length * per * 3);
  const col = new Float32Array(list.length * per * 3), index = new Uint32Array(list.length * from.length);
  const c = new THREE.Color();
  list.forEach(([x, y, z, w, h, d, hex], k) => {
    c.set(hex);
    for (let i = 0; i < per; i++) {
      const at = (k * per + i) * 3, p = unit.attributes.position;
      pos.set([x + p.getX(i) * w, y + h / 2 + p.getY(i) * h, z + p.getZ(i) * d], at);
      nor.set([unit.attributes.normal.getX(i), unit.attributes.normal.getY(i), unit.attributes.normal.getZ(i)], at);
      col.set([c.r, c.g, c.b], at);
    }
    for (let i = 0; i < from.length; i++) index[k * from.length + i] = from[i] + k * per;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(new Float32Array(list.length * per * 4), 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

/** The scaffold of a house being built: four poles and two floors of planks. */
export function scaffoldBlocks(x: number, y: number, w: number, h: number, ground: number): Block[] {
  const out: Block[] = [];
  for (const px of [x + 0.15, x + w / 2, x + w - 0.15]) for (const pz of [y + 0.15, y + h - 0.15]) out.push([px, ground, pz, 0.12, 1.7, 0.12, "#8a6238"]);
  for (const up of [0.75, 1.55]) for (const pz of [y + 0.15, y + h - 0.15]) out.push([x + w / 2, ground + up, pz, w - 0.1, 0.08, 0.3, "#c29a62"]);
  out.push([x + w / 2, ground, y + h / 2, w * 0.6, 0.4, h * 0.6, "#b9a789"]);
  return out;
}
