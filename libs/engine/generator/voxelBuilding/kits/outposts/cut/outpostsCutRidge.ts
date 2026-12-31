/** The cut buildings of the ridge shepherds (age 3): low stone barns under turf, a slate shearing hall. Fronts to -y. Pure. */
import { box, cyl, moved, type Primitive, rock, rod, turned, type Vec3 } from "../../homes/homesTools.ts";
import { cone, dot, F, face, H, type P, pyramid, range, shellOf, type Style } from "./outpostsCutShell.ts";
import type { CutBuilding, CutJoined, CutParts } from "../../drawing/cutKit.ts";
import { seeded } from "./outpostsCutMine.ts";

export const RG_STONES = ["rgStone", "rgStoneB", "rgStoneC"] as const;
const TURF = ["rgTurf", "rgTurfB", "rgTurf", "rgTurfC"] as const, SLATE = ["rgSlate", "rgSlate", "rgSlateB"] as const;

export const stone = (x: number, y: number, z: number, rx: number, ry: number, rz: number, i: number): Primitive => rock(RG_STONES[((i % 3) + 3) % 3], x, y, z, rx, ry, rz, seeded(i * 7 + 3), 0.22, 0);
/** A dry-stone wall from x0 to x1 at y: two courses of boulders and flat cap stones. */
export function drywall(x0: number, x1: number, y: number, h = 0.34): P {
  const n = Math.max(1, Math.round((x1 - x0) / 0.19)), w = (x1 - x0) / n;
  return range(n).flatMap((i) => {
    const x = x0 + (i + 0.5) * w;
    return [stone(x, y, h * 0.22, w * 0.56, 0.11, h * 0.26, i), stone(x + w * 0.3, y, h * 0.62, w * 0.5, 0.095, h * 0.22, i + 1), box(i % 2 ? "rgStoneC" : "rgStone", w * 0.7, 0.2, 0.06, x, y, h * 0.82, (i % 3 - 1) * 0.15)];
  });
}
/** A fleece bale, roped. */
export const bale = (x: number, y: number, z: number, k = 1): P => [box("rgWool", 0.3 * k, 0.24 * k, 0.2 * k, x, y, z), dot("rgWool", x - 0.06 * k, y, z + 0.2 * k, 0.11 * k, 0.06 * k), dot("rgWoolB", x + 0.07 * k, y, z + 0.2 * k, 0.11 * k, 0.06 * k),
  ...[-0.07, 0.07].map((d) => box("rgWood", 0.025, 0.25 * k, 0.215 * k, x + d * k, y, z))];
export function sheep(x: number, y: number, a = 0): P {
  const out: P = [...[-0.09, 0.09].flatMap((i) => [-0.06, 0.06].map((j) => box("rgFace", 0.04, 0.04, 0.12, i, j, 0))),
    dot("rgWool", 0, 0, 0.2, 0.15, 0.11), dot("rgWool", 0.06, 0, 0.25, 0.09, 0.07), dot("rgWoolB", -0.08, 0, 0.23, 0.09, 0.08), dot("rgFace", 0.17, 0, 0.25, 0.065, 0.07), box("rgFace", 0.03, 0.17, 0.025, 0.15, 0, 0.29)];
  return moved(turned(out, a), x, y);
}
export const haystack = (x: number, y: number, r: number, h: number, z = 0): P => [cyl("rgHay", r, h * 0.5, x, y, z, 10, r * 0.95), cyl("rgHayB", r * 1.06, h * 0.55, x, y, z + h * 0.45, 10, 0.02),
  cyl("rgWood", r * 0.99, 0.04, x, y, z + h * 0.3, 10), rod([x, y, z + h * 0.9], [x, y, z + h * 1.15], 0.02, 0.015, "rgWood", 4)];
