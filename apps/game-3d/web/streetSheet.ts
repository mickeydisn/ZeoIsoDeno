/**
 * The paved streets: from age 6, stone paths laid 2 tiles wide or more become a street with its pavements,
 * kerbs and cobbled carriageway. From 4 tiles wide it is a boulevard: wide pavements planted with trees,
 * lamps and benches. Only the drawing: the rules see the same stone path.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { tileKey } from "@iso-engine/game/graph.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { materialId } from "@iso-engine/generator/voxelBuilding/materials.ts";
import { placeable } from "@iso-game/3d/placeable.ts";
import { WALL_NIGHT } from "../../../iso-game/3d/night.ts";
import type { ChunkWorld } from "../../../iso-game/3d/chunks.ts";
import { trafficMeshes } from "./traffic.ts";
import { strollerMeshes } from "./strollers.ts";

const STREET_AGE = 6;
/** The builds set down on a pavement. */
const ON_PAVEMENT = new Set(["kiosk", "postercolumn", "carriage", "cafetables"]);
/** Squares per tile side of the surface. */
const FINE = 8;

/** The tiles of the things that stand on a pavement, each with its building. Pure. */
export function pavementThings(s: Pick<GameState, "placed">): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of s.placed ?? []) if (ON_PAVEMENT.has(p.build)) for (const c of p.cells) out.set(tileKey(c.x, c.y), p.build);
  return out;
}

/** The tiles drawn as streets: stone paths that are part of a 2 x 2 square of stone. Pure. */
export function streetTiles(s: Pick<GameState, "paths" | "age" | "bridges" | "placed">): Set<string> {
  const out = new Set<string>();
  if (s.age < STREET_AGE) return out;
  // the things standing on a pavement stand on the street too, and never cut it: a tile between two of them stays paved
  const things = pavementThings(s);
  const paved = (k: string) => (s.paths[k] === "stone" || things.has(k)) && !s.bridges?.[k];
  for (const k of [...Object.keys(s.paths), ...things.keys()]) {
    const [x, y] = k.split(",").map(Number);
    const square = [k, tileKey(x + 1, y), tileKey(x, y + 1), tileKey(x + 1, y + 1)];
    if (square.every(paved)) for (const t of square) out.add(t);
  }
  for (const k of things.keys()) out.add(k);
  return out;
}

/** How many street tiles lie in a row through (x, y) along (dx, dy), counted to 4 at most. */
function run(street: Set<string>, x: number, y: number, dx: number, dy: number): number {
  let n = 1;
  for (const side of [1, -1]) for (let i = 1; i < 4 && street.has(tileKey(x + dx * i * side, y + dy * i * side)); i++) n++;
  return Math.min(4, n);
}

const hash = (a: number, b: number) => ((Math.imul(a, 374761393) ^ Math.imul(b, 668265263)) >>> 0) % 1000 / 1000;

/** A point of a square of the surface: east, south, distance to the edge of the street. */
type Corner = [number, number, number];

function edgeDistance(px: number, py: number, outside: [number, number][]): number {
  let d = 9;
  for (const [tx, ty] of outside) d = Math.min(d, Math.hypot(Math.max(tx - px, 0, px - tx - 1), Math.max(ty - py, 0, py - ty - 1)));
  return d;
}

/** The part of a shape further than `at` from the edge (side 1) or nearer (side -1). Pure. */
export function clip(shape: Corner[], at: number, side: 1 | -1): Corner[] {
  const out: Corner[] = [];
  for (let i = 0; i < shape.length; i++) {
    const a = shape[i], b = shape[(i + 1) % shape.length], da = (a[2] - at) * side, db = (b[2] - at) * side;
    if (da >= 0) out.push(a);
    if ((da < 0) !== (db < 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, at]);
    }
  }
  return out;
}

interface Surface { color: string; material: string; y: number }
const PAVEMENT: Surface = { color: "#8d887c", material: "concrete", y: 0.085 };
const KERB: Surface = { color: "#aaa492", material: "plain", y: 0.1 };
const GUTTER: Surface = { color: "#4a4843", material: "paving", y: 0.045 };
const ROAD: Surface = { color: "#716b62", material: "paving", y: 0.045 };

