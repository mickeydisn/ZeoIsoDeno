/**
 * What the capsule and the old people left behind (a half buried piece of hull, a ruin, a grotto) and the
 * torch post (kit "ages").
 */
import type { Primitive } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { box, cyl, ground, post } from "../drawing/hameauOutils.ts";
import { type AgePiece } from "../drawing/ageTools.ts";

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

/** Torch post 1 x 1, the street lamp of the wooden hamlet: a tall pole on stones, a burning basket. */
const torchere: AgePiece = (rng) => {
  const out: Primitive[] = [...ground("earth", 0.4, 1, 1, 821)];
  for (let i = 0; i < 6; i++) out.push(rock(i % 2 ? "stone" : "stoneDark", Math.cos(i * 1.05) * 0.2, Math.sin(i * 1.05) * 0.2, 0.06, 0.09, 0.09, 0.08, rng, 0.2, 0));
  out.push(post(0, 0, 1.25, 0.06, "log", 7), box("rope", 0.16, 0.16, 0.07, 0, 0, 0.95), cyl("woodDark", 0.09, 0.16, 0, 0, 1.22, 8, 0.19));
  out.push({ shape: "blob", role: "flame", pos: [0, 0, 1.52], scale: [0.13, 0.13, 0.2], detail: 0, jitter: 0.3, seed: 21 });
  return out;
};

export const RELICS: Record<string, AgePiece> = { epave_piece: epavePiece, ruine, grotte, torchere };
