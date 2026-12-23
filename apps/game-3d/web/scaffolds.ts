/** The scaffold that stands a while round a house that just grew (growth.ts): poles, planks, braces. Only the drawing. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { GameState, Placed } from "@iso-engine/game/types.ts";

const WOOD = new THREE.MeshLambertMaterial({ color: "#8a6a45" });
const BOX = new THREE.BoxGeometry(1, 1, 1);
const HEIGHT = 2.8, LEVEL = 0.7;

function bar(group: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number): void {
  const m = new THREE.Mesh(BOX, WOOD);
  m.scale.set(w, h, d), m.position.set(x, y, z), m.castShadow = true;
  group.add(m);
}

/** Round the front and the two sides of the house (tiles of the map, y up). */
function scaffold(p: Placed, ground: number): THREE.Group {
  const g = new THREE.Group(), xs = p.cells.map((c) => c.x), ys = p.cells.map((c) => c.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, z0 = Math.min(...ys), z1 = Math.max(...ys) + 1;
  for (let x = x0; x <= x1; x++) bar(g, 0.06, HEIGHT, 0.06, x, ground + HEIGHT / 2, z1 + 0.04);
  for (let z = z0; z < z1; z++) for (const x of [x0 - 0.04, x1 + 0.04]) bar(g, 0.06, HEIGHT, 0.06, x, ground + HEIGHT / 2, z);
  for (let y = LEVEL; y < HEIGHT; y += LEVEL) {
    bar(g, x1 - x0, 0.05, 0.2, (x0 + x1) / 2, ground + y, z1 + 0.08);
    for (const x of [x0 - 0.08, x1 + 0.08]) bar(g, 0.2, 0.05, z1 - z0, x, ground + y, (z0 + z1) / 2);
  }
  return g;
}

export class Scaffolds {
  private shown = new Map<number, THREE.Group>();

  constructor(private parent: THREE.Object3D) {}

  sync(s: GameState, height: (x: number, z: number) => number): void {
    const want = new Set<number>();
    for (const p of s.placed) {
      if (!p.scaffoldUntil || p.scaffoldUntil <= s.time) continue;
      want.add(p.id);
      if (this.shown.has(p.id)) continue;
      const g = scaffold(p, height(p.x + 0.5, p.y + 0.5));
      this.shown.set(p.id, g);
      this.parent.add(g);
      g.updateMatrixWorld(true);
    }
    for (const [id, g] of this.shown) if (!want.has(id)) this.parent.remove(g), this.shown.delete(id);
  }
}
