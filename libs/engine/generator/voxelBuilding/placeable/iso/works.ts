/**
 * The works Iso game 2 draws anew, at the size of the real things of the game (a car of 3 tiles, the cargo plane,
 * a person of 0.8 tile): the station, the engine shed, the airfield and the launch pad. The 3D keeps its own.
 * Footprint from tile (0, 0); the walls seen in the first view look +x and +y. Pure.
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { box, cyl } from "../../kits/drawing/hameauOutils.ts";
import type { ColoredFace } from "../../types.ts";
import { door, facing, gable, painted, pane, stock } from "./shapes.ts";

/** The track of the trains: sleepers and two rails along x, between `x0` and `x1`. */
const track = (x0: number, x1: number, y: number): Primitive[] => [
  ...Array.from({ length: Math.floor((x1 - x0) / 0.3) }, (_, i) => box("woodDark", 0.13, 0.9, 0.035, x0 + 0.15 + i * 0.3, y, 0)),
  ...[-0.29, 0.29].map((dy) => box("steel", x1 - x0, 0.055, 0.04, (x0 + x1) / 2, y + dy, 0.03)),
];

/** A lamp on its post. */
const lamp = (x: number, y: number, high = 1.5): Primitive[] => [box("iron", 0.06, 0.06, high, x, y, 0), box("glass", 0.16, 0.16, 0.18, x, y, high), box("iron", 0.22, 0.22, 0.05, x, y, high + 0.18)];

/** The station: the hall at the back, a platform under its canopy, the track in front, the clock turret. */
function station(fill: number): Primitive[] {
  return [
    box("ground", 3.98, 3.98, 0.02, 1.5, 1.5, 0),
    box("brick", 3.0, 1.3, 1.6, 1.15, 0.25, 0), box("stoneLight", 3.08, 1.38, 0.1, 1.15, 0.25, 1.55),
    ...gable(1.15, 0.25, 1.65, 3.0, 1.34, 0.6, "slate", "brick"),
    ...door("y", 0.55, 0.9, 0.16), ...door("y", 1.75, 0.9, 0.16),
    ...[-0.05, 1.15, 2.35].flatMap((x) => pane("y", x, 0.9, 0.62, 0.34, 0.6)),
    ...[-0.1, 0.55].flatMap((y) => pane("x", y, 2.65, 0.62, 0.34, 0.6)),
    // the turret and its clock
    box("brickDark", 0.62, 0.62, 3.0, 3.05, 0.0, 0), box("stoneLight", 0.7, 0.7, 0.1, 3.05, 0.0, 3.0),
    cyl("slate", 0.48, 0.5, 3.05, 0.0, 3.1, 4, 0.02),
    ...(["y", "x"] as const).flatMap((s) => [box("paint", s === "y" ? 0.4 : 0.05, s === "y" ? 0.05 : 0.4, 0.4, s === "y" ? 3.05 : 3.37, s === "y" ? 0.32 : 0, 2.45)]),
    box("iron", 0.04, 0.03, 0.16, 3.05, 0.355, 2.64), box("iron", 0.13, 0.03, 0.04, 3.1, 0.355, 2.63),
    // the platform, its edge and the canopy over it
    box("concrete", 3.98, 1.34, 0.16, 1.5, 1.57, 0), box("yellow", 3.98, 0.08, 0.012, 1.5, 2.18, 0.16),
    ...[-0.3, 0.9, 2.1, 3.3].map((x) => box("green", 0.08, 0.08, 1.74, x, 1.9, 0.16)),
    { shape: "box", size: [3.9, 1.2, 0.07], role: "green", pos: [1.5, 1.5, 1.98], rot: [-0.1, 0, 0] } as Primitive,
    box("paint", 3.9, 0.04, 0.14, 1.5, 2.1, 1.82),
    box("wood", 0.6, 0.2, 0.2, 2.75, 1.25, 0.16), box("wood", 0.6, 0.05, 0.22, 2.75, 1.14, 0.36),
    ...track(-0.5, 3.5, 2.86),
    ...lamp(3.35, 1.3),
    ...stock(fill, -0.3, 1.15),
  ];
}

