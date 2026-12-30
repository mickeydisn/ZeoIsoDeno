/** The tiles of the outposts have no sheet: they are drawn, by another worker or here a few between two pictures. */
import { type OutpostCell, outpostCell } from "@iso-engine/generator/voxelBuilding/places/outpostSprite.ts";
import type { Cell } from "../sheets/cellCut.ts";

/** Milliseconds spent drawing outpost tiles between two pictures. */
const DRAW_SLICE = 12;
/** Milliseconds between two looks at the outpost tiles another worker sends. */
const TOLD = 250;

export class OutpostCells {
  private spent = 0;
  /** Another worker draws them (its answer: `made`): the first of one takes 200 ms. Without it they are drawn here. */
  ask: ((name: string) => void) | null = null;
  /** Asked and not answered yet; unknown to the other worker. */
  private asked = new Set<string>();
  private unknown = new Set<string>();
  private toldAt = 0;

  constructor(private keep: (name: string, made: OutpostCell) => Cell, private loaded: () => void) {}

  /** The other worker drew it; null: there is no such tile, it is not asked again. */
  made(name: string, made: OutpostCell | null): void {
    this.asked.delete(name);
    if (made) this.keep(name, made);
    else this.unknown.add(name);
    // some at a time: the land is painted again for them
    const now = performance.now();
    if (this.asked.size && now - this.toldAt < TOLD) return;
    this.toldAt = now;
    this.loaded();
  }

  /** The cell of a tile not kept yet; null: asked, or in a next picture. */
  draw(name: string): Cell | null {
    if (this.ask) {
      if (!this.asked.has(name) && !this.unknown.has(name)) this.asked.add(name), this.ask(name);
      return null;
    }
    if (this.spent > DRAW_SLICE) return null;
    if (!this.spent) {
      setTimeout(() => {
        const left = this.spent > DRAW_SLICE;
        this.spent = 0;
        if (left) this.loaded();
      });
    }
    const start = performance.now(), made = outpostCell(name);
    if (!made) return null;
    const kept = this.keep(name, made);
    this.spent += Math.max(0.1, performance.now() - start);
    return kept;
  }
}
