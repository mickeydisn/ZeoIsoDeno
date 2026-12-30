/** What is under the feet and in the way: water, bridges, trunks, buildings, people. */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { Solids } from "../../../../../../libs/engine/game/people/solids.ts";
import type { GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import { solidOf } from "../../../../../../libs/engine/game/day/seats.ts";
import { isTownTotem, totemSolidTiles } from "../../../../../../libs/engine/game/goals/totem.ts";
import type { Growings } from "../../../../../../iso-game/page/growings.ts";
import { boxOf } from "../hand/marks.ts";
import { footLift } from "../network/climb.ts";
import { monoSolids } from "../network/mono.ts";
import type { People } from "../people/people.ts";
import type { SceneIsoParts } from "../scene/sceneIso.ts";
import type { Towns } from "../things/townThings.ts";
import type { Villages } from "../things/villages.ts";

export interface UnderfootFrom {
  state(): GameState | null;
  rules(): Rules | null;
  now(): number;
  towns: Towns;
  villages: Villages;
  growings: Growings;
  people: People;
}

export class Underfoot {
  constructor(private parts: SceneIsoParts, private from: UnderfootFrom) {}

  /** Water under the feet: not on a bridge. */
  wet = (x: number, y: number): boolean => this.parts.land.wetTile(x, y) && !this.from.state()?.bridges?.[tileKey(x, y)];
  /** The levels a bridge raises who stands at (x, y). */
  deck = (x: number, y: number): number => {
    const s = this.from.state();
    return s ? footLift(s, { level: this.parts.land.naturalAt }, x, y) : 0;
  };

  /** A beast may stand there: dry, nothing built, no trunk nor rock. */
  open(x: number, y: number): boolean {
    const { land } = this.parts, p = land.plantAt(x, y);
    return !land.wetTile(x, y) && !land.land.inVillage(x, y) && !(p && (p.tree || p.sheet === "VoxRock")) && !solidOf(this.from.state()?.placed ?? []).has(tileKey(x, y));
  }

  /** What nobody walks through near a point: trunks, buildings, people. */
  solids(x: number, y: number): Solids {
    const { land } = this.parts, discs = land.land.trunksNear(x - 0.5, y - 0.5, 1.5).map((d) => ({ x: d.x + 0.5, z: d.y + 0.5, r: d.r }));
    const s = this.from.state(), rules = this.from.rules(), boxes: Solids["boxes"] = [], m = 0.18;
    for (const p of s?.placed ?? []) {
      const b = boxOf(p.cells);
      if (this.from.growings.has(p.id) || p.part || !p.built || x < b.x - 2 || x > b.x + b.w + 2 || y < b.y - 2 || y > b.y + b.h + 2) continue;
      // the town totem: its square is walked, not what stands on it
      const stands = rules && isTownTotem(rules.builds.find((d) => d.id === p.build)) ? totemSolidTiles(s!, rules, p) : [b];
      for (const t of stands) boxes.push({ x0: t.x + m, z0: t.y + m, x1: t.x + t.w - m, z1: t.y + t.h - m });
    }
    boxes.push(...this.from.towns.solids(x, y));
    boxes.push(...this.from.villages.solids(x, y, s?.paths ?? {}));
    boxes.push(...this.from.growings.solids(x, y));
    if (s) {
      const rail = monoSolids(s, { level: (i, j) => s.canals?.[tileKey(i, j)] ?? s.earth?.[tileKey(i, j)] ?? land.naturalAt(i, j) }, x, y);
      discs.push(...rail.discs), boxes.push(...rail.boxes);
    }
    for (const p of this.from.people.places(this.from.now())) if (Math.hypot(p.x - x, p.y - y) < 2) discs.push({ x: p.x, z: p.y, r: 0.17 });
    return { discs, boxes };
  }
}
