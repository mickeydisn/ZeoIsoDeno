/** The old boats of the links: raft, dugout, merchant ship, barge, paddle steamer, cargo ship, with their moving parts. */
import type { Primitive, Vec3 } from "../../../../libs/engine/asset/voxelEnv/types.ts";
import { log, rod } from "../../../../libs/engine/generator/voxelBuilding/kits/camp/camp.ts";
import { skin } from "../../../../libs/engine/generator/voxelBuilding/kits/camp/age1.ts";
import { box, cyl, type Rng } from "../../../../libs/engine/generator/voxelBuilding/kits/drawing/hameauOutils.ts";
import { type Boat, SAIL_MAIN, swaying } from "../../../../libs/engine/generator/voxelBuilding/kits/boats/boats.ts";
import { bench, cask, coil, cord, hatch, hull, lantern, mast, panel, sail, type Station } from "../../../../libs/engine/generator/voxelBuilding/kits/boats/boatParts.ts";
import type { Moving } from "../../../../libs/engine/generator/voxelBuilding/kits/village/hameau.ts";

/** The tags of the moving parts. */
export const WHEEL_LEFT = 1, WHEEL_RIGHT = 2, CRANE = 3, SAIL_AFT = 5;

/** A paddle: its shaft from a to b, the blade at b. */
const paddle = (a: Vec3, b: Vec3): Primitive[] => [
  rod(a, b, 0.013, 0.013, "spar", 5), box("plank", 0.16, 0.08, 0.02, b[0], b[1], b[2], Math.atan2(b[1] - a[1], b[0] - a[0])),
];

/** Age 1: logs lashed together, a steering oar, a bundle and a water skin. */
const radeau: Boat = (rng) => {
  const out: Primitive[] = [];
  for (let i = 0; i < 6; i++) {
    const y = -0.4 + i * 0.16, a = -0.72 + rng() * 0.14, b = 0.68 + rng() * 0.14;
    out.push(...log([a, y, 0.05], [b, y, 0.05], 0.085, i % 2 ? "log" : "logB", "logCut"));
  }
  // two cross pieces, lashed on every log
  for (const x of [-0.45, 0.42]) {
    out.push(rod([x, -0.52, 0.15], [x, 0.52, 0.15], 0.04, 0.035, "spar", 6));
    for (let i = 0; i < 6; i++) out.push(rod([x - 0.02, -0.4 + i * 0.16 - 0.03, 0.17], [x + 0.02, -0.4 + i * 0.16 + 0.03, 0.17], 0.03, 0.03, "rope", 5));
  }
  out.push(...paddle([-0.3, 0.12, 0.3], [-0.94, 0.3, 0.06]), ...paddle([0.05, -0.32, 0.18], [0.66, -0.34, 0.18]));
  out.push({ shape: "blob", detail: 1, role: "hideSack", jitter: 0.2, seed: 7, pos: [0.3, 0.14, 0.2], scale: [0.13, 0.11, 0.09] });
  out.push(cord([0.2, 0.14, 0.24], [0.4, 0.14, 0.24]), ...coil(-0.2, -0.2, 0.135));
  return out;
};

/** Age 2: one hollowed trunk, its ends rising, two seats and a paddle. */
const pirogue: Boat = () => {
  const st: Station[] = [[-0.98, 0.02, 0.01, 0.27], [-0.74, 0.19, 0.11, 0.2], [-0.3, 0.27, 0.18, 0.17], [0.3, 0.27, 0.18, 0.17], [0.74, 0.19, 0.11, 0.21], [1.04, 0.02, 0.01, 0.31]];
  return [
    ...hull(st, ["logB", "log", "log"], "cut", "hollow", 0.1),
    ...[-0.4, 0.36].map((x) => box("plank", 0.1, 0.44, 0.035, x, 0, 0.13)),
    ...paddle([-0.1, -0.1, 0.19], [0.55, 0.06, 0.17]), ...coil(-0.66, 0, 0.11, 0.06), ...lantern(0.82, 0, 0.14),
  ];
};

/** Crates and sacks stowed on a deck. */
const stowed = (rng: Rng, x: number, y: number, z: number, n: number): Primitive[] => Array.from({ length: n }, (_, i) => {
  const cx = x + (i % 2) * 0.19 + (rng() - 0.5) * 0.03, cy = y + Math.floor(i / 2) * 0.19 - 0.1;
  return i % 3 === 2
    ? { shape: "blob" as const, detail: 1, role: "sack", jitter: 0.14, seed: i + 3, pos: [cx, cy, z + 0.07] as [number, number, number], scale: [0.09, 0.11, 0.08] as [number, number, number] }
    : box("crate", 0.17, 0.17, 0.13, cx, cy, z, (rng() - 0.5) * 0.25);
});

