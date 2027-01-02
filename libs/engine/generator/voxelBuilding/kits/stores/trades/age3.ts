/**
 * The stores of age 3. The timber hall: tall oak posts on stone, racks of beams and wheels, carts drive in; a loaded wagon
 * on the roof. The great barn: blond stone, buttresses and gates two floors high under glazed tiles in diamonds, three
 * casks. The strong store: a barrel vault strapped with iron on battered walls, ingots behind bars, a giant padlock.
 */
import { rod } from "../../camp/camp.ts";
import { wheel } from "../../forged/forgedParts.ts";
import { box, cyl, turned } from "../../drawing/hameauOutils.ts";
import { arc } from "../../harvest/trades/logWalls.ts";
import { arch } from "../../crafts/trades/industry.ts";
import { bar, plate, roundel } from "../../houses/slimParts.ts";
import { NORMAL, ribs, surfaceZ } from "../../houses/slimRoofs.ts";
import { at, bays, boards, cask, crate, ingots, lying, type Primitive, type Rng, sackOf, sized, type StoreTrade, tiles } from "./goods.ts";

const Q = Math.PI / 2, T3 = 1.6;
const BEAM = ["beamA", "beamB", "beamC"];
/** A cart wheel standing at y, seen from the front. */
export const cartwheel = (x: number, y: number, z: number, r: number): Primitive[] => [...wheel(x, y, z + r, r - 0.03, "wheelRim", "wheelSpoke", { thick: 0.035, spokes: 8 }), rod([x, y - 0.06, z + r], [x, y + 0.05, z + r], 0.055, 0.055, "wIron", 8)];

// ---------- the timber hall ----------
function hallBay(i: number): Primitive[] {
  const low = [
    () => boards(0, -0.44, 0.06, 4, 4, 0.175, 0.13, 0.36, BEAM, "beamEnd"),
    () => [...cartwheel(-0.17, -0.5, 0, 0.29), ...cartwheel(0.17, -0.42, 0, 0.29), ...crate(0.25, -0.62, 0, 0.2, 0.18, 0.18)],
    () => [-0.27, 0, 0.27].flatMap((x) => lying(x, -0.45, 0.02, 0.13, 0.34)).concat([-0.135, 0.135].flatMap((x) => lying(x, -0.45, 0.25, 0.13, 0.34))),
    () => [...crate(-0.2, -0.46, 0, 0.36, 0.32, 0.34), ...crate(0.21, -0.46, 0, 0.34, 0.32, 0.28), ...crate(-0.14, -0.44, 0.35, 0.3, 0.26, 0.2)],
  ][i % 4]();
  const high = [
    () => [...ingots(-0.22, -0.44, 0.88, 4, "copperA", "copperHi", 1.1), ...ingots(0.22, -0.44, 0.88, 3, "bronzeA", "bronzeHi", 1.1)],
    () => boards(0, -0.44, 0.88, 5, 3, 0.145, 0.1, 0.34, BEAM, "beamEnd"),
    () => [...crate(-0.2, -0.44, 0.88, 0.34, 0.3, 0.26), ...ingots(0.21, -0.44, 0.88, 3, "copperA", "copperHi", 1.1)],
    () => [-0.26, 0, 0.26].flatMap((x) => cask(x, -0.44, 0.88, 0.12, 0.34)),
  ][i % 4]();
  return [...low, ...high];
}
/** The posts, the great arched braces and the tie beam of a bay of the hall. */
const frame3 = (): Primitive[] => [
  ...[-0.5, 0.5].flatMap((x) => [box("postA", 0.13, 0.15, T3, x, -0.46, 0), box("baseStone", 0.21, 0.23, 0.14, x, -0.46, 0)]), box("postA", 1, 0.16, 0.13, 0, -0.46, T3 - 0.12), box("postB", 1, 0.05, 0.045, 0, -0.55, T3 - 0.03),
  ...[-1, 1].map((s) => bar("postB", 0.1, s < 0 ? [-0.45, T3 - 0.42] : [0.16, T3 - 0.08], s < 0 ? [-0.16, T3 - 0.08] : [0.45, T3 - 0.42], 0.075, -0.48)),
];