/** The engine shed: a hall the engine goes into by its open end (+x), a door for people on its side. */
function engineShed(fill: number): Primitive[] {
  const y = 0.75, half = 0.72, high = 3.0, x0 = -0.45, x1 = 2.0;
  return [
    box("ground", 2.98, 2.98, 0.02, 1, 1, 0),
    ...track(x0, 2.5, y),
    box("brickDark", 0.14, 2 * half + 0.14, high, x0 + 0.07, y, 0),
    ...[-1, 1].map((s) => box("brick", x1 - x0, 0.14, high, (x0 + x1) / 2, y + s * half, 0)),
    // the open mouth: two jambs and the lintel
    ...[-1, 1].map((s) => box("stone", 0.2, 0.2, high, x1, y + s * half, 0)),
    box("stoneLight", 0.22, 2 * half + 0.22, 0.2, x1, y, high),
    ...gable((x0 + x1) / 2, y, high + 0.2, x1 - x0, 2 * half + 0.2, 0.55, "slate", "brickDark"),
    ...door("y", 0.35, y + half + 0.05),
    ...[-0.1, 1.0, 1.55].flatMap((x) => pane("y", x, y + half + 0.05, 0.7, 0.3, 0.6)),
    cyl("brickDark", 0.14, 3.1, -0.2, 2.1, 0, 8, 0.11), cyl("iron", 0.15, 0.1, -0.2, 2.1, 3.1, 8),
    box("iron", 0.5, 0.3, 0.3, 1.3, 2.1, 0), cyl("iron", 0.16, 0.14, 1.85, 2.1, 0, 10),
    ...lamp(2.35, 1.95),
    ...stock(fill, 0.2, 2.35),
  ];
}

/** The airfield: a hangar as wide as the plane's wings, open to the apron, the runway, the control tower. */
function airfield(fill: number): Primitive[] {
  const back = -0.45, mouth = 1.55, high = 2.4;
  const roof = (s: number): Primitive => ({ shape: "box", size: [mouth - back + 0.1, 2.62, 0.09], role: "red", pos: [(back + mouth) / 2, 2 + s * 1.27, high + 0.28], rot: [-s * 0.22, 0, 0] });
  return [
    box("ground", 4.98, 4.98, 0.02, 2, 2, 0),
    box("tar", 1.3, 4.98, 0.03, 3.6, 2, 0),
    ...[0.1, 1.05, 2, 2.95, 3.9].map((y) => box("paint", 0.08, 0.5, 0.012, 3.6, y, 0.03)),
    ...[2.98, 4.22].map((x) => box("yellow", 0.05, 4.98, 0.012, x, 2, 0.03)),
    box("concrete", mouth - back + 0.6, 4.98, 0.025, (back + mouth) / 2 + 0.3, 2, 0),
    box("steel", 0.12, 5.04, high, back, 2, 0),
    ...[0.2, 1.1, 2, 2.9, 3.8].map((y) => box("glass", 0.04, 0.6, 0.34, back + 0.08, y, 1.75)),
    box("woodDark", 0.3, 1.1, 0.5, back + 0.25, 0.3, 0), box("red", 0.28, 0.5, 0.7, back + 0.25, 3.9, 0),
    ...[0, 1, 2].map((i) => cyl(i % 2 ? "red" : "iron", 0.15, 0.36, back + 0.3, 2.6 + i * 0.33, 0, 8)),
    box("yellow", 0.05, 4.9, 0.012, mouth, 2, 0.03),
    box("steel", mouth - back, 0.1, high, (back + mouth) / 2, -0.51, 0),
    ...[-0.51, 4.51].map((y) => box("stoneDark", 0.18, 0.14, high, mouth, y, 0)),
    box("yellow", 0.14, 5.08, 0.14, mouth, 2, high), roof(-1), roof(1),
    // the control tower
    box("stone", 0.62, 0.62, 3.1, 4.1, -0.1, 0), box("iron", 0.86, 0.86, 0.08, 4.1, -0.1, 3.1),
    box("glass", 0.72, 0.72, 0.45, 4.1, -0.1, 3.18), box("red", 0.88, 0.88, 0.14, 4.1, -0.1, 3.63),
    ...door("y", 4.1, 0.21),
    cyl("iron", 0.02, 0.5, 4.1, -0.1, 3.77, 4),
    // the windsock
    box("iron", 0.05, 0.05, 1.3, 4.3, 4.3, 0), box("red", 0.4, 0.14, 0.14, 4.1, 4.3, 1.2), box("paint", 0.14, 0.12, 0.12, 3.86, 4.3, 1.21),
    ...stock(fill, -0.2, 4.2),
  ];
}

