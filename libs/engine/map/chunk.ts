import type { Tile } from "./tile.ts";
import type { MapStore } from "./store.ts";
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { log } from "@iso-engine/core/log.ts";
import { applyTileDelta, diffTile, type FlatTileDelta } from "./tileDelta.ts";

/** `CHUNK_SIZE × CHUNK_SIZE` tiles made from the store's source, smoothed with its border. */
export class Chunk {
  readonly size: number = CHUNK_SIZE;
  cx: number;
  cy: number;
  matrix: Tile[][];
  isLoaded: boolean = false;

  get x(): number {
    return this.cx * this.size;
  }
  get y(): number {
    return this.cy * this.size;
  }

  private readonly store: MapStore;

  constructor(store: MapStore, cx: number, cy: number) {
    this.store = store;
    this.cx = cx;
    this.cy = cy;
    const cells = store.source.chunk(cx, cy);
    this.matrix = Array.from({ length: this.size }, () => Array(this.size));
    for (let i = 0; i < this.size; i++) {
      for (let j = 0; j < this.size; j++) {
        this.matrix[i][j] = store.newTile(
          this.x + i,
          this.y + j,
          cx,
          cy,
          cells[i * this.size + j],
        );
      }
    }
  }

  get(x: number, y: number): Tile {
    return this.matrix[x][y];
  }

  /* Delta system for synchronizing tile changes */

  getDeltas(): FlatTileDelta[] {
    const deltas: FlatTileDelta[] = [];
    for (let i = 0; i < this.size; i++) {
      for (let j = 0; j < this.size; j++) {
        const delta = diffTile(this.matrix[i][j]);
        if (delta) deltas.push(delta);
      }
    }
    return deltas;
  }

  applyDeltas(deltas: any[]) {
    this.store.silently(() => this.applyAll(deltas));
  }

  private applyAll(deltas: any[]) {
    deltas.forEach((delta) => {
      try {
        // Ensure positive modulo for negative coordinates
        const rx = ((delta.x % this.size) + this.size) % this.size;
        const ry = ((delta.y % this.size) + this.size) % this.size;

        if (this.matrix[rx] && this.matrix[rx][ry]) {
          applyTileDelta(this.matrix[rx][ry], delta);
        } else {
          log.warn(
            `[Chunk ${this.cx}_${this.cy}] applyDelta target missing for rx:${rx} ry:${ry}`,
          );
        }
      } catch (e) {
        log.error(
          `[Chunk ${this.cx}_${this.cy}] applyDelta error for delta:`,
          delta,
          e,
        );
      }
    });
  }
}
