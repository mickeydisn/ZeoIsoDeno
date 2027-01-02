/**
 * What a kit in hand shows on the map: the track it would lay (green) or why not (red), its anchor, its ways in and out;
 * while copying, the rectangle and what it takes. Only its own group is rebuilt, at each move of a finger.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Box, End, Grab, Put } from "./kits.ts";
import { build, type Built, centre } from "./shape.ts";
import { Solid } from "./solid.ts";
import { dirOf } from "./ground.ts";
import { type Dir, fallFor, type Piece, type Plant, spanOf, type Track } from "./types.ts";

export type Sight =
  | { kind: "put"; put: Put; at: { line: number; end: 0 | 1 } }
  | { kind: "grab"; box?: Box; grab?: Grab; ends: readonly End[]; at?: { line: number; end: 0 | 1 } };

const GOOD = 0x7dffb0, BAD = 0xff5a4d, COPY = 0x4fd8ff, IN = 0x35d873, OUT = 0xff4b3e, ANCHOR = 0xffd21a;
const ALONG: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const skin = (opacity: number, depthTest: boolean) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthTest, depthWrite: false, side: THREE.DoubleSide });

/** The runs of the pieces that are on the map, each as a loose track of its own. */
function runs(p: Plant, line: { first: Dir; path: readonly Piece[] }): Track[] {
  const out: Track[] = [], on = (q: Piece) => q.cell >= 0 && q.h >= 0;
  for (let k = 0; k < line.path.length; k++) {
    if (!on(line.path[k])) continue;
    let n = k;
    while (n < line.path.length && on(line.path[n])) n++;
    const path = line.path.slice(k, n), first = k && path.length > 1 ? dirOf(p.grid, path[0].cell, path[1].cell) : line.first;
    out.push({ id: -1 - out.length, from: { port: -1 }, first, path, riders: [], stuck: "", stuckAt: 0 });
    k = n;
  }
  return out;
}
/** An arrow the way one would go, as in ghosts.ts; `along`: how far from the middle of the tile. */
function arrow(out: Solid, p: Plant, cell: number, h: number, way: Dir, hex: number, along: number): void {
  const [cx, cy, z0] = centre(p, cell, h), [dx, dy] = ALONG[way], x = cx + dx * along, y = cy + dy * along, z = z0 + 0.14;
  out.quad(hex, [x + dx * 0.36, y + dy * 0.36, z], [x - dx * 0.1 - dy * 0.28, y - dy * 0.1 + dx * 0.28, z], [x + dx * 0.04, y + dy * 0.04, z], [x - dx * 0.1 + dy * 0.28, y - dy * 0.1 - dx * 0.28, z]);
}
function plate(out: Solid, x: number, y: number, z: number, hex: number, r: number): void {
  out.quad(hex, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]);
}

export class KitGhosts {
  readonly group = new THREE.Group();
  /** The track: faint through the buildings, clear where it is in sight. */
  private faint = skin(0.25, false);
  private front = skin(0.9, true);
  private over = skin(0.95, false);
  private fill = skin(0.25, true);

  show(p: Plant, sight: Sight | undefined): void {
    this.clear();
    if (!sight) return;
    const track: Built = { deck: new Solid(), frame: new Solid() }, fill = new Solid(), marks = new Solid();
    if (sight.kind === "put") this.put(p, sight, track, marks);
    else this.grab(p, sight, track, fill, marks);
    const mesh = (s: Solid, material: THREE.Material, order: number, g = s.geometry()) => {
      if (s.empty) return;
      const m = new THREE.Mesh(g, material);
      m.frustumCulled = false, m.renderOrder = order, this.group.add(m);
    };
    for (const s of [track.deck, track.frame]) {
      if (s.empty) continue;
      const g = s.geometry();
      if (sight.kind === "put") mesh(s, this.faint, 5, g), mesh(s, this.front, 6, g);
      else mesh(s, this.over, 6, g);
    }
    mesh(fill, this.fill, 5), mesh(marks, this.over, 7);
  }

