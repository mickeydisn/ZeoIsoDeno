/** The tin works of age 6 redrawn (documents/refonte-ages/kits-age6.html): `can6` shows empty tins of bare metal, not a meal. Pure. */
import { CRAFTS6_METAL_HEADS } from "./crafts6MetalHeads.ts";
import { type Model, type Primitive, rod, type Rng } from "../../quarters/electricTools.ts";
import { head } from "../../drawing/headTools.ts";
import { remap, seen } from "../../quarters/redraw6Tools.ts";

/** Tins of bare metal with a blue label, the open one empty: its ribs seen down to the bottom. */
function cans(rng: Rng): Primitive[] {
  const top = (z: number) => z > 2.6, food = (s: ReturnType<typeof seen>) => top(s.z) && s.y < -1.7 && s.y > -1.95 && /^(red6|cor6)(\^|$)/.test(s.role) && s.high - s.low < 0.26 && s.z < 3.75 && s.x < 0.25 + 0.95;
  const old = CRAFTS6_METAL_HEADS.can6.parts.Head(rng), kept = old.filter((p) => { const s = seen(p); return !food(s) || Math.abs(s.x - 0.61) < 0.02 && Math.abs(s.z - 3.2) < 0.03; });
  const out = kept.flatMap((p) => { const s = seen(p); return top(s.z) && /^(cor6|red6)/.test(s.role) ? remap([p], (q) => q, false, (r) => r.startsWith("cor6B") ? "azu6B" : r.startsWith("cor6") ? "azu6" : "nav6B") : [p]; });
  // the mouth of the open tin: rings going in, darker and darker
  const open = kept.map(seen).find((s) => /^red6B/.test(s.role) && top(s.z));
  if (open) [["chr6B", 0.5], ["nav6B", 0.42], ["chr6B", 0.33], ["nav6", 0.26]].forEach(([role, r], i) => out.push(rod([open.x, -1.77, 3.2], [open.x, -1.79 - i * 0.008, 3.2], r as number, r as number, role as string, 22)));
  return out;
}
export const CANS6_NEW: Record<string, Model> = { can6: head(4, cans) };
