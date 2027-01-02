/** What is not built yet: the ghost of a building in hand, and the buildings that grow. */
import type { SceneMark } from "@iso-game/protocol/scene.ts";
import { depthOf } from "../../../../libs/engine/generator/building/growEffect/mod.ts";
import type { GroundPictures } from "../ground/groundPictures.ts";
import { Growths } from "./growths.ts";
import type { Jobs } from "../jobs.ts";
import type { SceneLand } from "../ground/land.ts";
import type { Mend } from "../ground/mend.ts";
import { groundLevel, type Pictures } from "../sheets/pictures.ts";
import type { SceneScreen } from "../camera/screen.ts";
import type { SceneSheets } from "../sheets/sheets.ts";
import type { Tints } from "../sheets/tints.ts";

/** Room for what grows on a tile, px at zoom 1 round its front corner: beside, above, below. */
const GROWTH_SIDE = 64, GROWTH_UP = 170, GROWTH_LOW = 8;

export class Growing {
  readonly growths = new Growths();

  constructor(
    private land: SceneLand,
    private ground: GroundPictures,
    private sheets: SceneSheets,
    private jobs: Jobs,
    private pictures: Pictures,
    private mend: Mend,
    private tints: Tints,
  ) {}

  ghost(screen: SceneScreen, g: Extract<SceneMark, { shape: "ghost" }>): void {
    let cell = this.sheets.cell(g.label, g.dir, g.frame ?? 0);
    if (!cell) return;
    if (!g.ok) cell = this.tints.of(cell, "#ff3020");
    const z = groundLevel(this.land, g.x, g.y, g.w, g.h);
    this.pictures.level = null;
    this.pictures.picture(screen, cell, screen.x(g.x, g.y), screen.y(g.x, g.y, z) - (g.up ?? 0) * screen.zoom, g.w, g.h, g.x + g.y, 0.75, true);
  }

  /** A building that grows, or the ground marked for it: its pictures and its smoke, each at its depth. True while it moves. */
  growth(screen: SceneScreen, m: Extract<SceneMark, { shape: "growth" | "site" }>, now: number): boolean {
    // each on the level of its tile, as the land holds them once built
    const at = (x: number, y: number) => this.land.level(Math.round(x), Math.round(y)), shown = this.growths.pieces(m, now, (b) => screen.sees(b.x - 1, b.y - 1, b.w + 2, b.h + 2, 40, 20));
    if (!shown) return false;
    // far away the land holds its plants and walls in pictures: those before a tile that changes are drawn again
    if (this.ground.far) {
      const up = shown.pieces.reduce((most, p) => p.kind === "picture" ? Math.max(most, p.up) : most, 0) + GROWTH_UP;
      for (const t of shown.plan?.turns ?? []) {
        const x = screen.x(t.x, t.y), y = screen.y(t.x, t.y, at(t.x, t.y)), q = screen.zoom;
        const patch = this.mend.patches.push({ l: Math.floor(x - GROWTH_SIDE * q), t: Math.floor(y - up * q), r: Math.ceil(x + GROWTH_SIDE * q), b: Math.ceil(y + GROWTH_LOW * q) }) - 1;
        this.mend.plantsBefore(t.x, t.y, 1, 1, patch, this.ground.highest);
      }
    }
    for (const p of shown.pieces) {
      // a cloud or a post stands in its tile, a picture at its corner
      const z = p.kind === "picture" ? at(p.x, p.y) : this.land.level(Math.floor(p.x), Math.floor(p.y));
      const x = screen.x(p.x, p.y), y = screen.y(p.x, p.y, z);
      if (p.kind === "picture") {
        const cell = this.sheets.named(p.key);
        if (cell) this.pictures.slice(screen, cell, x, y - p.up * screen.zoom, p);
        continue;
      }
      // too small to be seen
      if (p.look === "chip" && this.pictures.sight(screen) < 0.4) continue;
      const j = this.jobs.next(depthOf(p), 1);
      j.shape = p, j.dx = x, j.dy = y;
    }
    return !!shown.moving;
  }
}
