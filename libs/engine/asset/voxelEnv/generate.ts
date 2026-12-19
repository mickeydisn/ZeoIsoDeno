/**
 * A model + a seed -> its primitives and its mesh. The entry point of any app
 * that reuses the Voxel Environment (sprite sheets, game-world3d).
 */
import { ARCHETYPES } from "./archetypes.ts";
import { mergeParams, pick, sub, subRng } from "./params.ts";
import { stylize } from "./stylize.ts";
import type { EnvMesh, ModelConf, ParamTree, Primitive } from "./types.ts";

/** The parameters a model really uses: archetype defaults, then the model, then the row's overrides. */
export function modelParams(conf: ModelConf, overrides?: ParamTree): ParamTree {
  const arch = ARCHETYPES.get(conf.archetype);
  if (!arch) throw new Error(`unknown archetype "${conf.archetype}"`);
  return mergeParams(arch.defaults, conf.params, overrides);
}

/** The primitives of a model for `seed`. */
export function modelPrims(conf: ModelConf, seed: number, overrides?: ParamTree): Primitive[] {
  return ARCHETYPES.get(conf.archetype)!.generate(modelParams(conf, overrides), seed);
}

/** The mesh of a model for `seed` (variant i of a model is seed + i). */
export function generateModel(conf: ModelConf, seed: number, overrides?: ParamTree): EnvMesh {
  const arch = ARCHETYPES.get(conf.archetype);
  if (!arch) throw new Error(`unknown archetype "${conf.archetype}"`);
  const params = modelParams(conf, overrides);
  const shade = sub(params, "shade"), rng = subRng(seed, "shade-params");
  return stylize(arch.generate(params, seed), { ...arch.palette, ...conf.palette }, {
    style: conf.style,
    seed,
    shade: { faceJitter: pick(shade.faceJitter, rng, 0.06), heightAO: pick(shade.heightAO, rng, 0.25) },
  });
}
