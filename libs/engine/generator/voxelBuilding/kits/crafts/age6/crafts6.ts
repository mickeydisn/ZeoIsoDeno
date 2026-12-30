/**
 * Works, age 6: "La cité électrique": halls under shells of ivory enamel with ribs of copper, their ends all glass, the
 * current on their ridge. The trades that stand on them are in annexes6.ts, those that stand apart in crafts6Apart.ts, the
 * court and the yard in crafts6Yard.ts. Pure.
 */
import { CRAFTS6_APART } from "./crafts6Apart.ts";
import { CRAFTS6_HALLS } from "./crafts6Halls.ts";
import { CRAFTS6_YARD } from "./crafts6Yard.ts";
import { type Model, smoothGround } from "../../quarters/electricTools.ts";

export const CRAFTS6: Record<string, Model> = { ...CRAFTS6_HALLS, ...CRAFTS6_APART, ...CRAFTS6_YARD, ground6: smoothGround(["slab6", "slab6C", "slab6B"], "glow6") };