/** Ages 4-5: the merchant ship, a raised stern, two dirty sails and its cargo on deck. */
const voilier: Boat = (rng) => {
  const st: Station[] = [[-1.55, 0.36, 0.22, 0.62], [-1.0, 0.56, 0.38, 0.46], [-0.2, 0.63, 0.45, 0.4], [0.75, 0.52, 0.36, 0.44], [1.35, 0.26, 0.15, 0.55], [1.66, 0.02, 0.01, 0.68]];
  const out: Primitive[] = [...hull(st, ["tar", "tarB", "woodB", "wood", "woodB"], "cut", "deck", 0.08)];
  // the stern castle, its rail and the rudder
  out.push(box("wood", 0.5, 0.72, 0.24, -1.2, 0, 0.36), box("plank", 0.58, 0.82, 0.04, -1.2, 0, 0.6), box("lamp", 0.02, 0.13, 0.08, -0.945, -0.14, 0.45), box("hollow", 0.02, 0.15, 0.2, -0.945, 0.12, 0.37));
  for (const s of [-1, 1]) {
    out.push(rod([-1.48, s * 0.4, 0.76], [-0.92, s * 0.4, 0.76], 0.016, 0.016, "cut", 5));
    for (const x of [-1.46, -1.2, -0.94]) out.push(cyl("spar", 0.014, 0.13, x, s * 0.4, 0.63, 5));
  }
  out.push(box("woodB", 0.16, 0.05, 0.42, -1.66, 0, 0.08), rod([-1.6, 0, 0.5], [-1.3, 0, 0.74], 0.018, 0.018, "spar", 5));
  // the two masts and the bowsprit
  out.push(...mast(0.3, 0.3, 2.5, 0.055), ...mast(-0.62, 0.3, 1.95, 0.042), ...swaying(SAIL_MAIN, sail(0.36, 1.0, 2.25, 1.4, 0.3)), ...swaying(SAIL_AFT, sail(-0.57, 0.92, 1.72, 0.95, 0.2)));
  out.push(rod([1.5, 0, 0.62], [2.12, 0, 0.88], 0.035, 0.022, "spar", 6));
  out.push(cord([0.3, 0, 2.48], [2.1, 0, 0.88]), cord([0.3, 0, 2.48], [-0.62, 0, 1.93]), cord([-0.62, 0, 1.93], [-1.48, 0, 0.66]));
  for (const s of [-1, 1]) for (const x of [0.12, -0.02]) out.push(cord([0.3, 0, 2.3], [x, s * 0.57, 0.44]));
  // a lantern at the head of the main mast
  out.push(...lantern(0.3, 0, 2.48), cyl("spar", 0.012, 0.14, 0.3, 0, 2.48, 4));
  out.push(...hatch(0.62, 0, 0.33, 0.42, 0.42), ...hatch(-0.2, -0.06, 0.32), ...bench(-0.75, 0.3, 0.32), ...coil(-0.85, -0.3, 0.33), ...stowed(rng, -0.45, 0.14, 0.32, 2), ...cask(0.02, -0.36, 0.32), ...cask(0.16, -0.38, 0.32), ...coil(1.12, 0, 0.42));
  return [...out, ...lantern(-1.5, 0.3, 0.62), ...lantern(1.42, 0, 0.55)];
};