/** A round of cheese, and a rack of them on three boards. */
export const wheelOfCheese = (x: number, y: number, z: number, r = 0.1): P => [cyl("rgCheese", r, 0.08, x, y, z, 10), cyl("rgCheeseB", r * 1.02, 0.02, x, y, z + 0.03, 10)];
export const rack = (x: number, y: number, w: number): P => [...[-1, 1].map((k) => box("rgWood", 0.06, 0.24, 0.66, x + k * w / 2, y, 0)), ...[0.1, 0.34, 0.58].flatMap((z) => [box("rgWood", w, 0.26, 0.035, x, y, z), ...range(Math.max(1, Math.floor(w / 0.22))).flatMap((i, _, all) => wheelOfCheese(x + (i - (all.length - 1) / 2) * 0.22, y, z + 0.035))])];
/** A frame of cloth hung to dry. */
export const hung = (x: number, y: number, w: number, roles: readonly string[], z = 0.66): P => [...[-1, 1].map((k) => rod([x + k * w / 2, y, 0], [x + k * w / 2, y, z + 0.06], 0.028, 0.025, "rgWood", 5)), rod([x - w / 2, y, z], [x + w / 2, y, z], 0.02, 0.02, "rgWood", 5),
  ...roles.map((r, i) => box(r, w / roles.length - 0.04, 0.025, 0.34 + (i % 2) * 0.05, x - w / 2 + (i + 0.5) * w / roles.length, y, z - 0.34 - (i % 2) * 0.05))];

const boulders = (mid: number, len: number, h: number): P => range(4).flatMap((j) => range(Math.max(1, Math.round(len / 0.24))).map((i, _, all) => {
  const w = len / all.length;
  return box(RG_STONES[(i * 2 + j) % 3], w - 0.025, 0.05, h / 4 - 0.02, mid - len / 2 + (i + 0.5) * w, F - 0.01 - ((i + j) % 2) * 0.012, j * h / 4);
}));
const doorway = (x: number, w: number, h: number, leaf: string): P => [box("dark", w, 0.04, h, x, F - 0.02, 0), box(leaf, w - 0.07, 0.04, h - 0.04, x, F - 0.04, 0), rod([x - w / 2 + 0.05, F - 0.07, 0.03], [x + w / 2 - 0.05, F - 0.07, h - 0.08], 0.018, 0.018, "rgWool", 4),
  box("rgStoneC", w + 0.2, 0.13, 0.11, x, F - 0.04, h), ...[-1, 1].map((k) => box("rgStoneC", 0.09, 0.1, h, x + k * (w / 2 + 0.045), F - 0.03, 0))];
const slit = (x: number, z: number, w: number, h: number): P => [box("rgStoneC", w + 0.1, 0.07, h + 0.1, x, F - 0.015, z - 0.05), box("flameB", w, 0.03, h, x, F - 0.05, z), box("rgWood", 0.025, 0.02, h, x, F - 0.07, z)];

