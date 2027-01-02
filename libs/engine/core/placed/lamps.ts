/** The crystal lamps, of the quarters and alone, as lamps.json says them. Their drawing is the kit "lamps". Pure. */
import conf from "./lamps.json" with { type: "json" };

export type LampTint = keyof typeof conf.tints;
export const LAMP_TINTS = Object.keys(conf.tints) as LampTint[];
export const LAMPS = conf;

/** The tint of a family of quarters ("craft"); what has none is neutral. */
export const tintOf = (family: string): LampTint => ((conf.families as Record<string, string>)[family] ?? "neutre") as LampTint;
/**
 * The colour all that shines in a quarter of this family throws on the ground; none out of a quarter. What reaches farther
 * than a crystal (a campfire) throws the softer one: the rich one turns a whole place red.
 */
export const poolOf = (family: string | undefined, reach = 0): string | undefined =>
  family ? LAMPS.tints[tintOf(family)][reach > LAMPS.radius ? "light" : "pool"] : undefined;
/** The kit of the lamps with the foot of an age, one tile for each tint. */
export const lampKit = (age: number | string): string => `lamp${age}_crystal`;
/** The lamp sold alone: of a tint, with the last foot known at this age. It says the light of the quarter lamps too. */
export const lampBuild = (tint: LampTint, age: number): string => `deco_lampe_${tint}_${conf.alone.findLast((a) => a.age <= age)!.id}`;
