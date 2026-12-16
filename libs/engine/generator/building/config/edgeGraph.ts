/**
 * Graph of edge labels. One step is either
 * - a link (faceLinks: the label on the other side of a cell border), or
 * - a tile (another edge of a tile that has this label).
 * A null edge is the node NULL_EDGE, joined to the labels of tiles with a
 * null edge. Disabled links are not part of the graph.
 */
import type { BuildingConfig } from "../types.ts";
import { allLabels } from "./labels.ts";

export const NULL_EDGE = "∅";

export class EdgeGraph {
  private readonly adj = new Map<string, Set<string>>();

  constructor(cfg: BuildingConfig) {
    [NULL_EDGE, ...allLabels(cfg)].forEach((l) => this.adj.set(l, new Set()));
    const join = (a: string, b: string) => {
      if (a === b) return;
      this.node(a).add(b);
      this.node(b).add(a);
    };
    cfg.faceLinks.forEach(([a, b]) => join(a, b));
    cfg.listFaceKey.forEach((t) => {
      const ends = [...new Set(t.face.map((l) => l ?? NULL_EDGE))];
      ends.forEach((a, i) => ends.slice(i + 1).forEach((b) => join(a, b)));
    });
  }

  private node(label: string): Set<string> {
    let set = this.adj.get(label);
    if (!set) this.adj.set(label, (set = new Set()));
    return set;
  }

  /**
   * Steps from the nearest source to every reachable label (BFS). Paths do
   * not go through a null edge unless it is a source.
   */
  distancesFrom(sources: Iterable<string>): Map<string, number> {
    const dist = new Map<string, number>();
    let ring: string[] = [];
    for (const s of sources) {
      if (this.adj.has(s) && !dist.has(s)) {
        dist.set(s, 0);
        ring.push(s);
      }
    }
    for (let d = 1; ring.length; d++) {
      const next: string[] = [];
      for (const l of ring) {
        if (l === NULL_EDGE && d > 1) continue;
        for (const n of this.adj.get(l)!) {
          if (dist.has(n)) continue;
          dist.set(n, d);
          next.push(n);
        }
      }
      ring = next;
    }
    return dist;
  }
}
