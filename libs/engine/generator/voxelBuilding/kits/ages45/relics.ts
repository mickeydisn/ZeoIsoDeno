/**
 * What the capsule and the old people left behind (a half buried piece of hull, a ruin, a grotto) and the
 * short decoration walls, one in the look of each of the ages 1 to 5 (kit "ages").
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { wallBeams } from "../village/bourg.ts";
import { rock, rod } from "../camp/camp.ts";
import { box, cyl, ground, post, trunk } from "../drawing/hameauOutils.ts";
import { type AgePiece, hangingLamp, stoneBlock } from "../drawing/ageTools.ts";

/** A capsule part half buried in a crater, 1 x 1: white plates, an orange stripe, a broken pipe. */
const epavePiece: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("spoil", 0.45, 1, 1, 801)];
  out.push(box("hullWhite", 0.5, 0.34, 0.12, -0.04, 0, 0.05, 0.5, 0.35, 0.25), box("hullOrange", 0.09, 0.36, 0.13, 0.03, 0.02, 0.06, 0.5, 0.35, 0.25), box("glass", 0.12, 0.12, 0.05, -0.12, -0.03, 0.17, 0.5, 0.35, 0.25));
  out.push(rod([0.1, 0.05, 0.05], [0.3, 0.22, 0.28], 0.04, 0.035, "steel", 7), cyl("iron", 0.055, 0.03, 0.3, 0.22, 0.27, 7), rod([-0.2, 0.18, 0.02], [-0.3, 0.3, 0.2], 0.012, 0.012, "needleRed", 4));
  for (let i = 0; i < 6; i++) out.push(rock(i % 2 ? "earthDark" : "stoneDark", (rng() - 0.5) * 0.7, (rng() - 0.5) * 0.7, 0.03, 0.08, 0.07, 0.05, rng, 0.25, 0));
  return out;
};

/** Ruin 2 x 2: broken stone columns, a fallen one, a piece of arch, moss and grass. */
const ruine: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.94, 1, 1, 802)];
  out.push(box("cutB", 1.5, 1.35, 0.08, 0, -0.05, 0));
  [[-0.6, -0.55, 1.3], [0.1, -0.55, 0.85], [0.65, -0.55, 0.4], [-0.6, 0.35, 0.3]].forEach(([x, y, h]) => {
    out.push(box("cut", 0.34, 0.34, 0.1, x, y, 0.08), cyl("cutTop", 0.13, h, x, y, 0.18, 9, 0.11), rock("moss", x + 0.03, y, 0.19 + h, 0.12, 0.12, 0.05, rng, 0.3, 0));
  });
  out.push(box("cut", 0.95, 0.24, 0.2, -0.4, -0.55, 1.48, 0, 0, 0.08));
  for (let i = 0; i < 3; i++) out.push(cyl("cutTop", 0.12, 0.24, 0.05 + i * 0.27, 0.45 + i * 0.06, 0.2, 9));
  for (let i = out.length - 3; i < out.length; i++) out[i] = { ...out[i], rot: [0, 1.571, 0.22] };
  for (let i = 0; i < 9; i++) out.push(rock(i % 3 ? "stone" : "moss", (rng() - 0.5) * 1.6, 0.1 + rng() * 0.7, 0.07, 0.12, 0.1, 0.08, rng, 0.3, 0));
  return out;
};

/** Grotto 2 x 2: a mound of big rocks with a dark mouth to the south and a painted sign. */
const grotte: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.95, 1, 1, 803)];
  const rocks: [number, number, number, number, number][] = [
    [-0.55, -0.15, 0.3, 0.4, 0.55], [0.55, -0.15, 0.3, 0.4, 0.55], [0, -0.45, 0.4, 0.55, 0.65], [-0.5, -0.5, 0.25, 0.4, 0.4], [0.5, -0.5, 0.25, 0.4, 0.4],
    [-0.48, 0.3, 0.22, 0.28, 0.4], [0.48, 0.3, 0.22, 0.28, 0.4], [0, -0.05, 0.85, 0.55, 0.3],
  ];
  rocks.forEach(([x, y, z, rx, rz], i) => out.push(rock(i % 3 === 1 ? "stoneDark" : "stone", x, y, Math.max(z, rz * 0.9), rx, 0.4, rz, rng, 0.14, 1)));
  out.push(box("pitDark", 0.6, 0.3, 0.58, 0, 0.36, 0), cyl("pitDark", 0.3, 0.02, 0, 0.55, 0.01, 10));
  out.push(rock("moss", -0.2, -0.4, 1.05, 0.3, 0.25, 0.08, rng, 0.3, 0), rock("moss", 0.35, -0.05, 1.1, 0.2, 0.2, 0.06, rng, 0.3, 0));
  out.push(box("paintRed", 0.16, 0.02, 0.05, 0.56, 0.62, 0.34, 0.3), box("paintRed", 0.05, 0.02, 0.17, 0.56, 0.625, 0.28, 0.3));
  return out;
};

