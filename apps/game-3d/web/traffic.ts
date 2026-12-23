/**
 * The traffic of the boulevards: on a straight street 4 tiles wide or more and long enough, the two tracks
 * worn by the wheels (iron tram rails from age 8) and carriages that drive along them. Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState } from "@iso-engine/game/types.ts";

const MIN_LENGTH = 10, TRAM_AGE = 8;
/** Tiles a second. */
const SPEED = 1.3;

/** A straight boulevard along x (`turn` false) or y: from `from` to `to` along it, `middle` across. */
export interface Boulevard {
  turn: boolean;
  from: number;
  to: number;
  middle: number;
}

/** The boulevards that start in the given square of tiles (each is found once, by its first corner). Pure. */
export function boulevards(street: Set<string>, block: { x: number; y: number; size: number }): Boulevard[] {
  const out: Boulevard[] = [];
  for (const turn of [false, true]) {
    const has = (along: number, across: number) => street.has(turn ? tileKey(across, along) : tileKey(along, across));
    const a0 = turn ? block.y : block.x, c0 = turn ? block.x : block.y;
    for (let across = c0; across < c0 + block.size; across++) {
      for (let along = a0; along < a0 + block.size; along++) {
        // the first corner: nothing before it along the street, nothing beside it
        if (!has(along, across) || has(along - 1, across) || has(along, across - 1)) continue;
        let length = 1, width = 1;
        while (has(along + length, across)) length++;
        if (length < MIN_LENGTH) continue;
        // the width is read where no side street joins: the narrowest of three places
        width = Math.min(...[0.25, 0.5, 0.75].map((f) => {
          let w = 0;
          while (w < 12 && has(along + Math.floor(length * f), across + w)) w++;
          return w;
        }));
        if (width >= 4 && width < length) out.push({ turn, from: along, to: along + length, middle: across + width / 2 });
      }
    }
  }
  return out;
}

const RUT = new THREE.MeshLambertMaterial({ color: "#4c4943" });
const RAIL = new THREE.MeshPhongMaterial({ color: "#8b8f92", shininess: 60 });

export function trafficMeshes(
  s: GameState, street: Set<string>, block: { x: number; y: number; size: number }, height: (x: number, z: number) => number,
  material: THREE.Material, shape: (id: string, r: number, seed: number) => THREE.BufferGeometry,
): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  for (const road of boulevards(street, block)) {
    const spot = (along: number, across: number): [number, number] => road.turn ? [across, along] : [along, across];
    for (const way of [-1, 1]) {
      const lane = road.middle + way * 0.6;
      for (const side of [-0.17, 0.17]) out.push(strip(road, lane + side, spot, height, s.age >= TRAM_AGE ? RAIL : RUT, s.age >= TRAM_AGE ? 0.035 : 0.06));
      const length = road.to - road.from - 2;
      for (let n = 0; n < Math.ceil(length / 14); n++) {
        // a carriage drives one way on its side of the road, and starts again at the end
        const mesh = new THREE.Mesh(shape("caleche", way > 0 ? (road.turn ? 1 : 0) : (road.turn ? 3 : 2), 1 + (n * 2 + (way > 0 ? 1 : 0)) % 5), material);
        mesh.userData.shared = true;
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        const drive = () => {
          const t = (performance.now() / 1000 * SPEED + n * 14 + (way > 0 ? 0 : 7)) % length;
          const [x, z] = spot(way > 0 ? road.from + 1 + t : road.to - 1 - t, lane);
          mesh.position.set(x, height(x, z) + 0.05, z);
          mesh.updateMatrixWorld();
        };
        drive();
        mesh.onBeforeRender = drive;
        out.push(mesh);
      }
    }
  }
  return out;
}

/** A thin line along a boulevard, following the ground. */
function strip(road: Boulevard, across: number, spot: (a: number, c: number) => [number, number], height: (x: number, z: number) => number, material: THREE.Material, width: number): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], index: number[] = [];
  for (let a = road.from + 0.5; a <= road.to - 0.5; a += 0.5) {
    for (const c of [across - width / 2, across + width / 2]) {
      const [x, z] = spot(a, c);
      pos.push(x, height(x, z) + 0.052, z), nor.push(0, 1, 0);
    }
  }
  // the two triangles face up along x and along y alike
  for (let i = 0; i + 3 < pos.length / 3; i += 2) {
    if (road.turn) index.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    else index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return new THREE.Mesh(g, material);
}
