/**
 * The plain boxes of some models, dressed for the iso sheets: a door a person walks through, a window on each
 * side and the timbers of the corners and of the top. Pure.
 */
import { modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../asset/voxelEnv/types.ts";
import { rod } from "../kits/camp.ts";
import { box } from "../kits/hameauOutils.ts";
import type { ColoredFace, Vec3 } from "../types.ts";

/** The models whose house is a box with nothing on it. */
export const PLAIN: readonly string[] = [
  "cabane_peche", "boussolier", "caisserie", "poulieur", "port", "cartographe", "bureau_depeches", "maison_brique", "laboratoire_radio",
  "studio", "base_robots", "chambre_froide", "trefilerie", "lamperie", "usine_circuits", "gare",
  // the brick and stone sheds of the works
  "fromagerie", "atelier_machines", "fonderie_vapeur", "machine_vapeur", "taillerie_engrenages", "tuyauterie", "ferblanterie", "centrale",
  "atelier_moteurs",
];

/** A door, in tiles: a person of 0.8 and room over the head. */
export const DOOR = 0.95;

const COLOURS: Record<string, string> = {
  frame: "#4a2f1c", door: "#6b4026", step: "#a8a096", pane: "#9fd4ea", knob: "#e0b04a", skin: "#e6ebee", red: "#c8362a", dark: "#2b2b30",
};

/** A plane at its true size is wider than the airfield: its nose, out of the mouth of the hangar (kit: forgedSky.ts). */
function nose(): Primitive[] {
  // the kit is mirrored on the map: the hangar stands on the side of the growing x
  const x = 3.25, mouth = 1.17, z = 0.68, along = (role: string, from: number, to: number, a: number, b: number): Primitive =>
    rod([x, mouth + from, z], [x, mouth + to, z], a, b, role, 14);
  return [
    along("skin", -0.2, 0.42, 0.42, 0.4), along("red", 0.42, 0.52, 0.41, 0.36), along("skin", 0.52, 0.7, 0.36, 0.2),
    along("red", 0.7, 0.9, 0.15, 0.02),
    ...[0.5, 0.5 + 2 * Math.PI / 3, 0.5 - 2 * Math.PI / 3].map((a) => rod([x, mouth + 0.76, z], [x + Math.sin(a) * 0.55, mouth + 0.76, z + Math.cos(a) * 0.55], 0.05, 0.035, "dark", 4)),
    box("pane", 0.4, 0.3, 0.14, x, mouth + 0.12, z + 0.33),
    box("dark", 0.08, 0.08, z - 0.45, x, mouth + 0.2, 0.2), box("dark", 0.12, 0.28, 0.28, x, mouth + 0.2, 0.09),
  ];
}

/** Faces of the map from the little volumes of `shapes`, painted by their names. */
const painted = (shapes: Primitive[]): ColoredFace[] =>
  modelFaces(shapes).map((f) => {
    const role = f.role.split("^")[0];
    const color = [1, 3, 5].map((i) => parseInt(COLOURS[role].slice(i, i + 2), 16) / 255) as Vec3;
    return { pts: f.pts, color, solid: 4e6 + (f.solid ?? 0), material: role === "pane" ? "glass" : "plain" } as ColoredFace;
  });

/** The biggest upright box of the model that stands on the ground, with its four sides along the tiles. */
export function house(faces: readonly ColoredFace[]): { min: number[]; max: number[] } | undefined {
  const all = new Map<number, ColoredFace[]>();
  for (const f of faces) if (f.solid !== undefined) all.set(f.solid, [...all.get(f.solid) ?? [], f]);
  let best: { min: number[]; max: number[] } | undefined, size = 0;
  for (const own of all.values()) {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (const f of own) for (const p of f.pts) for (let k = 0; k < 3; k++) min[k] = Math.min(min[k], p[k]), max[k] = Math.max(max[k], p[k]);
    const [dx, dy, dz] = [0, 1, 2].map((k) => max[k] - min[k]);
    if (min[2] > 0.35 || dz < 0.5 || Math.min(dx, dy) < 0.45 || dx * dy * dz <= size) continue;
    // a box along the tiles: its corners reach the corners of its bounds
    const cornered = [min[0], max[0]].every((x) => [min[1], max[1]].every((y) => own.some((f) => f.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.12))));
    if (cornered) best = { min, max }, size = dx * dy * dz;
  }
  return best;
}

/** The door, windows and timbers to put on the house of `faces` (tiles of the map), or nothing. */
export function shedDress(id: string, faces: readonly ColoredFace[]): ColoredFace[] {
  if (id === "aeroport") return painted(nose());
  const b = PLAIN.includes(id) ? house(faces) : undefined;
  if (!b) return [];
  const [x0, y0, z0] = b.min, [x1, y1, z1] = b.max, high = z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const door = Math.min(DOOR, high - 0.07);
  // a thing `w` wide and `h` high on the side looking `side` (0: -y, 1: -x, 2: +y, 3: +x), `at` from its middle
  const on = (side: number, role: string, w: number, h: number, at: number, z: number, out: number) => {
    const s = side < 2 ? -1 : 1, along = side % 2 === 0;
    return box(role, along ? w : 0.05, along ? 0.05 : w, h, along ? cx + at : (s < 0 ? x0 : x1) + s * out, along ? (s < 0 ? y0 : y1) + s * out : cy + at, z);
  };
  const shapes = [0, 1, 2, 3].flatMap((side) => {
    const wide = side % 2 === 0 ? x1 - x0 : y1 - y0, pane = z0 + Math.min(high - 0.36, 0.45);
    const window = (at: number) => [
      on(side, "frame", 0.32, 0.3, at, pane - 0.03, 0.01), on(side, "pane", 0.24, 0.22, at, pane + 0.01, 0.025),
      on(side, "frame", 0.03, 0.22, at, pane + 0.01, 0.035), on(side, "frame", 0.4, 0.05, at, pane - 0.07, 0.03),
    ];
    // a door on the two sides seen from the first view and from its opposite, windows everywhere
    const entry = side === 0 || side === 2, at = entry && wide > 0.9 ? -wide * 0.22 : 0;
    return [
      on(side, "frame", wide + 0.06, 0.08, 0, z1 - 0.1, 0.012),
      ...[-1, 1].map((e) => on(side, "frame", 0.08, high, e * (wide / 2 - 0.02), z0, 0.012)),
      ...(entry
        ? [on(side, "frame", 0.5, door, at, z0, 0.014), on(side, "door", 0.38, door - 0.07, at, z0, 0.03), on(side, "knob", 0.05, 0.05, at + 0.11, z0 + door * 0.45, 0.05), on(side, "step", 0.56, 0.06, at, z0, 0.06), ...(wide > 0.9 ? window(wide * 0.22) : [])]
        : window(0)),
    ];
  });
  return painted(shapes);
}
