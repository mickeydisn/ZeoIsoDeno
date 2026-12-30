/**
 * The monorail on the ground: its ballast and sleepers, the stone ramp that takes it up to its pylons, the level
 * crossing and the signals. A way is a line of points across a tile (monorailKit.ts). Pure.
 */
import { arch, ball, band, BEAM, DECK, type Ends, loft } from "./monorail.ts";
import { box, cyl, type Primitive, rod, type Vec3 } from "../research/researchTools.ts";

/** The bed under the beam that runs along the ground: gravel and stone sleepers, level with `pts`. */
export function bed(pts: readonly Vec3[], ends: Ends): Primitive[] {
  const out: Primitive[] = [...band("gravelB", pts, -0.25, 0.25, 0, 0.012, ends), ...band("gravel", pts, -0.19, 0.19, 0.012, 0.022, ends)];
  const at: number[] = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = at[at.length - 1], n = Math.max(1, Math.round(len / 0.2));
  for (let k = 0; k < n; k++) {
    const s = (len * (k + 0.5)) / n, i = Math.max(1, at.findIndex((d) => d >= s)), a = pts[i - 1], b = pts[i], t = (s - at[i - 1]) / (at[i] - at[i - 1]);
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t, yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
    out.push(box("stWoodB", 0.09, 0.42, 0.028, x, y, z + 0.008, yaw), ...[-0.17, 0.17].map((d) => box("iron", 0.04, 0.035, 0.012, x - Math.sin(yaw) * d, y + Math.cos(yaw) * d, z + 0.036, yaw)));
  }
  return out;
}

/** How fast the look goes up while it comes a tile nearer, both ways (a tile 32 px, a unit of height 39). */
const SIGHT = 32 / 39;

/** The stone embankment under a climbing beam, down to the ground: coping, pilasters, a blind arch. */
/** `hidden`: the end that meets ground of its own height, nearer to the eye: what that ground hides is left out. */
export function bank(pts: readonly Vec3[], ends: Ends, niche: boolean, hidden?: "high" | "low"): Primitive[] {
  // the eye sees along (-1, -1, SIGHT): below this plane one would look through the edge of the higher ground
  const top = pts[hidden === "high" ? pts.length - 1 : 0], way = hidden === "high" ? SIGHT : -SIGHT;
  const cut: [number, number, number, number][] = hidden ? [[way, 0, -1, way * top[0] - top[2] + 0.004]] : [];
  const seen = (list: Primitive[]) => list.map((p) => p.shape === "hull" ? { ...p, planes: [...p.planes, ...cut] } : p);
  const fill = (role: string, half: number, under: number): Primitive[] => band(role, pts, -half, half, -DECK - 0.2, under, ends)
    .map((p) => p.shape === "hull" ? { ...p, planes: [...p.planes, [0, 0, -1, 0] as [number, number, number, number]] } : p);
  const out: Primitive[] = seen([...fill("stStone", 0.17, -0.03), ...band("stWoodB", pts, -0.19, 0.19, -0.05, -0.02, ends), ...band("stOrange", pts, -0.21, 0.21, -0.02, 0, ends)]);
  const n = pts.length - 1, height = (x: number) => { const i = Math.max(1, pts.findIndex((p) => p[0] >= x)), a = pts[i - 1], b = pts[i]; return a[2] + ((b[2] - a[2]) * (x - a[0])) / (b[0] - a[0]); };
  for (const x of [-0.42, 0, 0.42]) {
    const h = height(Math.max(pts[0][0], Math.min(pts[n][0], x))) - 0.045;
    if (h < 0.06 || (hidden && x * way > 0.3)) continue;
    for (const s of [-1, 1]) out.push(box("stWood", 0.08, 0.045, h, x, s * 0.175, 0), box("stStoneB", 0.12, 0.065, Math.min(0.07, h), x, s * 0.178, 0));
  }
  if (niche) for (const x of hidden === "low" ? [0.21] : [-0.21, 0.21]) {
    const h = height(x) - 0.12;
    if (h < 0.14) continue;
    for (const s of [-1, 1]) out.push(box("iron", 0.16, 0.008, h * 0.62, x, s * 0.172, 0.03), { shape: "hull", role: "iron", planes: [[0, 1, 0, s > 0 ? 0.176 : -0.168], [0, -1, 0, s > 0 ? -0.168 : 0.176], [0, 0, -1, -(0.03 + h * 0.62)], [1, 0, 1.2, x + 1.2 * (h * 0.62 + 0.03) + 0.08], [-1, 0, 1.2, -x + 1.2 * (h * 0.62 + 0.03) + 0.08]], pos: [0, 0, 0] });
  }
  return out;
}