/** The barge: long, flat and tarred, a plank cabin aft and an open hold full of cargo. */
const peniche: Boat = () => {
  const st: Station[] = [[-1.55, 0.36, 0.3, 0.36], [-1.2, 0.54, 0.46, 0.3], [1.1, 0.54, 0.46, 0.3], [1.5, 0.36, 0.26, 0.37], [1.68, 0.08, 0.04, 0.44]];
  const out: Primitive[] = [...hull(st, ["tar", "tarB", "woodB"], "cut", "deck", 0.1)];
  // the cabin: plank walls, a roof of patched canvas, a lit window and the stove pipe
  out.push(box("wood", 0.56, 0.72, 0.36, -0.98, 0, 0.2), box("lamp", 0.02, 0.14, 0.1, -0.695, -0.16, 0.34), box("hollow", 0.02, 0.17, 0.28, -0.695, 0.15, 0.21));
  for (const s of [-1, 1]) out.push(...panel(s < 0 ? "canvas" : "canvasB", [-1.32, s * 0.45, 0.55], [-0.66, s * 0.45, 0.55], [-0.66, 0, 0.7], [-1.32, 0, 0.7], 0.035));
  out.push(cyl("ironB", 0.035, 0.26, -1.14, 0.2, 0.6, 7), cyl("ironB", 0.055, 0.02, -1.14, 0.2, 0.86, 7));
  // the hold: coamings, cross beams, the cargo, a canvas rolled back
  for (const s of [-1, 1]) out.push(box("plankB", 1.62, 0.05, 0.09, 0.25, s * 0.38, 0.2));
  for (const x of [-0.56, 1.06]) out.push(box("plankB", 0.05, 0.8, 0.09, x, 0, 0.2));
  // the floor of the hold stays free: the page stows the load carried there
  out.push(box("plank", 1.56, 0.7, 0.012, 0.25, 0, 0.2));
  out.push(rod([0.9, -0.36, 0.33], [0.9, 0.36, 0.33], 0.07, 0.07, "canvas", 8), ...coil(1.28, 0, 0.2), ...hatch(1.14, -0.2, 0.2, 0.24, 0.24), ...bench(-1.38, -0.36, 0.2, 1.57));
  out.push(rod([-1.55, 0, 0.45], [-1.9, 0.1, 0.02], 0.03, 0.03, "spar", 5), box("plankB", 0.22, 0.05, 0.14, -1.9, 0.1, -0.02));
  out.push(cord([1.55, 0.1, 0.42], [1.05, 0.5, 0.3]), rod([-0.3, 0.46, 0.34], [1.2, 0.4, 0.38], 0.016, 0.016, "spar", 5));
  return [...out, ...lantern(1.52, 0, 0.38), ...lantern(-1.3, -0.32, 0.56)];
};

/** A paddle wheel at (x, y): its rim, its spokes and its boards, turning about the side axis. */
function paddleWheel(x: number, y: number, z: number, r: number, part: number): Primitive[] {
  const out: Primitive[] = [], n = 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2 * Math.PI / n, b = a + 2 * Math.PI / n;
    const at = (t: number, k: number, dy: number): [number, number, number] => [x + Math.cos(t) * k, y + dy, z + Math.sin(t) * k];
    out.push(rod(at(a, 0, 0), at(a, r, 0), 0.022, 0.022, "ironB", 4), rod(at(a, r * 0.8, 0), at(b, r * 0.8, 0), 0.02, 0.02, "red", 4));
    // the board that beats the water
    out.push(...panel("plank", at(a, r * 0.78, -0.13), at(a, r * 0.78, 0.13), at(a, r * 1.12, 0.13), at(a, r * 1.12, -0.13), 0.03));
  }
  out.push(rod([x, y - 0.15, z], [x, y + 0.15, z], 0.055, 0.055, "iron", 8));
  return out.map((p) => ({ ...p, part }));
}

/** The box over a paddle wheel: a closed half drum, pale boards, a red rim and a sunburst outside. */
function drum(x: number, y: number, z: number, r: number, side: number): Primitive[] {
  const out: Primitive[] = [], n = 8, outer = y + side * 0.16, inner = y - side * 0.16;
  const at = (i: number, k: number, yy: number): [number, number, number] => [x + Math.cos(i * Math.PI / n) * k, yy, z + Math.sin(i * Math.PI / n) * k];
  for (let i = 0; i < n; i++) {
    out.push(...panel("white", at(i, r, inner), at(i + 1, r, inner), at(i + 1, r, outer), at(i, r, outer), 0.03));
    out.push(skin("box1", [x, outer, z], at(i, r, outer), at(i + 1, r, outer), 0.02), rod(at(i, r + 0.015, outer), at(i + 1, r + 0.015, outer), 0.022, 0.022, "red", 5));
  }
  for (let i = 1; i < n; i++) out.push(rod([x, outer + side * 0.02, z], at(i, r * 0.85, outer + side * 0.02), 0.012, 0.012, "white", 4));
  return out;
}

