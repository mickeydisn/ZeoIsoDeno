/** The sheets of the voxel cast, `life_vox_<astronaut|trade>`: bake family `vox`. */
import { CAST, CAST_CELL, castAnims } from "../../../../libs/3d/character/isoCast.ts";
import type { Job } from "./job.ts";

export const voxJobs = (): Job[] => CAST.map((who) => ({ group: `life_vox_${who}`, cell: CAST_CELL, anims: () => castAnims(who) }));