/** Age 1 wall: pointed stakes tied with a band of hide. */
const murAge1: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.46, 1, 0.45, 811)];
  for (let i = 0; i < 6; i++) {
    const x = -0.4 + i * 0.16, h = 0.45 + rng() * 0.12;
    out.push(post(x, 0, h, 0.065, i % 2 ? "log" : "logB", 6), cyl("logCut", 0.065, 0.1, x, 0, h, 6, 0.005));
  }
  out.push(box("hide", 0.95, 0.16, 0.08, 0, 0, 0.3));
  return out;
};

/** Age 2 wall: three crossed logs between two posts. */
const murAge2: AgePiece = () => {
  const out: Primitive[] = [...ground("earth", 0.46, 1, 0.45, 812)];
  for (let i = 0; i < 3; i++) out.push(...trunk([-0.49, 0, 0.09 + i * 0.15], [0.49, 0, 0.09 + i * 0.15], 0.085, i % 2 ? "log" : "logC", "logCut", 7));
  for (const x of [-0.36, 0.36]) out.push(post(x, 0.11, 0.62, 0.055, "logB", 6), post(x, -0.11, 0.62, 0.055, "logB", 6), box("rope", 0.1, 0.3, 0.06, x, 0, 0.5));
  return out;
};

/** Age 3 wall: pale plaster with dark beams under a small run of tiles. */
const murAge3: AgePiece = () => [
  box("stone", 1, 0.3, 0.14, 0, 0, 0), box("plaster", 0.98, 0.2, 0.42, 0, 0, 0.14),
  ...wallBeams([-0.47, 0.1], [0.47, 0.1], [0, 1], 0.14, 0.42, 0.47), ...wallBeams([-0.47, -0.1], [0.47, -0.1], [0, -1], 0.14, 0.42, 0.47),
  box("tile", 1, 0.19, 0.05, 0, 0.07, 0.56, 0, -0.5), box("tileB", 1, 0.19, 0.05, 0, -0.07, 0.56, 0, 0.5), box("tileRidge", 1, 0.07, 0.05, 0, 0, 0.6),
];

/** Age 4 wall: cut stone with battlements. */
const murAge4: AgePiece = () => {
  const out: Primitive[] = stoneBlock(-0.47, 0.47, -0.17, 0.17, 0.55);
  for (const x of [-0.35, 0, 0.35]) out.push(box("cut", 0.24, 0.36, 0.18, x, 0, 0.55), box("cutTop", 0.26, 0.38, 0.04, x, 0, 0.73));
  return out;
};

/** Age 5 wall: ochre adobe with lanterns on a rope. */
const murAge5: AgePiece = () => [
  ...stoneBlock(-0.47, 0.47, -0.14, 0.14, 0.45, 0, "adobe"),
  ...hangingLamp(-0.42, 0, 0.45, 0.5), ...hangingLamp(0.1, 0, 0.45, 0.5, "flagOchre"),
  rod([-0.42, 0, 0.62], [0.42, 0, 0.62], 0.012, 0.012, "rope", 4),
];

/** Torch post 1 x 1, the street lamp of the wooden hamlet: a tall pole on stones, a burning basket. */
const torchere: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.4, 1, 1, 821)];
  for (let i = 0; i < 6; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", Math.cos(i * 1.05) * 0.2, Math.sin(i * 1.05) * 0.2, 0.06, 0.09, 0.09, 0.08, rng, 0.2, 0));
  out.push(post(0, 0, 1.25, 0.06, "log", 7), box("rope", 0.16, 0.16, 0.07, 0, 0, 0.95), cyl("woodDark", 0.09, 0.16, 0, 0, 1.22, 8, 0.19));
  out.push({ shape: "blob", role: "flame", pos: [0, 0, 1.52], scale: [0.13, 0.13, 0.2], detail: 0, jitter: 0.3, seed: 21 });
  return out;
};

export const RELICS: Record<string, AgePiece> = { epave_piece: epavePiece, ruine, grotte, mur_age1: murAge1, mur_age2: murAge2, mur_age3: murAge3, mur_age4: murAge4, mur_age5: murAge5, torchere };