const BARN: Style = {
  h: 0.72, wall: "rgStoneB", seam: "rgStone", base: "rgStone", post: "rgStoneC", roof: TURF, ridge: "rgWood", rise: 0.56, profile: "sag",
  skin: (mid, len, h) => boulders(mid, len, h),
  corner: (x, y, h) => range(4).map((i) => box(i % 2 ? "rgStoneC" : "rgStone", i % 2 ? 0.26 : 0.34, i % 2 ? 0.34 : 0.26, h / 4, x, y, i * h / 4)),
  eye: (h) => [box("dark", 0.3, 0.04, 0.24, 0, -H - 0.07, h + 0.06), box("rgHay", 0.22, 0.05, 0.14, 0, -H - 0.09, h + 0.07), box("rgWood", 0.38, 0.08, 0.05, 0, -H - 0.09, h + 0.3)],
  dress: (look, mid, len, h) => {
    if (look === "door") return doorway(mid, 0.5, 0.52, "rgDoor");
    if (look === "win") return slit(mid, 0.3, 0.2, 0.2);
    if (look === "tech") return [...bale(mid - 0.18, F - 0.16, 0), ...bale(mid + 0.18, F - 0.16, 0), ...bale(mid, F - 0.14, 0.22, 0.9)];
    return [...drywall(mid - len / 2 + 0.05, mid + len / 2 - 0.05, F - 0.24, 0.24), dot("rgHay", mid, F - 0.09, 0.08, 0.16, 0.1)];
  },
};
const SHEAR: Style = {
  h: 0.9, wall: "rgPlaster", seam: "rgWood", base: "rgStone", post: "rgWood", roof: SLATE, ridge: "rgStoneC", rise: 0.62, profile: "pitch",
  skin: (mid, len, h) => [...boulders(mid, len, 0.34), box("rgWood", len, 0.07, 0.06, mid, F - 0.02, 0.34), ...range(Math.max(1, Math.round(len / 0.3))).map((i, _, all) => box("rgWood", 0.05, 0.04, h - 0.4, mid - len / 2 + (i + 0.5) * len / all.length, F - 0.01, 0.38))],
  corner: (x, y, h) => [box("rgStone", 0.32, 0.32, 0.36, x, y, 0), box("rgWood", 0.2, 0.2, h - 0.3, x, y, 0.36)],
  eye: (h) => [rod([0, -H - 0.04, h + 0.22], [0, -H - 0.1, h + 0.22], 0.17, 0.17, "rgWood", 10), rod([0, -H - 0.1, h + 0.22], [0, -H - 0.11, h + 0.22], 0.12, 0.12, "flameB", 10)],
  dress: (look, mid, len, h) => {
    const shed = (w: number): P => face("rgDoor", [[mid - w, F, h - 0.08], [mid + w, F, h - 0.08], [mid + w, F - 0.3, h - 0.28], [mid - w, F - 0.3, h - 0.28]], 0.05);
    if (look === "door") return [...doorway(mid, 0.54, 0.6, "rgDye"), ...shed(0.4)];
    if (look === "win") return [...slit(mid - 0.13, 0.46, 0.16, 0.24), ...slit(mid + 0.13, 0.46, 0.16, 0.24)];
    if (look === "tech") return [...shed(len / 2 - 0.02), ...bale(mid - 0.15, F - 0.15, 0), ...bale(mid + 0.17, F - 0.15, 0, 0.85)];
    return [...rack(mid, F - 0.16, Math.min(0.56, len - 0.1))];
  },
};

const barn = shellOf(BARN), shear = shellOf(SHEAR);
const chimney = (x: number, y: number, z: number): P => [box("rgStoneB", 0.24, 0.24, 0.46, x, y, z), box("rgStoneC", 0.32, 0.32, 0.07, x, y, z + 0.46), box("dark", 0.14, 0.14, 0.04, x, y, z + 0.53),
  rock("steam", x + 0.05, y, z + 0.74, 0.1, 0.1, 0.08, seeded(3), 0.1, 1), rock("steamB", x + 0.16, y + 0.05, z + 0.94, 0.13, 0.13, 0.1, seeded(5), 0.1, 1)];
/** Tufts and flat stones holding the turf down. */
const tufts = (z: (d: number) => number): P => [-1, 1].flatMap((k) => range(4).flatMap((i) => [stone(k * 0.55, -0.4 + i * 0.27, z(0.55) + 0.06, 0.07, 0.07, 0.045, i), dot("rgTurfC", k * 0.85, -0.3 + i * 0.24, z(0.85) + 0.07, 0.08, 0.05)]));
/** A louvred vent astride the ridge. */
const vent = (z: number, roof: string): P => [box("rgWood", 0.4, 0.5, 0.26, 0, 0, z - 0.06), ...[-1, 1].flatMap((k) => range(2).map((i) => box("dark", 0.02, 0.38, 0.04, k * 0.21, 0, z + 0.04 + i * 0.08))),
  ...[-1, 1].flatMap((k) => face(roof, [[k * 0.3, -0.33, z + 0.18], [k * 0.3, 0.33, z + 0.18], [0, 0.33, z + 0.42], [0, -0.33, z + 0.42]], 0.045))];