export function streetMeshes(s: GameState, street: Set<string>, block: { x: number; y: number; size: number }, world: ChunkWorld, material: THREE.Material, shadows: boolean): THREE.Mesh[] {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], fx: number[] = [], index: number[] = [];
  const things: THREE.Mesh[] = [], colour = new THREE.Color();
  // neighbour squares share their corners: each height is asked once
  const heights = new Map<number, number>();
  const height = (x: number, z: number) => {
    const at = Math.round(x * FINE) * 1e6 + Math.round(z * FINE);
    let y = heights.get(at);
    if (y === undefined) heights.set(at, y = world.groundAt(x, z)?.y ?? 0);
    return y;
  };
  for (let y = block.y; y < block.y + block.size; y++) {
    for (let x = block.x; x < block.x + block.size; x++) {
      if (!street.has(tileKey(x, y))) continue;
      const wide = run(street, x, y, 1, 0) >= 4 && run(street, x, y, 0, 1) >= 4;
      const pave = wide ? 1 : 0.45;
      // the tiles around that are not street: the pavement follows them
      const outside: [number, number][] = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!street.has(tileKey(x + dx, y + dy))) outside.push([x + dx, y + dy]);
      const ground = world.groundAt(x + 0.5, y + 0.5)?.y ?? 0;
      for (let j = 0; j < FINE; j++) {
        for (let i = 0; i < FINE; i++) {
          const px = x + (i + 0.5) / FINE, py = y + (j + 0.5) / FINE;
          const x0 = x + i / FINE, z0 = y + j / FINE;
          const corners = [[x0, z0], [x0 + 1 / FINE, z0], [x0 + 1 / FINE, z0 + 1 / FINE], [x0, z0 + 1 / FINE]].map(([cx, cz]): Corner => [cx, cz, edgeDistance(cx, cz, outside)]);
          const d = edgeDistance(px, py, outside);
          // the square is cut along the true lines of the kerb and the gutter: smooth curves, no steps
          for (const [k, lo, hi] of [[PAVEMENT, -1, pave], [KERB, pave, pave + 0.13], [GUTTER, pave + 0.13, pave + 0.26], [ROAD, pave + 0.26, 99]] as const) {
          const shape = clip(clip(corners, lo, 1), hi, -1);
          if (shape.length < 3) continue;
          // slabs and patches: each a little different, never one flat colour
          const slab = k === PAVEMENT ? hash(Math.floor(px * 2.6), Math.floor(py * 2.6)) : 0.5 + 0.2 * Math.sin(px * 1.7 + Math.sin(py * 2.3)) * Math.sin(py * 1.3);
          colour.set(k.color).multiplyScalar(0.9 + 0.2 * slab);
          if (k === PAVEMENT && ((px * 2.6) % 1 < 0.13 || (py * 2.6) % 1 < 0.13)) colour.multiplyScalar(0.82);
          // the wheels polished two soft tracks along the kerbs
          if (k === ROAD) colour.multiplyScalar(1 - 0.2 * Math.exp(-(((d - pave - 0.65) / 0.17) ** 2)));
          const first = pos.length / 3, mat = materialId(k.material);
          for (const [vx, vz] of shape) {
            pos.push(vx, height(vx, vz) + k.y, vz), nor.push(0, 1, 0), col.push(colour.r, colour.g, colour.b), fx.push(mat, slab, 0, 1);
          }
          for (let v = 2; v < shape.length; v++) index.push(first, first + v, first + v - 1);
          }
        }
      }
      things.push(...furniture(street, x, y, wide, ground, world, material, shadows));
    }
  }
  things.push(...trafficMeshes(s, street, block, height, material, shape), ...strollerMeshes(s, street, block, height));
  if (!pos.length) return things;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aFx", new THREE.Float32BufferAttribute(fx, 4));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = shadows;
  return [mesh, ...things];
}

/** The pool of light under a lamp at night: a soft warm disc, faded to nothing by day. */
const HALO = new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2);
HALO.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: HALO.getAttribute("position").count }, (_, i) => (i ? [0, 0, 0] : [0.78, 0.52, 0.2])).flat(), 3));
const HALO_MATERIAL = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

const shapes = new Map<string, THREE.BufferGeometry>();
function shape(id: string, r: number, seed: number): THREE.BufferGeometry {
  const key = `${id}|${r}|${seed}`;
  let g = shapes.get(key);
  if (!g) {
    const m = placeable(id, { x: 0, y: 0, r, seed });
    g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
    g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
    g.setAttribute("aFx", new THREE.BufferAttribute(m.fx!, 4));
    g.setIndex(new THREE.BufferAttribute(m.index, 1));
    shapes.set(key, g);
  }
  return g;
}

let clipped: THREE.BufferGeometry | undefined;
/** The street tree with its crown cut square and flat, as along the avenues. */
function trimmedTree(): THREE.BufferGeometry {
  if (clipped) return clipped;
  clipped = shape("arbre_rue", 0, 1).clone();
  const p = clipped.getAttribute("position") as THREE.BufferAttribute;
  const cut = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.68) p.setXYZ(i, cut(p.getX(i), -0.3, 0.3), cut(p.getY(i), 0.74, 1.2), cut(p.getZ(i), -0.3, 0.3));
  clipped.computeVertexNormals();
  return clipped;
}

/** The trees, lamps and benches the pavement grows by itself, on the side of a tile that leaves the street. */
function furniture(street: Set<string>, x: number, y: number, wide: boolean, ground: number, world: ChunkWorld, material: THREE.Material, shadows: boolean): THREE.Mesh[] {
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => !street.has(tileKey(x + dx, y + dy)));
  if (sides.length !== 1) return []; // not the middle of a crossing, not a corner
  const [dx, dy] = sides[0], along = Math.abs(dx ? y : x);
  const id = wide ? (along % 2 === 0 ? "arbre_rue" : along % 4 === 1 ? "reverbere" : along % 8 === 3 ? "banc_rue" : "") : (along % 5 === 2 ? "reverbere" : "");
  if (!id) return [];
  // a bench turns its back to the road
  const r = id === "banc_rue" ? (dy === -1 ? 0 : dy === 1 ? 2 : dx === 1 ? 1 : 3) : 0;
  // a whole stretch of a side is trimmed square, the next one grows free
  const trimmed = Math.floor(along / 12) % 2 === 0;
  const mesh = new THREE.Mesh(id === "arbre_rue" && trimmed ? trimmedTree() : shape(id, r, 1), material);
  if (id === "arbre_rue" && !trimmed) mesh.scale.setScalar(0.92 + 0.16 * hash(x, y));
  const out = wide ? 0.18 : -0.3; // towards the road on a boulevard, against the houses in a narrow street
  mesh.position.set(x + 0.5 - dx * out, ground + 0.085, y + 0.5 - dy * out);
  mesh.castShadow = mesh.receiveShadow = shadows;
  mesh.userData.shared = true;
  if (id !== "reverbere") return [mesh];
  const halo = new THREE.Mesh(HALO, HALO_MATERIAL);
  halo.position.set(mesh.position.x, ground + 0.12, mesh.position.z);
  halo.userData.shared = true;
  halo.onBeforeRender = () => void (HALO_MATERIAL.opacity = WALL_NIGHT.value);
  return [mesh, halo];
}
