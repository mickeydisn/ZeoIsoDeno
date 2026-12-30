/**
 * The small tools of the models Iso game 2 draws anew (iso/works.ts, iso/blocks.ts): little volumes painted by
 * their names, and the door, the window and the pitched roof they share. A "glass" volume is lit at night. Pure.
 */
import { hexColor, modelFaces } from "../../../../asset/voxelEnv/stylize.ts";
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box } from "../../kits/drawing/hameauOutils.ts";
import type { ColoredFace, Vec3 } from "../../types.ts";
import { ISO_PERSON } from "./heights.ts";

/** A door of a person and a third, in tiles. */
export const TALL_DOOR = ISO_PERSON * 4 / 3;

const COLOURS: Record<string, string> = {
  brick: "#9c4a36", brickDark: "#74362a", stone: "#b9ad95", stoneDark: "#8d8270", stoneLight: "#d8cfb8", slate: "#56616f", slateDark: "#3f4754",
  wood: "#8a5a32", woodDark: "#4a2f1c", door: "#6b4026", knob: "#e0b04a", glass: "#8fc7e0", iron: "#4a4644", steel: "#9aa0a6", red: "#c2402e",
  white: "#e9e6dc", yellow: "#e8b23a", tar: "#55514c", ground: "#c4ab82", concrete: "#aaa69c", paint: "#efe9d8", green: "#4f7a58",
};

export function painted(shapes: Primitive[], colours: Record<string, string> = {}): ColoredFace[] {
  return modelFaces(shapes).map((f) => {
    const role = f.role.split("^")[0];
    const color = hexColor(colours[role] ?? COLOURS[role] ?? "#ff00ff");
    return { pts: f.pts, color, solid: 6e6 + (f.solid ?? 0), material: role === "glass" ? "glass" : "plain" } as ColoredFace;
  });
}

/**
 * The little volumes are laid out with their fronts looking +y and +x; a sheet shows -y and -x in its first view:
 * the whole model is turned half round about the middle (c, c) of its footprint.
 */
export const facing = (faces: ColoredFace[], c: number): ColoredFace[] => shift(faces, (p) => [2 * c - p[0], 2 * c - p[1], p[2]]);

/** The two walls of the front, before the turn. */
export type Side = "y" | "x";

/** A thing `w` wide and `h` high on a wall: `at` along it, `face` the place of the wall, `out` in front of it. */
export const onWall = (side: Side, role: string, w: number, h: number, at: number, face: number, z: number, out = 0.015): Primitive =>
  side === "y" ? box(role, w, 0.04, h, at, face + out, z) : box(role, 0.04, w, h, face + out, at, z);

export const door = (side: Side, at: number, face: number, z = 0, high = TALL_DOOR, wide = 0.5): Primitive[] => [
  onWall(side, "stoneLight", wide + 0.14, high + 0.08, at, face, z),
  onWall(side, "door", wide, high, at, face, z, 0.03),
  onWall(side, "knob", 0.06, 0.06, at + wide * 0.3, face, z + high * 0.45, 0.055),
];

export const pane = (side: Side, at: number, face: number, z: number, w = 0.3, h = 0.46): Primitive[] => [
  onWall(side, "stoneLight", w + 0.08, h + 0.1, at, face, z - 0.05),
  onWall(side, "glass", w, h, at, face, z, 0.03),
  onWall(side, "woodDark", 0.025, h, at, face, z, 0.045),
];

/** A roof of two slopes over the box centred on (x, y), its ridge along x, rising `up` from `z`. */
export function gable(x: number, y: number, z: number, w: number, d: number, up: number, role: string, wall: string): Primitive[] {
  const slope = Math.atan2(up, d / 2), long = Math.hypot(up, d / 2) + 0.06;
  return [
    ...[0, 1, 2, 3].map((i) => box(wall, w - 0.02, d * (1 - (i + 0.5) / 4), up / 4 + 0.005, x, y, z + (i * up) / 4)),
    ...[-1, 1].map((s): Primitive => ({ shape: "box", size: [w + 0.06, long, 0.08], role, pos: [x, y + (s * d) / 4, z + up / 2], rot: [-s * slope, 0, 0] })),
  ];
}

/** The stock of a building at `fill` %: up to eight crates from (x, y), four in a row. */
export const stock = (fill: number, x: number, y: number): Primitive[] =>
  Array.from({ length: Math.round(fill / 12.5) }, (_, i) => box(i % 3 ? "wood" : "yellow", 0.24, 0.24, 0.22, x + (i % 4) * 0.28, y, Math.floor(i / 4) * 0.23));

export const shift = (faces: ColoredFace[], to: (p: Vec3) => Vec3): ColoredFace[] => faces.map((f) => ({ ...f, pts: f.pts.map(to) }));