  private put(p: Plant, { put, at }: Extract<Sight, { kind: "put" }>, track: Built, marks: Solid): void {
    const hex = put.why ? BAD : GOOD, side = put.why ? 0x9a3a34 : 0x2f8a5c;
    for (const cell of put.bad) {
      if (cell < 0) continue;
      const [x, y] = centre(p, cell, 0);
      plate(marks, x, y, p.grid.level[cell] * LEVEL_Z + 0.06, BAD, 0.47);
    }
    if (put.cell >= 0) {
      const [x, y, z] = centre(p, put.cell, put.base);
      plate(marks, x, y, z + 0.06, ANCHOR, at.end ? 0.28 : 0.3);
    }
    for (const line of put.lines) {
      for (const t of runs(p, line)) build(p, t, track, { rail: hex, side, deck: hex });
      const a = line.path[0], z = line.path[line.path.length - 1];
      if (!a) continue;
      if (a.cell >= 0 && a.h >= 0) arrow(marks, p, a.cell, a.h, line.first, IN, -0.2);
      if (z.cell >= 0 && z.h >= 0) {
        const before = line.path[line.path.length - 2];
        const way = z.face ?? (before && before.cell >= 0 ? dirOf(p.grid, before.cell, z.cell) : line.first);
        const [x, y, h] = centre(p, z.cell, z.h - fallFor(z)), far = spanOf(z.make) - 1 + 0.25;
        // (the tip of a long one is some tiles further on)
        const [dx, dy] = ALONG[way], tx = x + dx * far, ty = y + dy * far;
        marks.quad(OUT, [tx + dx * 0.36, ty + dy * 0.36, h + 0.14], [tx - dx * 0.1 - dy * 0.28, ty - dy * 0.1 + dx * 0.28, h + 0.14], [tx + dx * 0.04, ty + dy * 0.04, h + 0.14], [tx - dx * 0.1 + dy * 0.28, ty - dy * 0.1 - dx * 0.28, h + 0.14]);
      }
    }
  }

  private grab(p: Plant, { box, grab, ends, at }: Extract<Sight, { kind: "grab" }>, track: Built, fill: Solid, marks: Solid): void {
    if (box) {
      // (on the ground, following the level of each tile; the edge as View.zones of « Les Foyers »)
      const { x, y, w, h, level } = p.grid, e = 0.045;
      const i0 = Math.max(0, Math.min(box.x0, box.x1)), i1 = Math.min(w - 1, Math.max(box.x0, box.x1));
      const j0 = Math.max(0, Math.min(box.y0, box.y1)), j1 = Math.min(h - 1, Math.max(box.y0, box.y1));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const cell = j * w + i;
          if (level[cell] < 0) continue;
          const cx = x + i + 0.5, cy = y + j + 0.5, z = level[cell] * LEVEL_Z + 0.06;
          if (!p.house.has(cell)) plate(fill, cx, cy, z, COPY, 0.5);
          for (const [dx, dy, out] of [[1, 0, i === i1], [0, 1, j === j1], [-1, 0, i === i0], [0, -1, j === j0]] as const) {
            if (!out) continue;
            const u = cx + dx * 0.5, v = cy + dy * 0.5, a = dx ? e : 0.5, b = dy ? e : 0.5;
            marks.box(COPY, u - a, v - b, z, u + a, v + b, z + 0.05);
          }
        }
      }
    }
    for (const line of grab?.lines ?? []) {
      for (const t of runs(p, line)) build(p, t, track, { rail: COPY, side: 0x2a7f99, deck: COPY });
    }
    // (the anchor last, over the others)
    const chosen = (e: End) => !!at && e.line === at.line && e.end === at.end;
    for (const e of [...ends].sort((a, b) => Number(chosen(a)) - Number(chosen(b)))) {
      if (e.cell < 0) continue;
      const [cx, cy, cz] = centre(p, e.cell, e.h), [dx, dy] = ALONG[e.d], k = e.end ? 0.25 : -0.25;
      const x = cx + dx * k, y = cy + dy * k, z = cz + 0.3, r = chosen(e) ? 0.3 : 0.2;
      if (chosen(e)) marks.round(0xffffff, x, y, z, z, r + 0.1, r + 0.1, 12);
      marks.round(e.end ? OUT : IN, x, y, z, z, r, r, 12);
    }
  }

  /** What was shown goes; one geometry may serve two meshes. */
  private clear(): void {
    for (const g of new Set(this.group.children.map((m) => (m as THREE.Mesh).geometry))) g.dispose();
    this.group.clear();
  }

  close(): void {
    this.clear();
    for (const m of [this.faint, this.front, this.over, this.fill]) m.dispose();
  }
}
