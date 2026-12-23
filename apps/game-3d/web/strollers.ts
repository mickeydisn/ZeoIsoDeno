/**
 * The passers-by of the paved streets: some walk up and down a stretch of pavement, two sit at each café table.
 * Only the drawing (the rules know nothing of them); the figures are the people of the game (herd.ts).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { Herd } from "../../../libs/3d/character/people/herd.ts";
import { HEIGHT } from "../../../libs/3d/character/people/character.ts";
import { lookOfCitizen } from "./folk.ts";
import { shopMeshes } from "./shopFronts.ts";

/** One pavement tile in this many starts a passer-by; fewer as the place rises in rank. */
const EVERY = [4, 4, 4, 3, 2, 1];
/** Tiles a second, the longest stretch walked. */
const SPEED = 0.55, REACH = 14;
const TRADES = ["none", "scholar", "cook", "builder", "none", "farmer"] as const;

export interface Walk {
  from: [number, number];
  /** Unit step along the pavement and its length in tiles. */
  dir: [number, number];
  length: number;
  id: number;
}

/** The walks that start in the block: along the pavement tiles (street on three sides only). Pure. */
export function walks(street: Set<string>, block: { x: number; y: number; size: number }, rank = 0): Walk[] {
  const has = (x: number, y: number) => street.has(tileKey(x, y));
  const open = (x: number, y: number) => [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => !has(x + dx, y + dy));
  const out: Walk[] = [];
  for (let y = block.y; y < block.y + block.size; y++) {
    for (let x = block.x; x < block.x + block.size; x++) {
      const id = Math.abs(x * 31 + y * 17);
      if (!has(x, y) || id % (EVERY[rank] ?? 1)) continue;
      const sides = open(x, y);
      if (sides.length !== 1) continue;
      const dir: [number, number] = sides[0][0] ? [0, 1] : [1, 0];
      let length = 0;
      while (length < REACH && has(x + dir[0] * (length + 1), y + dir[1] * (length + 1)) && open(x + dir[0] * (length + 1), y + dir[1] * (length + 1)).length === 1) length++;
      if (length >= 2) out.push({ from: [x, y], dir, length, id });
    }
  }
  return out;
}

export function strollerMeshes(s: GameState, street: Set<string>, block: { x: number; y: number; size: number }, height: (x: number, z: number) => number): THREE.Mesh[] {
  const paths = walks(street, block, s.city?.rank ?? 0);
  const shops = shopMeshes(s, street, block, height);
  const inside = (x: number, y: number) => x >= block.x && y >= block.y && x < block.x + block.size && y < block.y + block.size;
  const tables = (s.placed ?? []).filter((p) => p.built && p.build === "cafetables" && inside(p.x, p.y));
  const count = paths.length + tables.length * 2;
  if (!count) return shops;
  // an empty mesh that carries the figures: it moves them each time it is drawn
  const herd = new Herd(), carrier = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
  carrier.frustumCulled = false;
  carrier.add(herd.group);
  const stand = new THREE.Matrix4(), turned = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), big = new THREE.Vector3();
  const at = new THREE.Vector3();
  const put = (x: number, y: number, z: number, turn: number, size: number, trade: typeof TRADES[number], id: number, walking: boolean, cycle: number) => {
    stand.compose(at.set(x, y, z), turned.setFromAxisAngle(up, turn), big.setScalar(size / HEIGHT));
    herd.put({ look: lookOfCitizen(trade, 6, id), lod: 1, clip: walking ? "walk" : "sit", cycle }, stand);
  };
  const move = () => {
    const now = performance.now() / 1000;
    for (const w of paths) {
      // up the stretch and back again
      const t = (now * SPEED * (0.8 + (w.id % 5) * 0.1) + w.id) % (w.length * 2), back = t > w.length, d = back ? w.length * 2 - t : t;
      const side = (w.id % 3 - 1) * 0.14;
      const x = w.from[0] + 0.5 + w.dir[0] * d + w.dir[1] * side, z = w.from[1] + 0.5 + w.dir[1] * d + w.dir[0] * side;
      const turn = Math.atan2(w.dir[0], w.dir[1]) + (back ? Math.PI : 0);
      put(x, height(x, z) + 0.085, z, turn, 0.82, TRADES[w.id % TRADES.length], w.id, true, now * 0.9 + w.id * 0.13);
    }
    // two sit face to face, lowered into their chairs
    for (const p of tables) {
      for (const side of [-1, 1]) {
        const x = p.x + 0.5 - 0.25 + side * 0.17, z = p.y + 0.5 - 0.2;
        put(x, height(x, z) - 0.05, z, -side * Math.PI / 2, 0.72, TRADES[(p.id + side + 6) % TRADES.length], p.id * 2 + side, false, now * 0.1 + p.id * 0.3);
      }
    }
    herd.done();
  };
  move();
  carrier.onBeforeRender = move;
  return [...shops, carrier];
}
