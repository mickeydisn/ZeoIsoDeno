/**
 * What the pieces of research of age 6 share, beside the brick halls of age 5 (documents/refonte-ages/kits-age6.html): the
 * same red brick and pale stone at their foot, the same slate; over it ivory enamel and turquoise glass, copper where
 * age 5 has brass, lines of cyan light. Indigo and brass stay with age 5, but for the ball of the planetarium. Pure.
 */
import { band, box, layer, type Primitive, Q, sides, turned } from "../../quarters/electricTools.ts";

const WEAR: Readonly<Record<string, string>> = { ind6: "zinc5B", ind6B: "zinc5D", ind6C: "zinc5C", brass5: "cop6", nav6B: "zinc5D", amb6: "glow6", red6: "cop6" };
/** A drawing of age 6 in the colours of its age; `more` changes others or keeps some. */
export const dress6 = (prims: Primitive[], more: Readonly<Record<string, string>> = {}): Primitive[] => prims.map((p) => {
  const role = "role" in p ? p.role as string : "", to = more[role] ?? WEAR[role];
  return to ? { ...p, role: to } as Primitive : p;
});
/** A window of the brick floor, along N at y: its frame of pale stone, its key, its panes. */
export const window6 = (x: number, y: number, z: number, w: number, h: number, lit: boolean): Primitive[] => [
  box("cem", w + 0.1, 0.05, h + 0.1, x, y, z - 0.05), box(lit ? "lit6" : "glass6B", w, 0.05, h, x, y - 0.012, z), box("shell6C", 0.03, 0.05, h, x, y - 0.022, z), box("shell6C", w, 0.05, 0.03, x, y - 0.022, z + h * 0.6), box("cem", 0.1, 0.06, 0.1, x, y - 0.014, z + h + 0.03),
];
/** The ground floor of a module in the brick of the old halls, up to `top`: windows but where the door is, a belt of stone, the light on the ground. */
export function brickFloor(part: string, top: number, r = 0.5): Primitive[] {
  const out: Primitive[] = [...layer(part, "slab6D", 0, 0.03, 0.2, r), ...layer(part, "glow6", 0.03, 0.045, 0.16, r), ...layer(part, "slab6C", 0.045, 0.055, 0.12, r)];
  out.push(...layer(part, "base5", 0, 0.16, 0.05, r), ...layer(part, "red5", 0.16, top - 0.1, 0, r), ...band(part, "cem", top - 0.1, 0.1, 0.06, r), ...band(part, "glow6", top, 0.03, 0.03, r));
  for (const { d, x0, x1, door } of sides(part)) {
    const a = x0 === -1.5 ? -1.5 : -0.86, b = x1 === 1.5 ? 1.5 : 0.86, n = Math.round((b - a) / 0.5), one: Primitive[] = [];
    for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; if (!door || Math.abs(x) > 0.45) one.push(...window6(x, -1.2, 0.36, 0.27, top - 0.64, (i * 3 + d) % 4 < 2)); }
    out.push(...turned(one, d * Q));
  }
  return out;
}
