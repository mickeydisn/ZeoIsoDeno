/** The banks of the canals, laid on the water tiles (labels: libs/engine/asset/isoLife/BRIDGES.md). Pure. */
import { canalLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneGround } from "../../../../../../iso-game/protocol/scene.ts";
import { SIDES, xy } from "./geo.ts";

/** The corners, between two sides. */
const CORNERS: [string, number, number][] = [["N", 1, 1], ["W", -1, 1], ["S", -1, -1], ["E", 1, -1]];

/** An edge on each side that is land, a post where two of them meet, a corner where only the diagonal is land. */
export function canalThings(canals: Record<string, number>, wet: (x: number, y: number) => boolean, bank: "earth" | "wood" | "stone" = "stone"): SceneGround[] {
  return Object.keys(canals).flatMap((k): SceneGround[] => {
    const [x, y] = xy(k);
    const piece = (part: "edge" | "in" | "out", dir: string): SceneGround => ({ kind: "ground", id: `canal:${k}:${part}${dir}`, x, y, look: "cover", joins: 0, label: canalLabel(bank, part), dir: dir as SceneGround["dir"] });
    return [
      ...SIDES.filter((s) => !wet(x + s.dx, y + s.dy)).map((s) => piece("edge", s.dir)),
      ...CORNERS.flatMap(([dir, dx, dy]) => {
        const a = wet(x + dx, y), b = wet(x, y + dy);
        if (!a && !b) return [piece("out", dir)];
        return a && b && !wet(x + dx, y + dy) ? [piece("in", dir)] : [];
      }),
    ];
  });
}
