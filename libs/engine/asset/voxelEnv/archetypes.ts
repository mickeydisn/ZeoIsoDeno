/**
 * Archetypes: one generator per family (pine, broadleaf, rock, bush...). An
 * archetype gives its default parameters and palette, and turns merged
 * parameters + a seed into primitives. Steps 2 to 4 of the STORY add the
 * trees, rocks and plants; `block` is the calibration one (a box on its tile).
 */
import { pick, sub, subRng } from "./params.ts";
import type { ParamTree, Primitive } from "./types.ts";
import { TREE_ARCHETYPES } from "./generators/tree.ts";
import { ROCK_ARCHETYPES } from "./generators/rock.ts";
import { PLANT_ARCHETYPES } from "./generators/plant.ts";

export interface Archetype {
  id: string;
  label: string;
  /** Every parameter, with its default value. A model holds only what differs. */
  defaults: ParamTree;
  /** Every colour role, with its default colour (neutral: the game recolours by biome). */
  palette: Record<string, string>;
  generate(params: ParamTree, seed: number): Primitive[];
}

/** A box standing on its tile: calibration against the tile guide (1 x 1 x 1 = the game's cube). */
const block: Archetype = {
  id: "block",
  label: "Block (calibration: a box on its tile)",
  defaults: { size: { w: 1, d: 1, h: 1 }, shade: { faceJitter: 0, heightAO: 0 } },
  palette: { block: "#8fb8c8" },
  generate(params, seed) {
    const s = sub(params, "size"), rng = subRng(seed, "size");
    return [{ shape: "box", size: [pick(s.w, rng, 1), pick(s.d, rng, 1), pick(s.h, rng, 1)], role: "block" }];
  },
};

const LIST: Archetype[] = [block, ...TREE_ARCHETYPES, ...ROCK_ARCHETYPES, ...PLANT_ARCHETYPES];

export const ARCHETYPES: ReadonlyMap<string, Archetype> = new Map(LIST.map((a) => [a.id, a]));
export const archetypeIds = (): string[] => LIST.map((a) => a.id);