const barnParts: CutParts = barn.parts({
  rows: [["plain", "win"], ["door", "plain"], ["tech", "plain"]],
  row: (at) => at === 0 ? tufts(barn.zr) : at === 1 ? [...chimney(0.6, 0, barn.zr(0.6) - 0.1), ...tufts(barn.zr)] : vent(barn.top, "rgTurfB"),
  lone: () => [...chimney(0.7, 0.7, barn.zr(0.7) - 0.1), ...tufts(barn.zr)],
  end: () => [...chimney(0.6, 0.4, barn.zr(0.6) - 0.1)],
  knot: () => [...vent(barn.top, "rgTurfB"), dot("rgStoneC", 0, 0, barn.top + 0.47, 0.07)],
});
const shearParts: CutParts = shear.parts({
  rows: [["win", "tech"], ["door", "win"], ["plain", "win"]],
  row: (at) => at === 1 ? chimney(-0.65, 0, shear.zr(0.65) - 0.1) : at === 0 ? vent(shear.top, "rgSlateB") : [-1, 1].flatMap((k) => [box("rgWood", 0.34, 0.36, 0.05, k * 0.6, 0, shear.zr(0.6) + 0.03), box("flameB", 0.26, 0.28, 0.03, k * 0.6, 0, shear.zr(0.6) + 0.07)]),
  lone: () => vent(shear.top, "rgSlateB"),
  end: () => chimney(0.65, 0.4, shear.zr(0.65) - 0.1),
  knot: () => [box("rgPlaster", 0.46, 0.46, 0.34, 0, 0, shear.top - 0.12), ...pyramid(["rgSlate", "rgSlateB"], 0, 0, shear.top + 0.22, 0.38, 0.34, "rgStoneC")],
});

/** A barn end opening on its own small fold, the sheep in it. */
const fold = (): P => [...barn.wing("door"), ...moved(turned(drywall(-0.75, 0.05, 0), Math.PI / 2), -1.3, -1.45), ...moved(turned(drywall(-0.75, 0.05, 0), Math.PI / 2), 1.3, -1.45),
  ...drywall(-1.3, -0.45, -2.15), ...drywall(0.45, 1.3, -2.15), ...sheep(-0.7, -1.65, 0.4), ...sheep(0.68, -1.55, 2.6), ...sheep(0.15, -1.95, -0.3), ...haystack(-1.0, -1.32, 0.17, 0.34)];
