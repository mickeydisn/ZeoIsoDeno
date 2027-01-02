/**
 * Homes, age 6: round houses of ivory in stacked floors, their glass set back behind terraces that are gardens. The
 * towers of the joining houses are in homes6Towers.ts, those that stand apart in homes6Apart.ts, the court and the
 * garden things in homes6Yard.ts. Pure.
 */
import { HOMES6_APART } from "./homes6Apart.ts";
import { HOMES6_TOWERS } from "./homes6Towers.ts";
import { HOMES6_YARD } from "./homes6Yard.ts";
import { type Model, smoothGround } from "../../quarters/electricTools.ts";
export { terraces } from "./homes6Towers.ts";

export const HOMES6: Record<string, Model> = { ...HOMES6_TOWERS, ...HOMES6_APART, ...HOMES6_YARD, ground6: smoothGround(["slab6C", "ros6", "slab6"], "min6") };