export const TIMBER: StoreTrade = {
  kind: "timber",
  roof: "hall3",
  palette: {
    postA: "#6e4526", postB: "#8d5c34", postD: "#452a18", baseStone: "#b6afa0", beamA: "#dca45c", beamB: "#c88d46", beamC: "#e8b673", beamEnd: "#f6dcaa", wheelRim: "#8a5a32", wheelSpoke: "#b98148",
    tileA: "#c9623a", tileB: "#b3532f", tileC: "#d9764a", tileD: "#8f4024", copperA: "#c9703c", copperHi: "#f0a26a", bronzeA: "#b8892e", bronzeHi: "#edc566", caskA: "#a06a3a", crateA: "#cf9a58", crateB: "#8f5f30", cartGreen: "#3f7355", cartGreenB: "#2e5a42", louvre: "#e4c48c",
  },
  look: {
    base: "tileD",
    cover: (t) => tiles(t, 7, 10, (u, k) => k === 0 ? "tileD" : ["tileA", "tileB", "tileC", "tileA", "tileB"][(u * 2 + k * 3 + ((u * k) % 4)) % 5]),
    trim: { band: "postA", gutter: "postB", ridge: "tileD", thick: 0.055 },
  },
  wall: (how, _rng) => how === "door" ? [
    // the cart gate: open leaves, a cart backed in
    box("wPit", 1, 0.03, T3, 0, -0.2, 0), ...frame3(), box("cobbleA", 0.86, 0.36, 0.03, 0, -0.44, 0), ...[-1, 1].flatMap((s) => [box("cartGreen", 0.1, 0.05, 1.12, s * 0.39, -0.52, 0.05), box("cartGreenB", 0.11, 0.06, 0.06, s * 0.39, -0.525, 0.3), box("cartGreenB", 0.11, 0.06, 0.06, s * 0.39, -0.525, 0.9)]),
    ...[-1, 1].map((s) => at(cartwheel(0, 0, 0, 0.21), 0, 0, 0).map((p) => p)).flatMap((w, i) => turned(w, Q).map((p) => ({ ...p, pos: [(p.pos![0]) + (i ? 0.26 : -0.26), p.pos![1] - 0.46, p.pos![2]] }) as Primitive)),
    box("beamB", 0.44, 0.4, 0.06, 0, -0.46, 0.24), box("beamC", 0.46, 0.04, 0.2, 0, -0.66, 0.28), ...crate(-0.05, -0.44, 0.3, 0.3, 0.26, 0.28), box("wPit", 0.7, 0.02, 0.01, 0, -0.3, 1.2),
  ] : [
    box("wPit", 1, 0.03, T3, 0, -0.24, 0), ...frame3(), box("beamB", 0.88, 0.36, 0.05, 0, -0.42, 0.82), box("postB", 0.9, 0.06, 0.08, 0, -0.6, 0.8),
  ],
  corner: () => [box("postD", 0.19, 0.19, T3 + 0.02, -0.47, -0.47, 0), box("baseStone", 0.28, 0.28, 0.2, -0.47, -0.47, 0)],
  top: (cell, t, rng) => {
    const out = bays(cell, t, rng, hallBay);
    // louvred dormers that air the loft
    if (cell === 4 || cell === 5) out.push(...dormer("postB", "louvre", "tileD", "tileA", true));
    return out;
  },
  tipAt: [0.5, 0.26],
  tip: () => {
    // a wagon loaded with beams and casks, on a turret of the roof
    const z = 0.05, out: Primitive[] = [box("postB", 0.94, 0.72, 0.6, 0, 0, -0.62), ...[-0.3, -0.1, 0.1, 0.3].flatMap((x) => [-1, 1].map((s) => box("postD", 0.1, 0.02, 0.2, x, s * 0.365, -0.32))), box("beamB", 1.12, 0.86, 0.08, 0, 0, -0.03)];
    for (const x of [-0.33, 0.33]) for (const y of [-0.33, 0.33]) out.push(...cartwheel(x, y, z, 0.23));
    for (const x of [-0.33, 0.33]) out.push(rod([x, -0.34, z + 0.23], [x, 0.34, z + 0.23], 0.035, 0.035, "wIron", 6));
    out.push(box("cartGreen", 1.0, 0.5, 0.08, 0, 0, z + 0.3), ...[-1, 1].flatMap((s) => [box("cartGreen", 1.04, 0.05, 0.24, 0, s * 0.26, z + 0.38), box("beamC", 1.06, 0.06, 0.04, 0, s * 0.26, z + 0.6), ...[-0.42, 0, 0.42].map((x) => box("cartGreenB", 0.06, 0.07, 0.3, x, s * 0.265, z + 0.34)), box("cartGreen", 0.05, 0.5, 0.24, s * 0.5, 0, z + 0.38)]));
    out.push(...cask(-0.27, -0.1, z + 0.38, 0.17, 0.5), ...cask(-0.27, 0.13, z + 0.38, 0.13, 0.42), ...turned(boards(0, 0, 0, 3, 3, 0.12, 0.09, 0.72, BEAM, "beamEnd"), Q).map((p) => ({ ...p, pos: [p.pos![0] + 0.2, p.pos![1], p.pos![2] + z + 0.38] }) as Primitive), ...ingots(0.2, 0, z + 0.69, 3, "copperA", "copperHi", 1.3));
    return sized(out, 0.77, -0.2);
  },
};

