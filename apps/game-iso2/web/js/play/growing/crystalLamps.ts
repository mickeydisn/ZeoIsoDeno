/**
 * The crystal lamps of the quarters, drawn as the lamps set alone are (things/townThings.ts): their picture, and over it
 * at night the one of what shines. The page leaves out the kit tile of the quarter under them (iso-game/page/growings.ts).
 */
import { modelOf } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { SceneThing } from "@iso-game/protocol/scene.ts";

/** `rising`: the tiles ("x,y") a growth scene is drawing, its lamps with them. */
export function crystalLamps(s: GameState, rules: Rules, rising: ReadonlySet<string>): SceneThing[] {
  return s.placed.flatMap((p): SceneThing[] => {
    const def = (p.built || p.stage === undefined) && p.part?.kind === "crystal" && rules.builds.find((b) => b.id === p.build);
    const model = def && modelOf(def, p.id, Math.max(s.age, def.age));
    if (!model) return [];
    const over = [{ label: `lit_${model}`, dx: 0, dy: 0, glow: true }];
    return p.cells.filter((c) => !rising.has(`${c.x},${c.y}`)).map((c, i): SceneThing => ({ kind: "sprite", id: `crystal-${p.id}-${i}`, label: `bld_${model}`, x: c.x, y: c.y, w: 1, h: 1, dir: "NE", fades: false, over }));
  });
}