/** The launch pad: the rocket's stand over its flame pit, the tall tower and its arms, the bunker. */
function launchPad(fill: number): Primitive[] {
  const tx = 0.65, ty = 2, high = 6.2;
  return [
    box("concrete", 4.98, 4.98, 0.06, 2, 2, 0),
    box("tar", 1.0, 2.4, 0.02, 2.4, 3.7, 0.06),
    // the stand of the rocket
    cyl("iron", 1.0, 0.3, 2.4, 2, 0.06, 12, 0.92), cyl("tar", 0.62, 0.02, 2.4, 2, 0.36, 12),
    ...[0, 1, 2, 3].map((i) => box("yellow", 0.22, 0.22, 0.34, 2.4 + Math.cos((i + 0.5) * Math.PI / 2) * 0.82, 2 + Math.sin((i + 0.5) * Math.PI / 2) * 0.82, 0.36)),
    ...[-0.32, 0.32].flatMap((dx) => [-0.32, 0.32].map((dy) => box("red", 0.1, 0.1, high, tx + dx, ty + dy, 0.06))),
    ...Array.from({ length: 6 }, (_, i) => box("steel", 0.74, 0.74, 0.07, tx, ty, 0.95 + i * 1.02)),
    ...Array.from({ length: 6 }, (_, i): Primitive => ({ shape: "box", size: [0.05, 0.05, 1.15], role: "red", pos: [tx + 0.33, ty, 0.5 + i * 1.02], rot: [i % 2 ? 0.55 : -0.55, 0, 0] })),
    ...[2.99, 5.03].map((z) => box("white", 0.9, 0.2, 0.14, tx + 0.8, ty, z)),
    box("iron", 0.9, 0.9, 0.12, tx, ty, high), box("red", 0.14, 0.14, 0.2, tx, ty, high + 0.12),
    // the bunker and the tanks
    box("stone", 1.3, 0.9, 1.3, 0.35, 0.15, 0), box("stoneDark", 1.42, 1.02, 0.14, 0.35, 0.15, 1.3),
    ...door("y", 0.05, 0.6), ...pane("y", 0.6, 0.6, 0.75, 0.42, 0.22),
    ...[3.2, 4.0].flatMap((x) => [cyl("white", 0.34, 0.9, x, 0.15, 0.06, 10), cyl("white", 0.34, 0.2, x, 0.15, 0.96, 10, 0.1), box("red", 0.66, 0.66, 0.08, x, 0.15, 0.5)]),
    ...lamp(4.3, 4.3, 2.2), ...lamp(-0.3, 4.3, 2.2),
    ...stock(fill, -0.3, 3.4),
  ];
}

/** Each with the middle of its footprint. */
const WORKS: Record<string, [(fill: number) => Primitive[], number]> = {
  gare: [station, 1.5], atelier_locomotives: [engineShed, 1], aeroport: [airfield, 2], pas_de_tir: [launchPad, 2],
};

export function isoWork(id: string, fill = 0): ColoredFace[] | undefined {
  const own = WORKS[id];
  return own && facing(painted(own[0](fill)), own[1]);
}