/** Ages 6-7: the paddle steamer, its two wheels, the tall funnel and the wheelhouse. */
const vapeur: Boat = (rng) => {
  const st: Station[] = [[-1.75, 0.34, 0.22, 0.46], [-1.2, 0.54, 0.4, 0.38], [0.9, 0.54, 0.4, 0.38], [1.5, 0.3, 0.18, 0.46], [1.95, 0.02, 0.01, 0.56]];
  const out: Primitive[] = [...hull(st, ["rustB", "hullPaintB", "hullPaint", "white"], "red", "deck", 0.07)];
  for (const [s, tag] of [[-1, WHEEL_LEFT], [1, WHEEL_RIGHT]]) {
    out.push(...paddleWheel(-0.1, s * 0.71, 0.31, 0.43, tag), ...drum(-0.1, s * 0.71, 0.4, 0.36, s));
    out.push(box("plankB", 1.1, 0.2, 0.04, -0.1, s * 0.6, 0.34));
  }
  // the deck house, its lit windows and roof, the wheelhouse above
  out.push(box("white", 0.9, 0.58, 0.32, -0.85, 0, 0.3), box("plankB", 1.0, 0.68, 0.045, -0.85, 0, 0.62));
  for (const x of [-1.15, -0.95, -0.75, -0.55]) for (const s of [-1, 1]) out.push(box("lamp", 0.09, 0.015, 0.1, x, s * 0.293, 0.43));
  out.push(box("wood", 0.34, 0.4, 0.28, -0.62, 0, 0.66), box("glass", 0.02, 0.3, 0.11, -0.445, 0, 0.79), box("canvasB", 0.44, 0.5, 0.045, -0.62, 0, 0.94));
  // the funnel: riveted bands, a rusty lip and its smoke
  out.push(cyl("funnel", 0.14, 0.98, 0.34, 0, 0.3, 12, 0.125), cyl("red", 0.147, 0.13, 0.34, 0, 0.98, 12), cyl("rustB", 0.15, 0.06, 0.34, 0, 1.27, 12), cyl("tar", 0.11, 0.012, 0.34, 0, 1.33, 12));
  for (const z of [0.52, 0.76]) out.push(cyl("ironB", 0.148, 0.025, 0.34, 0, z, 12));
  for (let i = 0; i < 3; i++) out.push({ shape: "blob", detail: 1, role: "smoke", jitter: 0.2, seed: i + 1, pos: [0.34, 0, 1.5 + i * 0.2], scale: [0.09, 0.09, 0.08] });
  for (const s of [-1, 1]) out.push(cord([0.34, 0, 1.2], [0.86, s * 0.5, 0.4]), cord([0.34, 0, 1.2], [-0.2, s * 0.46, 0.4]));
  out.push(...mast(1.25, 0.34, 1.5, 0.028), cord([1.25, 0, 1.48], [1.92, 0, 0.58]), ...stowed(rng, 0.62, 0.2, 0.31, 2), ...hatch(0.82, -0.14, 0.31, 0.4, 0.34), ...hatch(-0.12, 0, 0.31, 0.3, 0.4), ...bench(1.2, -0.22, 0.31, 0.3), ...cask(-1.45, 0.14, 0.31), ...cask(-1.42, -0.12, 0.31), ...cask(1.02, 0.28, 0.31), ...coil(1.45, 0, 0.4));
  return [...out, ...lantern(1.72, 0, 0.48), ...lantern(-1.66, 0, 0.45), ...lantern(1.25, 0, 1.4)];
};

