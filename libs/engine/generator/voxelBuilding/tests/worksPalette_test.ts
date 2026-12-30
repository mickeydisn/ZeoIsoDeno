import { assert, assertEquals } from "jsr:@std/assert@1";
import { FORGED_PALETTE, WORKS_MATERIALS, WORKS_PALETTE } from "../kits/industry/worksPalette.ts";

/** Saturation and lightness of "#rrggbb" (HSL, 0..1). */
function tone(hex: string): [number, number] {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = Math.max(...c), lo = Math.min(...c), l = (hi + lo) / 2;
  return [hi === lo ? 0 : (hi - lo) / (1 - Math.abs(2 * l - 1)), l];
}

/** What gives light keeps its bright colour. */
const LIGHTS = new Set("ember fire flame molten bulb lamp blink crystal crystalB wGlow wGlowHi wLamp".split(" "));

Deno.test("the building palette stays dull: no toy colour, no white, no black", () => {
  const loud = Object.entries(WORKS_PALETTE).filter(([role, hex]) => {
    if (LIGHTS.has(role)) return false;
    const [s, l] = tone(hex);
    return s > 0.55 || l > 0.8 || l < 0.07;
  }).map(([role, hex]) => `${role} ${hex} ${tone(hex).map((n) => n.toFixed(2))}`);
  assertEquals(loud, []);
});

Deno.test("every worked colour has its matter", () => {
  for (const role of Object.keys(FORGED_PALETTE)) assert(WORKS_MATERIALS[role], role);
});
