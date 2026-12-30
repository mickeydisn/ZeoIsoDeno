/** The relief drawn on the 2D page: the banks and low walls of the graded land, and the sizes a town needs. Pure. */
import { LANDS } from "../../../../../../libs/engine/asset/isoLife/land/ground.ts";
import { landKind } from "../../../../../../libs/engine/asset/isoLife/land/landKinds.ts";
import type { SceneGround } from "../../../../../../iso-game/protocol/scene.ts";
import { footprintOf } from "../../../../../../libs/engine/game/sites/footprints.ts";
import type { SizeOf } from "../../../../../../libs/engine/game/towns/townPlan.ts";
import type { Rules } from "../../../../../../libs/engine/game/types.ts";
import { isSnowy } from "../../../../../../libs/engine/asset/isoLife/land/trees.ts";
import type { LandIso } from "./landIso.ts";
import { xy } from "../network/geo.ts";
import { type Earthworks, earthSides } from "../network/paths.ts";

/** The ground of the tile, for the sides of the earth moved: rock stays rock, with no rim of grass. */
function coverOf(land: LandIso, x: number, y: number): "stone" | "dirt" | "sand" | "grass" | "snow" {
  if (isSnowy(land.land.colorAt(x, y))) return "snow";
  const kind = LANDS[landKind(land.land.biomeName(x, y), false, true)];
  return kind ?? "grass";
}

const around = (x: number, y: number) => [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => `${x + dx},${y + dy}`);

/**
 * A stone bank under a raised tile, the wall of earth above a dug one (pictures of libs/engine/asset/isoLife/ways/relief.ts).
 * `banks`: the ground of the canals, eased in grass. Kept by moved tile: in a big city they are tens of thousands, and
 * only those about a change are worked out again.
 */
export class Banks2D {
  private parts = new Map<string, SceneGround[]>();
  private kept = new Set<string>();

  /** `changed`: the tiles whose level changed since the last time; null: all of them again. */
  things(land: LandIso, banks: Record<string, unknown>, changed: Iterable<string> | null): SceneGround[] {
    const look = { level: (x: number, y: number) => land.levelAt(x, y), cover: (x: number, y: number) => coverOf(land, x, y) };
    const moved = { has: (k: string) => !(k in banks) && land.land.movedAt(...xy(k)) !== undefined };
    const piecesOf = (works: Earthworks) => {
      for (const [k, work] of works) {
        const pieces = earthSides(new Map([[k, work]]), look, moved);
        if (pieces.length) this.parts.set(k, pieces);
      }
    };
    const kept = new Set(Object.keys(banks));
    if (!changed) {
      this.parts.clear();
      piecesOf(new Map([...land.land.works()].filter(([k]) => !(k in banks))));
    } else {
      const about = new Set<string>();
      for (const k of changed) for (const n of around(...xy(k))) about.add(n);
      for (const k of [...kept, ...this.kept]) if (kept.has(k) !== this.kept.has(k)) for (const n of around(...xy(k))) about.add(n);
      const works: Earthworks = new Map();
      for (const k of about) {
        this.parts.delete(k);
        const work = k in banks ? undefined : land.land.workAt(...xy(k));
        if (work) works.set(k, work);
      }
      piecesOf(works);
    }
    this.kept = kept;
    const out: SceneGround[] = [];
    for (const list of this.parts.values()) for (const piece of list) out.push(piece);
    return out;
  }
}

/** The tiles of each building of a town plan. */
export const townSizes = (rules: Rules): SizeOf => (build) =>
  footprintOf(rules.builds.find((b) => b.id === build)?.building ?? build) ?? { w: 2, h: 2 };
