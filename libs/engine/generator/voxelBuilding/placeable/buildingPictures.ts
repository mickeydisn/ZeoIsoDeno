/**
 * The pictures a building of a game is drawn with, by its state: the site while it is made, the stage of a monument,
 * or the building with what is laid over it (stock, level, lights). One answer for Iso game 2 and for who counts the
 * assets of a save. Pure.
 */
import type { BuildDef, GameState, Placed, Rules } from "../../../game/types.ts";
import { levelOf } from "../../../game/sites/levels.ts";
import { launchMissing } from "../../../game/goals/ending.ts";
import { modelOf } from "./buildingModel.ts";
import { ROCKET } from "./ruleModels.ts";
import { STAGED } from "./iso/monuments.ts";
import { PLACEABLES } from "./placeableData.ts";

/** The pictures of a site: 5 steps of its progress, for a side of 1 to 3 tiles. */
const SITE_STEPS = 4, SITE_SIDE = 3;

/** The model drawn for a building (a wreck has a drawing of its own name), or null. */
export function modelShown(p: Placed, def: BuildDef): string | null {
  return def.salvage && PLACEABLES.some((q) => q.id === def.id) ? def.id : modelOf(def, p.id, p.age ?? def.age);
}

/** How full it is, in quarters: 0 to 4. */
const quarters = (p: Placed, def: BuildDef): number =>
  def.role === "depot" || def.workshop ? Math.min(4, Math.round(4 * p.store.reduce((n, x) => n + x.n, 0) / Math.max(1, def.capacity ?? def.workshop?.outCap ?? 20))) : 0;

export interface BuildingPicture {
  model: string;
  label: string;
  /** A site: it does not turn with the building. */
  site?: boolean;
  /** The finished building: what is laid over it, its lights last. */
  over?: { label: string; glow?: boolean }[];
}

/** `side`: the longer side of the tiles it takes. */
export function buildingPicture(p: Placed, def: BuildDef, side: number): BuildingPicture | null {
  const model = modelShown(p, def);
  if (!model) return null;
  // a monument with its own pictures: what its paid stages are building
  const stages = STAGED[model];
  if (!p.built && def.stages && stages) return { model, label: `stage_${model}_${Math.max(1, Math.min(stages, p.stage ?? stages))}` };
  if (!p.built && !def.salvage) {
    return { model, site: true, label: `site_${Math.max(1, Math.min(SITE_SIDE, side))}_${Math.min(SITE_STEPS, Math.floor(p.progress * (SITE_STEPS + 1)))}` };
  }
  const fill = quarters(p, def), level = levelOf(p);
  return { model, label: `bld_${model}`, over: [...(fill ? [{ label: `fill_${model}_${fill}` }] : []), ...(level > 1 ? [{ label: `lvl_${model}_${level}` }] : []), { label: `lit_${model}`, glow: true }] };
}

/** The rocket on its pad, once the capsule is ready, until it has left: a picture laid over the pad's. */
export function rocketOn(s: GameState, rules: Rules, p: Placed, def: BuildDef): string | null {
  // (a pad that is a block of its quarter: its rocket is made of blocks too, drawn on it)
  if (def.role !== "launchpad" || p.part || !p.built || !rules.launch || s.ended || (!s.launch && launchMissing(s, rules).length)) return null;
  return `bld_${ROCKET}`;
}
