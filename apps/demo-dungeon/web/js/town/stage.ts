/** A town grown one block after the other, where the player asked, and made into a scene as the quarters of the fire (fire/stage.ts). Pure: the kits are given. */
import type { GrowAnswer } from "@iso-engine/game/growing/types.ts";
import type { DungeonRelief } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { landOf } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { researchGrow } from "@iso-engine/generator/building/grow/research.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { REACH } from "../fire/quarters.ts";
import { type Drawings, inOrder, laySite } from "../fire/stage.ts";
import type { OutpostStage } from "../outpost.ts";
import { townFamily, type TownId, TOWNS } from "./towns.ts";

type Made = Extract<GrowAnswer, { ok: true }>;
/** Tiles from the middle where one may point; how far it grows by itself: a little farther with each block. */
const FAR = 20, NEAR = 4, WIDER = 0.45;
export interface TownStage extends OutpostStage {
  /** What shines by night, and where people walk. */
  lights: { x: number; y: number }[];
  /** How high the highest thing reaches. */
  tall: number;
  ways: { x: number; y: number }[];
}

export class Growing {
  private made: Made;
  private done: { kind: string; n: number }[] = [];
  private land: number[];
  private family;
  private age;

  constructor(readonly id: TownId, readonly seed: number, relief: DungeonRelief) {
    this.family = townFamily(id), this.age = QUARTERS[TOWNS[id].from].age, this.land = landOf(id, seed, relief, REACH);
    const start = researchGrow(this.age, this.ask([]), this.family);
    if (!start.ok) throw new Error(`${id} ${seed}: no start`);
    this.made = start;
  }
  private ask = (units: Parameters<typeof researchGrow>[1]["units"]) => ({ config: "", seed: this.seed, reach: REACH, blocked: [], units, land: this.land });

  /** One block more, toward a tile if one is asked for, else as the turn goes; false: there is no room. */
  add(target: string, toward?: [number, number]): boolean {
    const n = this.done.length, a = this.seed + n * 2.4, own = NEAR + n * WIDER, k = toward ? Math.min(1, FAR / Math.max(1, Math.hypot(...toward))) : 1;
    const flags = [toward ? [Math.round(toward[0] * k), Math.round(toward[1] * k)] : [Math.round(Math.cos(a) * own), Math.round(Math.sin(a) * own)], null] as ([number, number] | null)[];
    for (const flag of flags) {
      const { names, grown, closed, relief } = this.made;
      const next = researchGrow(this.age, { ...this.ask([{ target, bias: "reach", targetFirst: true, steps: 1 }]), from: { names, grown, closed, relief, done: this.done }, ...(flag ? { flag } : {}) }, this.family);
      if (next.ok && next.steps.length) return this.made = next, this.done.push({ kind: target, n: 1 }), true;
    }
    return false;
  }

  stage(draw: Drawings): TownStage {
    const { tiles, stand, ways } = laySite(TOWNS[this.id].ground, this.family, this.seed, { made: this.made, land: this.land }, draw), all = inOrder(tiles);
    // all appears from the side of the player on
    const low = all.reduce((a, b) => b.y + Math.abs(b.x) * 0.5 < a.y + Math.abs(a.x) * 0.5 ? b : a);
    return {
      tall: Math.max(0, ...stand.map((s) => s.level * LEVEL_Z + s.top)), tiles: all, entrances: [{ x: low.x, y: low.y }, { x: low.x + 1, y: low.y }], lights: stand.filter((s) => s.kind !== "grove").map(({ x, y }) => ({ x, y })),
      ways: [...ways].map((k) => { const [x, y] = k.split(",").map(Number); return { x, y }; }),
    };
  }
}
