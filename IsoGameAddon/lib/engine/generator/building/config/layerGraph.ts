/**
 * Layer graph: one node per layer, an edge between two layers when a
 * faceLink joins one of their labels. Rooted at the empty layer X.
 * Grow phases use it to weight layers around their target.
 */
import type { BuildingConfig, GrowBias } from "../types.ts";
import { allLabels, layerOf } from "./labels.ts";

/** The outside / empty layer, root of the graph. */
export const EMPTY_LAYER = "X";

/** Weight multiplier of the target layer itself. */
export const TARGET_BOOST = 128;

export class LayerGraph {
  readonly layers: string[];
  private readonly adj = new Map<string, Set<string>>();
  private readonly distCache = new Map<string, Record<string, number>>();

  constructor(cfg: BuildingConfig) {
    const all = new Set(allLabels(cfg).map(layerOf));
    Object.keys(cfg.layerColor || {}).forEach((k) => all.add(k));
    this.layers = [...all];
    all.forEach((l) => this.adj.set(l, new Set()));
    cfg.faceLinks.forEach(([a, b]) => {
      const x = layerOf(a), y = layerOf(b);
      if (x !== y && this.adj.has(x) && this.adj.has(y)) {
        this.adj.get(x)!.add(y);
        this.adj.get(y)!.add(x);
      }
    });
  }

  /** The root used for depth: X, else the first layer. */
  get root(): string | undefined {
    return this.adj.has(EMPTY_LAYER) ? EMPTY_LAYER : this.layers[0];
  }

  neighbors(layer: string): ReadonlySet<string> {
    return this.adj.get(layer) ?? new Set();
  }

  /** Link steps from `from` (default: root) to every reachable layer. */
  distances(from?: string): Record<string, number> {
    const start = from && this.adj.has(from) ? from : this.root;
    const key = start ?? "";
    const cached = this.distCache.get(key);
    if (cached) return cached;
    const d: Record<string, number> = {};
    if (start !== undefined) {
      d[start] = 0;
      const queue = [start];
      for (let i = 0; i < queue.length; i++) {
        const cur = queue[i];
        this.adj.get(cur)!.forEach((n) => {
          if (d[n] === undefined) {
            d[n] = d[cur] + 1;
            queue.push(n);
          }
        });
      }
    }
    this.distCache.set(key, d);
    return d;
  }

  /**
   * Inner layer: on a shortest path from X to the target (dampened by
   * `reach`). Side branches that are merely closer to X are not inner.
   */
  isInner(layer: string, target: string): boolean {
    const dX = this.distances(), dT = this.distances(target);
    if (layer === target || dX[layer] === undefined || dT[layer] === undefined) return false;
    return dX[layer] + dT[layer] === dX[target];
  }

  /**
   * Outer layer: a shortest path from X to it passes through the target
   * (dampened by `contain`). Side branches that are merely deeper are not outer.
   */
  isOuter(layer: string, target: string): boolean {
    const dX = this.distances(), dT = this.distances(target);
    if (layer === target || dX[layer] === undefined || dT[layer] === undefined) return false;
    return dX[target] !== undefined && dX[layer] === dX[target] + dT[layer];
  }

  /**
   * Weight multiplier per layer for a grow phase:
   * TARGET_BOOST / base^(steps from target), base 2, or 4 on the dampened side.
   * Layers not linked to the target get 1. Null when there is no target.
   */
  multipliers(target: string, bias: GrowBias): Record<string, number> | null {
    if (!target) return null;
    const dT = this.distances(target);
    const dampInner = bias === "reach" || bias === "focus";
    const dampOuter = bias === "contain" || bias === "focus";
    const mult: Record<string, number> = {};
    for (const l of this.layers) {
      if (dT[l] === undefined) {
        mult[l] = 1;
        continue;
      }
      const damped = (dampInner && this.isInner(l, target)) ||
        (dampOuter && this.isOuter(l, target));
      mult[l] = Math.max(1, TARGET_BOOST / (damped ? 4 : 2) ** dT[l]);
    }
    return mult;
  }
}
