/**
 * Compiled tileset: every face gets an integer id, and the compatibility
 * rules become bitsets, computed once per generation.
 *
 * Ids 0..realCount-1 are the faces of `listFaceKey` (in rotation order).
 * Extra ("virtual") faces such as X X X X for blocked cells or start-only
 * tiles get ids after them: they can be placed, but are never offered as a
 * possibility to an open cell.
 */
import type { BuildingConfig, Face } from "../types.ts";
import { tileLayer } from "../config/model.ts";
import { BitSet } from "./bitset.ts";
import { type Conf, expandRotations, faceKey, opposite } from "./faces.ts";

/** A conf with the id of its face. */
export interface TileConf extends Conf {
  faceId: number;
}

export const UNREACHABLE = 1e9;

export class Tileset {
  readonly faces: Face[] = [];
  /** Number of faces coming from `listFaceKey`. */
  readonly realCount: number;
  /** Every real face: the possibilities of a fresh cell. */
  readonly all: BitSet;
  /** Confs per face id, in rotation order. */
  readonly confs: TileConf[][] = [];
  /** [side][neighbor face id] -> real faces allowed on `side` next to it. */
  readonly support: BitSet[][];
  /** [side] -> faces with a null edge on that side. */
  readonly nullOn: BitSet[];
  /** Faces with no null, bare-layer "" or X edge: they can keep growing. */
  readonly expandable: BitSet;
  /** Per face id: link steps to a face holding a null edge. */
  readonly nullDistance: number[];
  /** Per edge label: link steps to a null edge (null itself = 0). */
  readonly edgeNullDistance = new Map<string, number>();

  private readonly ids = new Map<string, number>();
  private readonly linked = new Map<string, Set<string>>();
  private readonly layerFaces = new Map<string, BitSet>();

  constructor(readonly cfg: BuildingConfig, extraFaces: Face[] = []) {
    for (const conf of expandRotations(cfg.listFaceKey)) this.intern(conf.face, conf);
    this.realCount = this.faces.length;
    extraFaces.forEach((f) => this.intern(f));

    const n = this.faces.length;
    this.all = BitSet.of(n, range(this.realCount));
    this.indexLinks();
    this.support = this.buildSupport();
    this.nullOn = [0, 1, 2, 3].map((s) =>
      BitSet.of(n, range(n).filter((id) => this.faces[id][s] === null))
    );
    this.expandable = BitSet.of(
      n,
      range(this.realCount).filter((id) => {
        const f = this.faces[id];
        return !f.includes(null) && !f.includes("") && !f.includes("X");
      }),
    );
    this.nullDistance = this.computeNullDistances();
    this.computeEdgeNullDistances();
  }

  idOf(face: Face): number | undefined {
    return this.ids.get(faceKey(face));
  }

  /** Attaches the face id to a conf built outside the tileset (start confs). */
  withFaceId(conf: Conf): TileConf {
    return { ...conf, faceId: this.idOf(conf.face)! };
  }

  /** Real faces having a conf of `layer`. */
  facesOfLayer(layer: string): BitSet {
    let b = this.layerFaces.get(layer);
    if (!b) {
      b = new BitSet(this.faces.length);
      for (let id = 0; id < this.realCount; id++) {
        if (this.confs[id].some((c) => confLayer(c) === layer)) b.add(id);
      }
      this.layerFaces.set(layer, b);
    }
    return b;
  }

  /** Confs of every face in `faces`, in id order. */
  confsOf(faces: BitSet): TileConf[] {
    const out: TileConf[] = [];
    for (const id of faces) out.push(...this.confs[id]);
    return out;
  }

  // ---------- compile ----------

  private intern(face: Face, conf?: Conf): number {
    const key = faceKey(face);
    let id = this.ids.get(key);
    if (id === undefined) {
      id = this.faces.length;
      this.ids.set(key, id);
      this.faces.push(face);
      this.confs.push([]);
    }
    if (conf) this.confs[id].push({ ...conf, faceId: id });
    return id;
  }

  private indexLinks(): void {
    const add = (a: string, b: string) => {
      if (!this.linked.has(a)) this.linked.set(a, new Set());
      this.linked.get(a)!.add(b);
    };
    this.cfg.faceLinks.forEach(([a, b]) => {
      add(a, b);
      add(b, a);
    });
  }

  /** Can edge `mine` touch edge `theirs`? null only touches null. */
  private touches(mine: string | null, theirs: string | null): boolean {
    if (theirs === null) return mine === null;
    return mine !== null && (this.linked.get(theirs)?.has(mine) ?? false);
  }

  private buildSupport(): BitSet[][] {
    const n = this.faces.length;
    return [0, 1, 2, 3].map((side) => {
      const byEdge = new Map<string | null, BitSet>();
      return this.faces.map((g) => {
        const theirs = g[opposite(side)];
        let b = byEdge.get(theirs);
        if (!b) {
          b = BitSet.of(
            n,
            range(this.realCount).filter((id) => this.touches(this.faces[id][side], theirs)),
          );
          byEdge.set(theirs, b);
        }
        return b;
      });
    });
  }

  /**
   * Breadth-first from faces with a null edge (distance 0): a face is one
   * step further than the nearest face it can touch on any side.
   */
  private computeNullDistances(): number[] {
    const n = this.realCount;
    const dist = new Array<number>(this.faces.length).fill(UNREACHABLE);
    // reverse edges: g -> faces f that can touch g
    const touchedBy: number[][] = range(n).map(() => []);
    for (let f = 0; f < n; f++) {
      const face = this.faces[f];
      if (face.includes(null)) continue;
      for (let side = 0; side < 4; side++) {
        for (let g = 0; g < n; g++) {
          const o = this.faces[g][opposite(side)];
          if (o !== null && this.touches(o, face[side])) touchedBy[g].push(f);
        }
      }
    }
    const queue: number[] = [];
    for (let id = 0; id < n; id++) {
      if (this.faces[id].includes(null)) {
        dist[id] = 0;
        queue.push(id);
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const g = queue[i];
      for (const f of touchedBy[g]) {
        if (dist[f] === UNREACHABLE) {
          dist[f] = dist[g] + 1;
          queue.push(f);
        }
      }
    }
    return dist;
  }

  /** Edge label -> 1 + null distance of the nearest face it can touch. */
  private computeEdgeNullDistances(): void {
    for (let id = 0; id < this.realCount; id++) {
      for (const label of this.faces[id]) {
        if (label === null || this.edgeNullDistance.has(label)) continue;
        let best = UNREACHABLE;
        for (let g = 0; g < this.realCount; g++) {
          if (this.faces[g].some((o) => o !== null && this.touches(o, label))) {
            best = Math.min(best, this.nullDistance[g] + 1);
          }
        }
        this.edgeNullDistance.set(label, best);
      }
    }
  }
}

export const confLayer = (c: Conf): string => (c.t ? tileLayer(c.t) : "X");

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

