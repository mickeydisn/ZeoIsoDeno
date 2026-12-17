import type { FactoryMap } from "../factory/factoryMap.ts";
import { Tile } from "./tile.ts";
import { log } from "@engine/core/log.ts";

export class TilesMatrix {
  fm: FactoryMap;
  size: number;
  tiles: Tile[][];
  avgLvl: number;
  x: number = 0;
  y: number = 0;
  tileScaleMod: number;
  rangeX: number[] = [];
  rangeY: number[] = [];

  constructor(
    fm: FactoryMap,
    size: number = 20,
    x: number = 0,
    y: number = 0,
    tileScaleMod: number = 1,
  ) {
    this.fm = fm;
    this.size = size;
    const tile = this.fm.getTile(0, 0);
    this.tiles = Array.from(
      { length: this.size },
      () =>
        Array.from(
          { length: this.size },
          () => tile,
        ),
    );

    this.tileScaleMod = tileScaleMod;
    this.avgLvl = 0;
    this.setCenter(x, y);
    this.update();
  }

  getPos(): [number, number] {
    return [this.x, this.y];
  }

  move(diffx: number, diffy: number): void {
    this.setCenter(this.x + diffx, this.y + diffy);
  }

  setCenter(x: number, y: number): void {
    this.x = x - x % this.tileScaleMod;
    this.y = y - y % this.tileScaleMod;
    this.rangeX = Array.from(
      { length: this.size },
      (_, index) =>
        (this.tileScaleMod * index) -
        (this.tileScaleMod * Math.floor(this.size / 2)) + this.x,
    );
    this.rangeY = Array.from(
      { length: this.size },
      (_, index) =>
        (this.tileScaleMod * index) -
        (this.tileScaleMod * Math.floor(this.size / 2)) + this.y,
    );
    this.update(this.tileScaleMod == 1);
  }

  update(generateChunk: boolean = false): void {
    this.avgLvl = 0;
    let count = 0;
    this.rangeX.forEach((x, idx) => {
      this.rangeY.forEach((y, idy) => {
        const tile = generateChunk
          ? this.fm.getTile(x, y)
          : this.fm.getTileNoGen(x, y);
        if (!tile) {
          log.error("---ERROR", x, y, tile, this);
        } else {
          this.tiles[idx][idy] = tile;
          const weight = this.weight(idx, idy);
          this.avgLvl += tile.lvl * weight;
          count += weight;
        }
      });
    });
    this.avgLvl = count ? this.avgLvl / count : 0;
  }

  protected weight(_idx: number, _idy: number): number {
    return 1;
  }
}



export class TilesMatrixAvg extends TilesMatrix{
  xoff: number = 0;
  yoff: number = 0;
  

  setOff(offx: number, offy: number): void {
    this.xoff = offx / this.tileScaleMod;
    this.yoff = offy / this.tileScaleMod;
  }

  override update(generateChunk: boolean = false): void {
    super.update(generateChunk);
  }

  protected override weight(idx: number, idy: number): number {
    if (idx === 0) return 0.5 - this.xoff;
    if (idx === this.size - 1) return 0.5 + this.xoff;
    if (idy === 0) return 0.5 - this.yoff;
    if (idy === this.size - 1) return 0.5 + this.yoff;
    return 1;
  }
}