/** Ages 8-9: the rusty cargo ship, its bridge aft, containers in the holds and a crane. */
const cargo: Boat = (rng) => {
  const st: Station[] = [[-2.15, 0.42, 0.3, 0.62], [-1.7, 0.66, 0.54, 0.54], [1.3, 0.66, 0.54, 0.54], [1.9, 0.46, 0.3, 0.64], [2.35, 0.03, 0.02, 0.74]];
  const out: Primitive[] = [...hull(st, ["rustB", "rust", "hullPaintB", "hullPaint", "hullPaint"], "ironB", "iron", 0.08)];
  // streaks of rust down the plates
  for (let i = 0; i < 9; i++) {
    const x = -1.55 + i * 0.34 + rng() * 0.1, s = i % 2 ? 1 : -1, h = 0.1 + rng() * 0.2;
    out.push(box(i % 3 ? "rust" : "rustB", 0.035 + rng() * 0.04, 0.012, h, x, s * 0.668, 0.5 - h));
  }
  // the bridge: two floors, lit windows, the funnel and the radio mast
  out.push(box("white", 0.56, 0.96, 0.4, -1.6, 0, 0.46), box("white", 0.42, 0.78, 0.3, -1.6, 0, 0.86), box("ironB", 0.6, 1.02, 0.035, -1.6, 0, 0.855), box("ironB", 0.48, 0.86, 0.04, -1.6, 0, 1.16));
  out.push(box("glass", 0.02, 0.68, 0.12, -1.385, 0, 0.98));
  for (const y of [-0.3, -0.1, 0.1, 0.3]) out.push(box("lamp", 0.02, 0.09, 0.09, -1.315, y, 0.62));
  out.push(cyl("funnel", 0.13, 0.42, -1.74, 0, 1.2, 10, 0.11), cyl("red", 0.137, 0.1, -1.74, 0, 1.44, 10), cyl("tar", 0.095, 0.012, -1.74, 0, 1.62, 10));
  for (let i = 0; i < 2; i++) out.push({ shape: "blob", detail: 1, role: "smoke", jitter: 0.2, seed: i + 5, pos: [-1.74, 0, 1.8 + i * 0.2], scale: [0.08, 0.08, 0.07] });
  out.push(...mast(-1.46, 1.19, 1.9, 0.015), rod([-1.46, -0.16, 1.74], [-1.46, 0.16, 1.74], 0.008, 0.008, "iron", 4));
  // the containers on the hatches, faded and rusted, never twice the same stack
  const tones = ["box1", "box2", "box3", "box2", "box4"];
  [-0.95, -0.4, 0.75, 1.3].forEach((x, i) => {
    for (const [j, y] of [-0.27, 0.27].entries()) {
      const high = 1 + Number(rng() < 0.5 && i < 3);
      for (let k = 0; k < high; k++) {
        const tone = tones[(i * 2 + j + k * 3) % tones.length];
        out.push(box(tone, 0.48, 0.46, 0.22, x, y, 0.46 + k * 0.23), ...[-0.14, 0, 0.14].map((d) => box("ironB", 0.014, 0.47, 0.2, x + d, y, 0.47 + k * 0.23)));
      }
    }
  });
  // the crane: a post on deck, the jib and its hook (they swing)
  out.push(cyl("rustB", 0.09, 0.8, 0.18, 0, 0.46, 8, 0.07));
  const jib: Primitive[] = [
    box("brass", 0.16, 0.16, 0.12, 0.18, 0, 1.24), rod([0.18, 0, 1.32], [0.95, 0, 1.72], 0.035, 0.025, "brass", 6), rod([0.18, 0, 1.36], [-0.12, 0, 1.34], 0.05, 0.05, "ironB", 6),
    cord([0.18, 0, 1.55], [0.95, 0, 1.72], 0.008, "ironB"), cord([0.95, 0, 1.72], [0.95, 0, 1.2], 0.007, "ironB"), box("ironB", 0.05, 0.05, 0.07, 0.95, 0, 1.14), rod([0.18, 0, 1.3], [0.18, 0, 1.57], 0.02, 0.02, "iron", 5),
  ];
  out.push(...jib.map((p) => ({ ...p, part: CRANE })));
  out.push(...mast(1.95, 0.56, 1.2, 0.02), ...coil(1.75, 0.18, 0.56), box("ironB", 0.1, 0.1, 0.07, 1.82, -0.18, 0.56));
  return [...out, ...lantern(2.05, 0, 0.66), ...lantern(-2.08, 0, 0.62), ...lantern(1.95, 0, 1.2)];
};

export const OLD_BOATS: Record<string, Boat> = { radeau, pirogue, voilier, peniche, vapeur, cargo };

/** A sail swinging a little about its mast, at x along the boat. */
const sway = (part: number, x: number, speed: number) => ({ part, pivot: [x, 0, 0] as [number, number, number], axis: [0, 0, 1] as [number, number, number], speed, swing: 0.09 });

export const OLD_BOATS_MOVING: Record<string, Moving> = {
  voilier: { parts: [sway(SAIL_MAIN, 0.3, 0.8), sway(SAIL_AFT, -0.62, 1)] },
  vapeur: { parts: [WHEEL_LEFT, WHEEL_RIGHT].map((part, i) => ({ part, pivot: [-0.1, i ? 0.71 : -0.71, 0.31], axis: [0, 1, 0], speed: 3 })) },
  cargo: { parts: [{ part: CRANE, pivot: [0.18, 0, 1.3], axis: [0, 0, 1], speed: 0.5, swing: 0.5 }] },
};