/** The level crossing: the way over, flush with the top of the beam, its barriers and their lamps. */
export function crossing(shut: boolean): Primitive[] {
  const out: Primitive[] = [];
  for (const s of [-1, 1]) {
    out.push({ shape: "hull", role: "oakB", pos: [0, 0, 0], planes: [[1, 0, 0, 0.26], [-1, 0, 0, 0.26], [0, -s, 0, -0.135], [0, s, 0, 0.5], [0, 0, -1, 0], [0, s * 0.32, 1, BEAM + 0.135 * 0.32]] });
    for (const x of [-0.13, 0, 0.13]) out.push(rod([x, s * 0.14, BEAM + 0.002], [x, s * 0.49, 0.05], 0.006, 0.006, "oakD", 4));
    // the post, the two lamps and the arm
    const px = s * 0.36, py = s * 0.4;
    out.push(box("stStone", 0.11, 0.11, 0.06, px, py, 0), cyl("iron", 0.022, 0.62, px, py, 0.06, 8), box("iron", 0.05, 0.17, 0.09, px, py, 0.55), cyl("gold", 0.03, 0.06, px, py, 0.68, 8, 0.004));
    for (const d of [-0.045, 0.045]) for (const k of [-1, 1]) out.push(ball(shut ? "lampR" : "lampOffR", px + k * 0.028, py + d, 0.595, 0.026));
    const a = shut ? 0 : 1.36, end = (k: number): Vec3 => [px - s * Math.cos(a) * k, py, 0.34 + Math.sin(a) * k];
    for (let i = 0; i < 7; i++) out.push(rod(end(i * 0.1), end((i + 1) * 0.1), 0.02, 0.02, i % 2 ? "marble" : "bookR", 6));
    out.push(box("iron", 0.07, 0.07, 0.07, px + s * 0.06, py, 0.3));
  }
  return out;
}

export const SIGNALS = ["bloc", "entree", "sortie", "chemin", "sens"] as const;
export type Signal = typeof SIGNALS[number];

/**
 * A signal beside the line, its post at (x, y) from the height `z`, facing the train that comes from -x (before the
 * turn of `place`). `bloc`: a round head; `entree`, `sortie`: a square head with a white chevron pointing in or out;
 * `chemin`: two lamps side by side; `sens`: one way only, an arrow under the head.
 */
export function signal(kind: Signal, green: boolean): Primitive[] {
  const red = green ? "lampOffR" : "lampR", go = green ? "lampG" : "lampOffG";
  const lamp = (role: string, y: number, z: number, r = 0.058): Primitive[] => [rod([-0.04, y, z], [-0.062, y, z], r, r, role, 12), rod([-0.035, y, z], [-0.055, y, z], r + 0.013, r + 0.013, "iron", 12), box("iron", 0.06, r * 2.1, 0.012, -0.07, y, z + r + 0.004)];
  const out: Primitive[] = [box("stStone", 0.11, 0.11, 0.05, 0, 0, 0), box("iron", 0.06, 0.06, 0.04, 0, 0, 0.05), cyl("iron", 0.026, 0.48, 0, 0, 0.09, 8, 0.022), cyl("gold", 0.027, 0.02, 0, 0, 0.3, 8),
    ...[0, 1, 2].map((i) => box("iron", 0.012, 0.07, 0.01, 0.028, 0, 0.16 + i * 0.1))];
  if (kind === "chemin") {
    out.push(box("iron", 0.065, 0.3, 0.17, 0, 0, 0.55), box("gold", 0.07, 0.31, 0.014, 0, 0, 0.72), ...lamp(red, -0.072, 0.635), ...lamp(go, 0.072, 0.635), cyl("gold", 0.024, 0.08, 0, 0, 0.734, 8, 0.003));
  } else {
    if (kind === "bloc" || kind === "sens") out.push(loft("iron", -0.033, 0.033, arch(0.097, 0.79, 0.09)), box("iron", 0.066, 0.194, 0.25, 0, 0, 0.54), loft("iron", -0.033, 0.033, [[-0.097, 0.541], [0, 0.48], [0.097, 0.541]]));
    else out.push(box("iron", 0.066, 0.2, 0.32, 0, 0, 0.54), box("gold", 0.072, 0.21, 0.014, 0, 0, 0.86));
    out.push(...lamp(red, 0, 0.78), ...lamp(go, 0, 0.625), cyl("gold", 0.024, 0.09, 0, 0, 0.87, 8, 0.003));
  }
  if (kind === "entree" || kind === "sortie") {
    const up = kind === "entree" ? -1 : 1;
    out.push(box("bookB", 0.02, 0.17, 0.12, -0.02, 0, 0.42), ...[-1, 1].map((s) => rod([-0.035, s * 0.06, 0.48 - up * 0.03], [-0.035, 0, 0.48 + up * 0.03], 0.014, 0.014, "marble", 4)));
  }
  if (kind === "sens") {
    out.push(box("marble", 0.018, 0.15, 0.085, -0.022, 0, 0.4), box("bookR", 0.01, 0.09, 0.018, -0.034, 0.012, 0.434), { shape: "hull", role: "bookR", pos: [0, 0, 0], planes: [[1, 0, 0, -0.028], [-1, 0, 0, 0.038], [0, 1, 0, -0.025], [0, -0.7, 1, 0.443 + 0.0455], [0, -0.7, -1, -0.443 + 0.0455]] });
  }
  return out;
}
