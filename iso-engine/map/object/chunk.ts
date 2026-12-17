import { Tile } from "./tile.ts";
import type { FactoryMap } from "../factory/factoryMap.ts";

import { CHUNK_SIZE } from "./const.ts";
export { CHUNK_SIZE };

export type BaseTile = {
  x: number;
  y: number;
  lvl: number;
};

export class BaseChunk<ITile extends BaseTile> {
  size: number = CHUNK_SIZE;
  cx: number;
  cy: number;
  matrix: ITile[][];
  loaded: boolean = false;

  get x(): number {
    return this.cx * this.size;
  }
  get y(): number {
    return this.cy * this.size;
  }

  constructor(cx: number, cy: number) {
    this.cx = cx;
    this.cy = cy;
    this.matrix = Array.from(
      { length: this.size },
      () => Array(this.size).fill(null),
    );
  }

  get(x: number, y: number): ITile {
    return this.matrix[x][y];
  }
}

/** A chunk of tiles made by the map generator (libs/engine/generator/map), smoothed with its border. */
export class ChunkGen extends BaseChunk<Tile> {
  constructor(fm: FactoryMap, cx: number, cy: number) {
    super(cx, cy);
    const cells = fm.gen.chunk(cx, cy);
    for (let i = 0; i < this.size; i++) {
      for (let j = 0; j < this.size; j++) {
        this.matrix[i][j] = new Tile(fm, this.x + i, this.y + j, cx, cy, cells[i * this.size + j]);
      }
    }
  }
}

export class Chunk extends ChunkGen {
  isLoaded: boolean = false;
  /* Delta system for synchronizing tile changes */

  getDeltas(): any[] {
    const deltas: any[] = [];
    for (let i = 0; i < this.size; i++) {
      for (let j = 0; j < this.size; j++) {
        const tile = this.matrix[i][j];
        if (tile.checkDirty()) {
          const delta = tile.toDeltaJson();
          if (delta) deltas.push(delta);
        }
      }
    }
    return deltas;
  }

  applyDeltas(deltas: any[]) {
    deltas.forEach((delta) => {
      try {
        // Ensure positive modulo for negative coordinates
        const rx = ((delta.x % this.size) + this.size) % this.size;
        const ry = ((delta.y % this.size) + this.size) % this.size;

        // Normalize color to RGBA array if present
        if (delta.color !== undefined) {
          const arr = Array.isArray(delta.color)
            ? delta.color.slice()
            : Array.from(delta.color);
          if (arr.length === 3) arr.push(255);
          delta.color = arr;
        }

        // No `items` key means the items were not changed: keep the
        // generated ones. Removed items are saved as `items: []`.

        if (this.matrix[rx] && this.matrix[rx][ry]) {
          this.matrix[rx][ry].applyDelta(delta);
        } else {
          console.warn(
            `[Chunk ${this.cx}_${this.cy}] applyDelta target missing for rx:${rx} ry:${ry}`,
          );
        }
      } catch (e) {
        console.error(
          `[Chunk ${this.cx}_${this.cy}] applyDelta error for delta:`,
          delta,
          e,
        );
      }
    });
  }
}