/** The hay loft in the angle: a tall stone gable with its open door and hoist. */
const loft = (): P => {
  const c = -1, h = 1.5;
  return [...barn.bend(), box("rgStoneB", 0.9, 0.9, h, c, c, 0), ...range(8).map((i) => box(RG_STONES[i % 3], 0.94, 0.94, 0.05, c, c, 0.12 + i * 0.17)),
    ...pyramid(TURF, c, c, h, 0.62, 0.7, "rgWood"), box("dark", 0.42, 0.04, 0.46, c, c - 0.47, 0.85), box("rgHay", 0.36, 0.08, 0.24, c, c - 0.48, 0.85), box("rgWood", 0.1, 0.5, 0.08, c, c - 0.62, 1.36),
    rod([c, c - 0.84, 1.38], [c, c - 0.84, 0.66], 0.012, 0.012, "rgWool", 4), ...bale(c, c - 0.84, 0.44, 0.9), ...haystack(c - 0.62, c + 0.5, 0.22, 0.46)];
};
/** The round dry-stone tower of the T, its turf cone high over the ridges. */
const roundel = (): P => {
  const z = barn.top - 0.35;
  return [...barn.fork(), cyl("rgStoneB", 0.52, 1.0, 0, 0, z, 12, 0.44), ...[0.22, 0.5, 0.78].map((d) => cyl("rgStoneC", 0.52 - d * 0.075, 0.06, 0, 0, z + d, 12)),
    ...range(4).flatMap((i) => turned([box("flameB", 0.11, 0.03, 0.18, 0, -0.475, z + 0.56)], i * Math.PI / 2)), ...cone(TURF, 0, 0, z + 1.0, 0.64, 0.8, 10, "rgWood"), rod([0, 0, z + 1.8], [0, 0, z + 2.1], 0.02, 0.015, "rgWood", 4), dot("rgWool", 0, 0, z + 2.12, 0.07)];
};
/** The shearing porch: an open slate roof on posts, the fleeces heaped under it. */
const porch = (): P => {
  const out: P = [...shear.wing("door")];
  for (const x of [-1.15, 0, 1.15]) out.push(box("rgWood", 0.11, 0.11, 0.66, x, -1.95, 0));
  for (let i = 0; i < 10; i++) out.push(...face(SLATE[i % 3], [[-1.3 + i * 0.26, -1.18, 0.92], [-1.04 + i * 0.26, -1.18, 0.92], [-1.04 + i * 0.26, -2.05, 0.66], [-1.3 + i * 0.26, -2.05, 0.66]], 0.05));
  return [...out, ...bale(-0.8, -1.55, 0, 1.2), ...bale(-0.45, -1.7, 0, 1.1), ...bale(-0.63, -1.6, 0.25, 1.1), ...bale(0.75, -1.5, 0, 1.15), ...sheep(0.25, -2.15, 0.2), ...sheep(-0.25, -2.25, 2.9), box("rgWood", 0.55, 0.28, 0.1, 0.45, -1.8, 0.12)];
};
/** The dye house: its drying frames and vats in the angle. */
const loom = (): P => {
  const c = -1;
  return [...shear.bend(), ...hung(c, c - 0.3, 0.95, ["rgDye", "rgDyeB", "rgWool"], 0.98), ...moved(turned(hung(0, 0, 0.8, ["rgDyeB", "rgDye"], 0.82), Math.PI / 2), c - 0.5, c + 0.3),
    ...[[c + 0.1, c + 0.15, "rgDye"], [c + 0.3, c - 0.55, "rgDyeB"]].flatMap(([x, y, r]) => [cyl("rgWood", 0.22, 0.24, x as number, y as number, 0, 10), cyl(r as string, 0.19, 0.02, x as number, y as number, 0.24, 10)])];
};
/** The cheese tower: a slatted round loft on the T, rounds drying under its slate cap. */
const dairy = (): P => {
  const z = shear.top - 0.2, post = (i: number): Vec3 => [Math.cos(i * Math.PI / 4) * 0.46, Math.sin(i * Math.PI / 4) * 0.46, z];
  return [...shear.fork(), cyl("rgPlaster", 0.54, 0.3, 0, 0, z - 0.25, 8), cyl("rgWood", 0.58, 0.07, 0, 0, z + 0.05, 8), ...range(8).map((i) => rod(post(i), [post(i)[0], post(i)[1], z + 0.58], 0.032, 0.032, "rgWood", 4)),
    ...range(6).flatMap((i) => wheelOfCheese(Math.cos(i * 1.05) * 0.27, Math.sin(i * 1.05) * 0.27, z + 0.12, 0.15)), ...wheelOfCheese(0, 0, z + 0.22, 0.17), cyl("rgWood", 0.56, 0.07, 0, 0, z + 0.58, 8), ...cone(SLATE, 0, 0, z + 0.65, 0.7, 0.66, 8, "rgStoneC")];
};

export const RIDGE_CUT: { ruins: Record<string, CutBuilding>; names: Record<string, string>; own: Record<string, CutParts>; joined: CutJoined } = {
  ruins: {
    sheepbarn: { kind: "rgbarn", head: "rgfold", bend: "rgloft", fork: "rground", name: "La bergerie longue", looks: ["sous la tourbe", "à la cheminée", "à la lucarne"] },
    shearhall: { kind: "rgshear", head: "rgporch", bend: "rgdyer", fork: "rgdairy", name: "La salle de tonte", looks: ["à la lucarne", "à la cheminée", "aux jours de toit"] },
  },
  names: { rgbarn: "Grange de pierre", rgfold: "Bergerie et son parc", rgloft: "Fenil", rground: "Tour ronde", rgshear: "Salle de tonte", rgporch: "Auvent de tonte", rgdyer: "Teinturerie", rgdairy: "Séchoir à fromages" },
  own: { rgbarn: barnParts, rgshear: shearParts },
  joined: { rgfold: { Head: fold }, rgloft: { Turn: loft }, rground: { Fork: roundel }, rgporch: { Head: porch }, rgdyer: { Turn: loom }, rgdairy: { Fork: dairy } },
};