/** A small gabled dormer in the middle of a straight slope along N, its loading beam. */
function dormer(wood: string, fill: string, roofD: string, roofA: string, louvres: boolean): Primitive[] {
  const y = -0.34, z = 1.86, w = 0.24, h = 0.42, k = 1.1;
  const out: Primitive[] = [box(wood, 2 * w, 0.5, h, 0, y + 0.25, z), box(fill, 2 * w - 0.12, 0.04, h - 0.1, 0, y - 0.01, z + 0.04)];
  if (louvres) out.push(...[0, 1, 2, 3].map((i) => box(wood, 2 * w - 0.1, 0.06, 0.025, 0, y - 0.015, z + 0.08 + i * 0.075)));
  for (const s of [-1, 1]) out.push({ shape: "hull", role: s < 0 ? roofA : roofD, pos: [0, 0, z + h], planes: [[s * k, 0, 1, 0.31], [-s * k, 0, -1, -0.23], [-s, 0, 0, 0], [s, 0, 0, w + 0.07], [0, 1, 0, y + 0.66], [0, -1, 0, -y + 0.07]] });
  out.push({ shape: "hull", role: wood, pos: [0, 0, z + h], planes: [[k, 0, 1, 0.25], [-k, 0, 1, 0.25], [0, 1, 0, y + 0.6], [0, -1, 0, -y], [0, 0, -1, 0]] });
  return out;
}

// ---------- the great barn ----------
const dyeStone = (r: number, i: number) => ["barnA", "barnB", "barnC", "barnA"][(r * 3 + i * 2 + ((r * i) % 3)) % 4];
const ashlar = (top: number, y = -0.48, rows = 8): Primitive[] => {
  const h = top / rows, out: Primitive[] = [box("barnB", 1, 0.1, top, 0, -0.42, 0)];
  for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) { const a = Math.max(-0.5, -0.5 + (i - (r % 2) * 0.5) * 0.286), b = Math.min(0.5, a === -0.5 && r % 2 ? -0.5 + 0.143 : a + 0.286); if (b - a > 0.05) out.push(box(dyeStone(r, i), b - a - 0.014, 0.05, h - 0.014, (a + b) / 2, y, r * h)); }
  return out;
};
const GATE = 1.3;
function barnBay(i: number, _rng: Rng): Primitive[] {
  // the arch is full to the top
  if (i % 3 === 0) return [...sackOf(-0.2, -0.56, 0, 1.0, "jute", "grainA"), ...sackOf(0.1, -0.58, 0, 1.0), ...[-0.17, 0.05, 0.2].flatMap((x, k) => sackOf(x, -0.5, 0.33 + (k % 2) * 0.02, 0.9)), ...sackOf(-0.05, -0.5, 0.66, 0.95)];
  if (i % 3 === 1) return [-0.15, 0.15].flatMap((x) => lying(x, -0.52, 0, 0.145, 0.32)).concat(lying(0, -0.52, 0.25, 0.145, 0.32), [-0.15, 0.15].flatMap((x) => lying(x, -0.5, 0.52, 0.12, 0.26)));
  return [...boards(0, -0.52, 0.02, 3, 3, 0.18, 0.12, 0.28, BEAM, "beamEnd"), ...crate(-0.14, -0.5, 0.44, 0.26, 0.24, 0.24), ...crate(0.15, -0.5, 0.44, 0.24, 0.24, 0.2), ...crate(0, -0.5, 0.69, 0.26, 0.22, 0.2)];
}
export const BARN: StoreTrade = {
  kind: "barn",
  roof: "hall3",
  palette: {
    barnA: "#dcc592", barnB: "#c9ae78", barnC: "#e9d6a8", barnTop: "#f3e6c4", oakGate: "#7c4a28", oakGateB: "#5a341c", glazeG: "#4f8a55", glazeY: "#e8b83c", glazeR: "#b8472f", glazeD: "#3b2f2c", glazeDB: "#4a3b36",
    jute: "#d9c193", juteB: "#a98a58", grainA: "#f2c640", crateA: "#cf9a58", crateB: "#8f5f30", caskA: "#a5642f", beamA: "#dca45c", beamB: "#c88d46", beamC: "#e8b673", beamEnd: "#f6dcaa", caskB: "#b8733a",
  },
  end: "gable",
  look: {
    base: "glazeD",
    // glazed tiles in diamonds, one to a tile of the house
    cover: (t) => tiles(t, 8, 13, (u, k) => { const d = Math.abs(u - 3.5) - 0.5 + Math.abs(k - 6); return k === 0 || k === 12 ? "glazeR" : d < 1.5 ? "glazeR" : d < 2.5 ? "glazeY" : d < 3.5 ? "glazeG" : (u + k) % 2 ? "glazeD" : "glazeDB"; }),
    trim: { band: "barnTop", gutter: "barnC", ridge: "glazeY", thick: 0.05 },
    gable: { role: "barnB" },
  },
  wall: (how) => [
    ...ashlar(T3), box("barnTop", 1, 0.16, 0.07, 0, -0.47, 0),
    // the buttress between two bays
    ...[-0.5, 0.5].flatMap((x): Primitive[] => [box("barnA", 0.18, 0.2, 0.86, x, -0.55, 0), { shape: "hull", role: "barnTop", planes: [[1, 0, 0, x + 0.1], [-1, 0, 0, 0.1 - x], [0, 1, 0, -0.46], [0, -1, 0, 0.67], [0, -1.6, 1, 1.94], [0, 0, -1, -0.86]] }, box("barnC", 0.15, 0.1, 0.62, x, -0.5, 0.9)]),
    ...arch(0, 0, 0.62, GATE, "barnTop", -0.52, how === "door" ? "oakGate" : "wPit", 10),
    ...(how === "door" ? [box("oakGateB", 0.03, 0.03, GATE - 0.02, 0, -0.545, 0), ...[0.2, 0.62, 0.98].map((z) => box("wIron", 0.54, 0.025, 0.05, 0, -0.545, z)), ...[-0.2, -0.1, 0.1, 0.2].map((x) => box("oakGateB", 0.014, 0.02, 1.0, x, -0.538, 0)), box("barnTop", 0.74, 0.2, 0.05, 0, -0.62, 0)] : []),
  ],
  corner: () => [box("barnA", 0.2, 0.2, T3, -0.5, -0.5, 0), ...Array.from({ length: 6 }, (_, i) => box("barnTop", i % 2 ? 0.28 : 0.23, i % 2 ? 0.23 : 0.28, 0.13, -0.49, -0.49, 0.08 + i * 0.26))],
  top: (cell, t, rng) => {
    const out = bays(cell, t, rng, (i) => barnBay(i, rng));
    if (cell === 4) out.push(...dormer("oakGateB", "wPit", "glazeR", "glazeR", false), box("oakGateB", 0.07, 0.34, 0.07, 0, -0.46, 2.36), box("wRope", 0.02, 0.02, 0.4, 0, -0.6, 1.96), ...sackOf(0, -0.6, 1.62, 0.85), ...sackOf(0, -0.33, 1.9, 0.6));
    return out;
  },
  front: (tail) => {
    const y = -0.56, out: Primitive[] = [box("barnTop", 2.16, 0.2, 0.09, 0, y, 1.68)];
    // the coping of the gable, its loading door, slits
    for (const s of [-1, 1]) out.push({ shape: "hull", role: "barnTop", planes: [[s * 1.12, 0, 1, 1.76 + 1.12 * 1.06 + 0.1], [-s * 1.12, 0, -1, -(1.76 + 1.12 * 1.06) + 0.06], [0, 1, 0, y + 0.02], [0, -1, 0, -y + 0.14], [-s, 0, 0, 0], [s, 0, 0, 1.12], [0, 0, -1, -1.7]] });
    out.push(box("barnTop", 0.6, 0.08, 0.62, 0, y, 1.76), box(tail ? "oakGate" : "wPit", 0.44, 0.09, 0.52, 0, y - 0.005, 1.78), ...[-0.66, 0.66].flatMap((x) => [box("barnTop", 0.18, 0.06, 0.3, x, y + 0.01, 1.8), box("wPit", 0.07, 0.07, 0.22, x, y, 1.84)]), roundel("barnTop", 0.08, 0, 2.6, 0.15, y, 10), roundel("wPit", 0.1, 0, 2.6, 0.085, y, 10));
    if (tail) out.push(box("oakGateB", 0.45, 0.1, 0.05, 0, y - 0.01, 1.98), box("oakGateB", 0.03, 0.1, 0.52, 0, y - 0.01, 1.78));
    else out.push(box("oakGateB", 0.11, 0.42, 0.11, 0, y - 0.18, 2.4), box("wRope", 0.026, 0.026, 0.56, 0, y - 0.3, 1.88), box("caskB", 0.24, 0.24, 0.26, 0, y - 0.3, 1.62), box("wIron", 0.25, 0.25, 0.035, 0, y - 0.3, 1.67), box("wIron", 0.25, 0.25, 0.035, 0, y - 0.3, 1.8), ...[-0.12, 0.1].map((x) => box("jute", 0.2, 0.1, 0.26, x, y - 0.03, 1.78)));
    return out;
  },
  tipAt: [0.5, 0.14],
  // three great casks on their cradle
  tip: () => sized([
    box("barnTop", 0.96, 0.66, 0.34, 0, 0, -0.42), box("oakGate", 1.1, 0.74, 0.08, 0, 0, -0.1), ...[-0.5, 0, 0.5].map((x) => box("oakGateB", 0.1, 0.62, 0.12, x, 0, -0.02)),
    ...lying(-0.25, 0, -0.01, 0.25, 0.74, "caskB", "wIron", "barnC"), ...lying(0.25, 0, -0.01, 0.25, 0.74, "caskA", "wIron", "barnC"), ...lying(0, 0, 0.42, 0.25, 0.74, "caskB", "wIron", "barnC"),
    ...[[-0.25, 0.13], [0.25, 0.13], [0, 0.56]].flatMap(([x, z]) => [-1, 1].map((s) => box("glazeY", 0.07, 0.06, 0.07, x, s * 0.4, z))),
  ], 0.9),
};

// ---------- the strong store ----------
const WALL = 1.42;
/** Great blocks on a wall that leans in. */
function battered(gap: boolean): Primitive[] {
  const out: Primitive[] = [{ shape: "hull", role: "rockD", planes: [[1, 0, 0, 0.5], [-1, 0, 0, 0.5], [0, 1, 0, -0.36], [0, 0, -1, 0], [0, 0, 1, WALL], [0, -1, 0.09, 0.57]] }];
  const rows = 5, h = WALL / rows;
  for (let r = 0; r < rows; r++) {
    const cuts = r % 2 ? [-0.5, -0.25, 0.25, 0.5] : [-0.5, 0, 0.5];
    for (let i = 0; i < cuts.length - 1; i++) {
      let [a, b] = [cuts[i], cuts[i + 1]];
      const y = -0.555 + 0.09 * r * h;
      const put = (p: number, q: number) => q - p > 0.05 && out.push({ shape: "hull", role: ["rockA", "rockB", "rockC"][(r * 2 + i) % 3], planes: [[1, 0, 0, q - 0.014], [-1, 0, 0, -p - 0.014], [0, 1, 0, -0.4], [0, -1, 0, 0.045 - y], [0, 0, 1, (r + 1) * h - 0.014], [0, 0, -1, -r * h - 0.014], [0, -1, 1, 0.045 - y + (r + 1) * h - 0.05], [1, -1, 0, 0.045 - y + q - 0.05], [-1, -1, 0, 0.045 - y - p - 0.05]] });
      if (gap && r < 4 && a < 0.32 && b > -0.32) { put(a, Math.min(b, -0.32)); put(Math.max(a, 0.32), b); } else put(a, b);
      a = b;
    }
  }
  return out;
}
const chest = (x: number, y: number, z: number): Primitive[] => [box("oakGate", 0.34, 0.24, 0.2, x, y, z), box("wIron", 0.35, 0.25, 0.03, x, y, z + 0.18), ...[-0.12, 0.12].map((d) => box("brassA", 0.04, 0.255, 0.21, x + d, y, z)), box("wPit", 0.3, 0.2, 0.01, x, y, z + 0.21)];
export const STRONG: StoreTrade = {
  kind: "strong",
  roof: "vault3",
  palette: {
    rockA: "#a9a7a8", rockB: "#969496", rockC: "#bab7b5", rockD: "#6c6a70", rockTop: "#d2cdc4", vaultA: "#8d9aa0", vaultB: "#7c8a91", vaultC: "#9dabb0", vaultD: "#525d64", strap: "#2f343a", rivet: "#a9b2b6", oakGate: "#7c4a28", brassA: "#d9a436", brassB: "#b57f1f", brassHi: "#f4cf6e",
    copperA: "#c9703c", copperHi: "#f0a26a", bronzeA: "#c08f30", bronzeHi: "#edc566",
  },
  look: {
    base: "vaultD",
    // plates of lead laid like stones, iron straps over the vault with their rivets
    cover: (t) => {
      const out = [...tiles(t, 4, 5, (u, k) => ["vaultA", "vaultB", "vaultC"][(u * 2 + k * 2 + ((u + k) % 2)) % 3], 0.022, 0.02), ...ribs(t, "strap", 2, 0.1, 0.05)];
      for (const s of t.slopes) for (const u of [-0.25, 0.25]) for (const d of [0.1, 0.32, 0.6]) {
        const [nx, ny] = NORMAL[s], x = nx * (0.5 - d) + (ny ? u : 0), y = ny * (0.5 - d) + (nx ? u : 0);
        if (t.slopes.every((o) => o === s || NORMAL[o][0] * x + NORMAL[o][1] * y < 0.44 - d)) out.push(cyl("rivet", 0.034, 0.08, x, y, surfaceZ(t, x, y), 7, 0.02));
      }
      return out;
    },
    trim: { band: "rockTop", gutter: "strap", ridge: "strap", thick: 0.06 },
  },
  wall: (how) => how === "door" ? [
    // the iron door in its deep arch: straps, bolts, a wheel
    ...battered(true), ...arch(0, 0, 0.64, 1.14, "rockTop", -0.55, "steelDoor", 9), box("strap", 0.04, 0.03, 1.1, 0, -0.575, 0), ...[0.12, 0.42, 0.74].map((z) => box("strap", 0.58, 0.035, 0.07, 0, -0.575, z)), ...[0.155, 0.455, 0.775].flatMap((z) => [-0.22, -0.09, 0.09, 0.22].map((x) => box("rivet", 0.035, 0.02, 0.035, x, -0.6, z - 0.017))),
    ...wheel(0, -0.63, 0.6, 0.12, "brassA", "brassB", { thick: 0.025, spokes: 4 }), box("rockTop", 0.8, 0.2, 0.06, 0, -0.64, 0),
  ] : [
    ...battered(true), ...arch(0, 0, 0.64, 1.14, "rockTop", -0.55, "wPit", 9),
    // the raised grille
    ...[-0.2, -0.1, 0, 0.1, 0.2].map((x) => box("strap", 0.03, 0.03, 0.42 - Math.abs(x) * 0.7, x, -0.58, 0.68)), box("strap", 0.6, 0.035, 0.035, 0, -0.585, 0.72), box("strap", 0.54, 0.035, 0.035, 0, -0.585, 0.88),
  ],
  corner: () => [{ shape: "hull", role: "rockTop", planes: [[1, 0, 0, -0.34], [0, 1, 0, -0.34], [-1, 0, 0.12, 0.68], [0, -1, 0.12, 0.68], [0, 0, 1, WALL], [0, 0, -1, 0], [-1, -1, 0.17, 1.27]] } as Primitive, ...[0.94].map((z) => box("strap", 0.32, 0.32, 0.07, -0.46 + z * 0.05, -0.46 + z * 0.05, z))],
  top: (cell, t, rng) => bays(cell, t, rng, (i) => i % 2 ? [...ingots(-0.13, -0.6, 0, 5, "bronzeA", "bronzeHi", 1.0), ...ingots(0.15, -0.58, 0, 7, "copperA", "copperHi", 0.9)] : [...chest(0, -0.62, 0), ...ingots(0, -0.62, 0.21, 3, "bronzeA", "bronzeHi", 0.8), ...ingots(0, -0.5, 0, 7, "copperA", "copperHi", 1.1)]),
  tipAt: [0.5, 0.42],
  // the giant padlock
  tip: () => sized([
    cyl("rockTop", 0.46, 0.3, 0, 0, -0.18, 8), cyl("strap", 0.42, 0.06, 0, 0, 0.12, 8),
    ...arc("steelBow", 0.13, [0, 0.72], 0.24, 0, Math.PI, 0.12, 0.12, 0, 10), ...[-1, 1].map((s) => box("steelBow", 0.12, 0.13, 0.16, s * 0.24, 0, 0.6)),
    plate("brassA", 0.34, [[-0.38, 0.22], [-0.38, 0.6], [-0.3, 0.68], [0.3, 0.68], [0.38, 0.6], [0.38, 0.22], [0.3, 0.14], [-0.3, 0.14]]), box("brassHi", 0.8, 0.38, 0.07, 0, 0, 0.56), box("brassB", 0.8, 0.38, 0.07, 0, 0, 0.2),
    roundel("wPit", 0.37, 0, 0.46, 0.075, 0, 10), box("wPit", 0.07, 0.37, 0.17, 0, 0, 0.28), ...[-1, 1].flatMap((s) => [-0.3, 0.3].map((x) => box("brassHi", 0.05, 0.03, 0.05, x, s * 0.18, 0.4))),
  ], 0.88, -0.12),
};
Object.assign(STRONG.palette, { steelDoor: "#5a666e", steelBow: "#c4ced2" });
Object.assign(TIMBER.palette, { cobbleA: "#a39c8e" });
