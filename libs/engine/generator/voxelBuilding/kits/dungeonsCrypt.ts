/**
 * The open crypt of the age-4 dungeon as a cut shape, laid as the nave is (dungeonsCut.ts): low walls of dark stone at
 * x or y = ±H with their gratings and shelves of the dead, what is left of a low pointed vault, rows of stone coffins.
 * An ossuary ends a wing, a lantern of the dead takes a bend, the drum over the lower crypt a T. Pure.
 */
import { arch, bare, barred, brazier, COURSE, face, H, heap, lancet, masonry, mossAt, move, ossuary, pick, range, roots, skull, STONES, stump, THICK, torn } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, spun, turned, type Vec3 } from "./homesTools.ts";

/** The height of the wall, the spring and the rise of the vault. */
const TALL = 1.2, SPRING = 1.02, RISE = 0.55, Y = -H - THICK / 2;
/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;

type Look = "niches" | "grating" | "plain" | "breach" | "stub";

/** A length of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(s: number, a: number, b: number, look: Look, rng: Rng): Primitive[] {
  const mid = (a + b) / 2;
  const top = look === "breach" ? (x: number) => Math.min(TALL, 0.3 + Math.floor(Math.abs(x - mid) / 0.17) * COURSE * 1.25) : (_x: number) => TALL;
  const out: Primitive[] = [...masonry(a, b, -H, THICK, top, rng)];
  if (look === "niches") out.push(...ossuary(mid, TALL, rng).more);
  if (look === "grating") out.push(...barred(mid, TALL, rng).more, ...(rng() < 0.5 ? mossAt(mid, -H, TALL - 0.018, (b - a) * 0.6, THICK + 0.05, rng) : []));
  if (look === "plain") out.push(...bare(mid, TALL, rng).more, ...roots(mid, Y - 0.02, TALL - COURSE, rng, 2));
  if (look === "breach") out.push(...heap(mid, -1.3, 0.28, 0.08, 0.2, rng, 6), ...heap(mid, -0.85, 0.3, 0.18, 0.28, rng, 6), rod([mid - 0.35, Y + 0.05, 0.6], [mid + 0.15, -0.75, 0.15], 0.055, 0.055, "dRoot", 5));
  return turned(out, s * Q);
}

/** The floor of a box, worn slabs on it. */
function floor(x0: number, x1: number, y0: number, y1: number, rng: Rng): Primitive[] {
  return [
    box("dFloor", x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(Math.ceil((x1 - x0) * (y1 - y0) * 1.8)).map(() => box(pick(rng, ["dFloorB", "dSD"]), 0.24, 0.2, 0.012 + rng() * 0.02, x0 + 0.15 + rng() * Math.max(0, x1 - x0 - 0.3), y0 + 0.15 + rng() * Math.max(0, y1 - y0 - 0.3), 0.06, rng() * 0.4)),
  ];
}
/** The floor of a whole 3x3 open to the east and south, and to the north when `north`. */
const crossing = (north: boolean, rng: Rng): Primitive[] => [...floor(-H, H, -H, H, rng), ...floor(H, 1.5, -H, H, rng), ...floor(-H, H, H, 1.5, rng), ...(north ? floor(-H, H, -1.5, -H, rng) : [])];

/** A stone coffin about (x, y), along y: `lid` 0 shut with its figure, 1 slid off the bones, 2 open and still shining. */
function coffin(x: number, y: number, lid: number, rng: Rng, a = 0): Primitive[] {
  const out: Primitive[] = [box("dSD", 0.56, 0.96, 0.08, 0, 0, 0.06), box("dSC", 0.46, 0.86, 0.32, 0, 0, 0.12), box("dVoid", 0.32, 0.72, 0.02, 0, 0, 0.43)];
  if (lid === 0) out.push(box("dTrimB", 0.54, 0.94, 0.12, 0, 0, 0.44), box("dTrim", 0.22, 0.58, 0.1, 0, -0.06, 0.56), rock("dTrim", 0, 0.32, 0.68, 0.1, 0.1, 0.08, () => 0.5, 0.05, 1));
  else if (lid === 1) out.push(box("dTrimB", 0.54, 0.9, 0.1, 0.22, -0.1, 0.46, 0.35), ...skull(-0.06, 0.2, 0.44, 1.4), rod([-0.1, -0.2, 0.46], [0.04, 0.06, 0.46], 0.025, 0.025, "dBone", 5));
  else out.push(box("dGlow", 0.3, 0.68, 0.025, 0, 0, 0.445), box("dGlowB", 0.12, 0.3, 0.02, 0, 0, 0.47), box("dTrimB", 0.16, 0.9, 0.5, -0.33, 0, 0.06, rng() * 0.1));
  return move(turned(out, a), x, y);
}

/** The line of the vault, `u` from 0 (west) to 1 (east). */
const spring = (u: number): [number, number] => [-(H - 0.05) * Math.cos(u * Math.PI), SPRING + RISE * Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 1.6))];
/** The two springers of a rib at `y`, `long` stones each of ten. */
const rib = (y: number, long = 3): Primitive[] =>
  range(10).filter((i) => i < long || i > 9 - long).map((i) => {
    const [x0, z0] = spring(i / 10), [x1, z1] = spring((i + 1) / 10);
    return rod([x0, y, z0], [x1, y, z1], 0.07, 0.07, i % 2 ? "dTrim" : "dTrimB", 4);
  });
/** What is left of one half of the vault (`east`), from y = a to b, `n` slabs up from the wall, its edge torn. */
const vault = (east: boolean, a: number, b: number, n: number, rng: Rng): Primitive[] =>
  range(n).flatMap((k) => {
    const [x0, z0] = spring((east ? 8 - k : k) / 8), [x1, z1] = spring((east ? 7 - k : k + 1) / 8);
    const far = b - (k === n - 1 ? 0.15 + rng() * 0.3 : 0);
    return face(k % 2 ? "dSB" : "dSD", [[x0, a, z0], [x1, a, z1], [x1, far - rng() * 0.08, z1], [x0, far, z0]], 0.12);
  });
/** The springers of the arch over the way that goes on at side `s`. */
const opening = (s: number): Primitive[] => turned(rib(-0.98), s * Q);

/** A corner pier; torn: its head gone. */
function pier(x: number, y: number, rng: Rng, broken = false): Primitive[] {
  const n = broken ? 2 : 4;
  const out = range(n).flatMap((j) => [box(pick(rng, STONES), 0.44 - (j % 2) * 0.02, 0.44 - (j % 2) * 0.02, COURSE - 0.015, x, y, j * COURSE), box("dMortar", 0.37, 0.37, COURSE, x, y, j * COURSE)]);
  return [...out, ...(broken ? [rock("dS", x, y, n * COURSE + 0.08, 0.19, 0.18, 0.13, rng, 0.45, 0)] : [box("dTrimB", 0.52, 0.52, 0.09, x, y, n * COURSE), box("dSC", 0.26, 0.26, 0.14, x, y, n * COURSE + 0.09)])];
}
/** The inner angle of the corner `c` (0 NE, 1 SE): a short return on each of the two ways that go on, and their pier. */
const angle = (c: number, rng: Rng): Primitive[] => [
  ...wall(c, H + 0.12, 1.5, "stub", rng), ...wall((c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H, rng),
];

/** A row of the straight wing: 0 vaulted, 1 burst, 2 with the stair down. */
function row(look: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [
    ...floor(-H, H, -0.5, 0.5, rng),
    ...wall(W, -0.5, 0.5, look === 1 ? "breach" : "grating", rng), ...wall(E, -0.5, 0.5, look === 2 ? "plain" : "niches", rng),
  ];
  if (look === 0) out.push(...coffin(-0.55, 0, 0, rng), ...coffin(0.55, 0, 1, rng), ...rib(0.02, 4), ...vault(false, -0.5, 0.5, 2, rng));
  if (look === 1) {
    out.push(...coffin(0.55, 0, 1, rng), ...rib(0, 2), ...heap(-0.45, 0, 0.45, 0.32, 0.4, rng, 11),
      box("dSC", 0.44, 0.6, 0.26, -0.5, -0.05, 0.12, 0.3, 0.25), rod([-0.35, 0.3, 0.16], [0.2, 0.1, 0.14], 0.075, 0.075, "dTrimB", 6), ...skull(0, -0.25, 0.1, 1.2));
  }
  if (look === 2) {
    // the stair that goes down, its kerb and the light from below
    out.push(box("dVoid", 0.6, 0.9, 0.015, -0.4, 0, 0.065), ...range(3).map((i) => box(i % 2 ? "dSD" : "dSB", 0.6, 0.18, 0.08 - i * 0.022, -0.4, 0.34 - i * 0.2, 0.07)),
      box("dGlow", 0.44, 0.16, 0.012, -0.4, -0.33, 0.085), ...[-0.75, -0.05].map((x) => box("dTrimB", 0.1, 0.94, 0.14, x, 0, 0.06)),
      ...coffin(0.6, 0, 2, rng), ...vault(true, -0.5, 0.5, 2, rng), ...rib(0, 3));
  }
  return out;
}

/** The gable row that closes a wing: its sunk door, the stones of the dead by it. */
function end(rng: Rng): Primitive[] {
  const high = (x: number) => 2.0 - Math.floor(Math.abs(x) / 0.24) * COURSE;
  return [
    ...floor(-H, H, -H, -0.5, rng),
    ...masonry(-0.5, 0.5, -H, THICK, high, rng, [[-0.3, 0.3, 0, 0.9]]),
    ...masonry(-H + 0.1, -0.5, -H, THICK, torn(-H, -0.5, TALL, 0.3, rng), rng), ...masonry(0.5, H - 0.1, -H, THICK, torn(0.5, H, TALL, 0.5, rng), rng),
    box("dVoid", 0.6, 0.05, 0.85, 0, -H + 0.08, 0), ...arch(0, Y - 0.02, 0.66, 0.68, 0.4, 0.09), ...[-1, 1].map((s) => box("dTrimB", 0.12, 0.38, 0.66, s * 0.35, -H - 0.02, 0)),
    ...skull(0, Y - 0.03, 1.3, 2), ...brazier(0.68, -1.36, 0, 0.9), ...[-1, 1].flatMap((s) => barred(s * 0.8, TALL, rng).more),
    ...wall(W, 0.5, H - 0.1, "stub", rng), ...wall(E, 0.1 - H, -0.5, "stub", rng), ...pier(-H, -H, rng), ...pier(H, -H, rng),
  ];
}

/** A bend (open east and south): the outer walls on the north and west, the coffins in their rows. */
function turn(rng: Rng): Primitive[] {
  return [
    ...crossing(false, rng),
    ...wall(N, -H + 0.1, -0.5, "stub", rng), ...wall(N, -0.5, 0.5, "niches", rng), ...wall(N, 0.5, 1.5, "grating", rng),
    ...wall(W, -1.5, -0.5, "grating", rng), ...wall(W, -0.5, 0.5, "niches", rng), ...wall(W, 0.5, H - 0.1, "stub", rng),
    ...pier(-H, -H, rng), ...angle(1, rng), ...opening(1), ...opening(2),
    ...vault(false, -H + 0.2, 0.4, 2, rng), ...coffin(-0.55, -0.45, 0, rng), ...coffin(0.45, -0.55, 1, rng), ...coffin(-0.5, 0.6, 2, rng), ...coffin(0.4, 0.45, 0, rng, Q),
    ...heap(0.85, 0.05, 0.2, 0.2, 0.14, rng, 4),
  ];
}

/** A T (open north, east and south): the west wall runs through, a great tomb under the meeting of the ribs. */
function fork(rng: Rng): Primitive[] {
  return [
    ...crossing(true, rng),
    ...wall(W, -1.5, -0.5, "grating", rng), ...wall(W, -0.5, 0.5, "niches", rng), ...wall(W, 0.5, 1.5, "grating", rng),
    ...angle(0, rng), ...angle(1, rng), ...opening(0), ...opening(1), ...opening(2),
    box("dSD", 1.0, 1.0, 0.1, 0, 0, 0.06), ...move(coffin(0, 0, 0, rng), 0, 0, 0.1),
    ...[-1, 1].flatMap((s) => brazier(s * 0.42, 0.42, 0.16, 0.6)), ...coffin(-0.55, -0.85, 1, rng, Q), ...coffin(-0.55, 0.85, 2, rng, Q),
  ];
}

// ---------- the end of a wing: the ossuary (front to -y) ----------

function charnel(rng: Rng): Primitive[] {
  const gable = (x: number) => 2.35 - Math.floor(Math.abs(x) / 0.3) * COURSE;
  const out: Primitive[] = [
    ...floor(-H, H, -H, 1.5, rng),
    // the back of the wing: a high gable, the dead shelved in it on the side that looks in
    ...masonry(-H + 0.1, H - 0.1, -H, THICK, gable, rng), ...ossuary(-0.62, TALL, rng).more, ...ossuary(0.62, TALL, rng).more,
    ...lancet(0, Y, 1.2, 0.34, 0.7), ...arch(0, -H + 0.17, 1.15, 0.8, 0.5, 0.08),
    ...turned(range(4).flatMap((j) => range(6 - j).map((i) => (i + j) % 2 ? rock("dBone", -0.38 + j * 0.075 + i * 0.15, H - 0.24, 0.24 + j * 0.13, 0.08, 0.08, 0.075, () => 0.5, 0.05, 1) : rock("dTrim", -0.38 + j * 0.075 + i * 0.15, H - 0.24, 0.23 + j * 0.13, 0.075, 0.075, 0.07, () => 0.5, 0.05, 1))), Math.PI),
    box("dSD", 0.98, 0.32, 0.18, 0, -H + 0.3, 0.06),
    ...pier(-H, -H, rng), ...pier(H, -H, rng),
  ];
  for (const s of [W, E]) {
    // (west is seen from south to north, east from north to south)
    const rows: [number, number, Look][] = s === W ? [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "niches"], [-1.5, -0.5, "grating"]] : [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "niches"], [0.5, 1.5, "grating"]];
    for (const [a, b, look] of rows) out.push(...wall(s, a, b, look, rng));
  }
  // the king of the dead on his dais, his lamps
  out.push(box("dSD", 0.9, 1.2, 0.12, 0, 0.1, 0.06), box("dSC", 0.72, 1.04, 0.1, 0, 0.1, 0.18), ...move(coffin(0, 0.1, 0, rng), 0, 0, 0.22), box("dBanner", 0.57, 0.3, 0.02, 0, -0.12, 0.79),
    ...[-1, 1].flatMap((s) => [...brazier(s * 0.68, 0.7, 0.06, 0.85), ...coffin(s * 0.72, -0.28, s < 0 ? 1 : 2, rng)]),
    ...rib(0.75, 3), ...heap(0.1, 1.05, 0.35, 0.25, 0.15, rng, 6), ...skull(-0.3, 0.9, 0.1, 1.3), ...skull(0.25, 0.95, 0.1, 1.1));
  return out;
}

// ---------- the annex of a bend: the lantern of the dead ----------

function lantern(rng: Rng): Primitive[] {
  const c = -0.55;
  const out: Primitive[] = [
    ...crossing(false, rng), ...angle(1, rng),
    ...wall(N, 0.3, 0.5, "stub", rng), ...wall(N, 0.5, 1.5, "grating", rng), ...wall(W, -1.5, -0.5, "grating", rng), ...wall(W, -0.5, -0.3, "stub", rng),
    ...opening(1), ...opening(2),
  ];
  // the square foot at the corner, its door of the dead on the two faces that look in
  for (const [s, open] of [[N, false], [E, true], [S, true], [W, false]] as const) {
    const part = masonry(-0.6, 0.6, -0.6, 0.22, torn(-0.6, 0.6, 1.5, 0.15, rng), rng, open ? [[-0.24, 0.24, 0, 0.9]] : []);
    if (open) part.push(box("dVoid", 0.48, 0.05, 0.85, 0, -0.55, 0), ...arch(0, -0.73, 0.66, 0.56, 0.36, 0.08));
    part.push(box("dTrimB", 1.46, 0.3, 0.1, 0, -0.6, 1.5));
    out.push(...move(turned(part, s * Q), c, c));
  }
  // the shaft of eight faces, the lit cage, the stone cone
  const at = (i: number, r: number, z: number): Vec3 => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [c + Math.cos(a) * r, c + Math.sin(a) * r, z]; };
  out.push(cyl("dSB", 0.46, 0.2, c, c, 1.6, 8), ...spun([[0.36, 1.8], [0.29, 3.0]], 8, (i) => i % 2 ? "dS" : "dSB", c, c),
    ...[2.2, 2.65].map((z) => cyl("dTrimB", 0.36, 0.06, c, c, z, 8, 0.35)), cyl("dTrimB", 0.44, 0.12, c, c, 3.0, 8),
    ...range(8).map((i) => rod(at(i, 0.34, 3.12), at(i, 0.34, 3.6), 0.045, 0.045, "dTrim", 5)),
    cyl("dGlow", 0.22, 0.4, c, c, 3.14, 8), cyl("dGlowB", 0.11, 0.44, c, c, 3.14, 6), cyl("dTrimB", 0.45, 0.1, c, c, 3.6, 8),
    ...spun([[0.4, 3.7], [0.02, 4.5]], 8, (i) => i % 2 ? "dVerdB" : "dVerd", c, c), rod([c, c, 4.45], [c, c, 4.75], 0.025, 0.025, "dIron", 4), box("dIron", 0.18, 0.03, 0.03, c, c, 4.62),
    // the dead laid about its foot
    ...coffin(0.55, -0.55, 1, rng, Q), ...coffin(-0.55, 0.6, 0, rng), ...coffin(0.45, 0.55, 2, rng, Q / 2), ...brazier(0.35, -0.02, 0.06, 0.8), ...heap(-0.95, 0.15, 0.15, 0.25, 0.16, rng, 4));
  return out;
}

// ---------- the annex of a T: the drum over the lower crypt ----------

function deep(rng: Rng): Primitive[] {
  const out: Primitive[] = [...crossing(true, rng), ...angle(0, rng), ...angle(1, rng), ...wall(W, -1.5, -0.6, "grating", rng), ...wall(W, 0.6, 1.5, "grating", rng)];
  // the mouth: a ring of black stone, the steps going round down into the light
  out.push(cyl("dSC", 0.8, 0.22, 0, 0, 0.06, 8), cyl("dVoid", 0.62, 0.02, 0, 0, 0.27, 8), cyl("dGlow", 0.34, 0.03, 0, 0, 0.28, 8), cyl("dGlowB", 0.16, 0.035, 0, 0, 0.285, 8),
    ...range(5).map((i) => { const a = Math.PI + i * 0.5; return box(i % 2 ? "dSD" : "dSB", 0.24, 0.18, 0.06, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.34 - i * 0.012, a); }));
  // eight piers about it, the drum on their arches, torn to the east
  const R = 0.98, at = (i: number, r: number, z: number): Vec3 => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  const side = 2 * R * Math.sin(Math.PI / 8);
  for (const i of range(8)) {
    const p = at(i, R, 0), h = i === 1 ? 0.8 : 1.5;
    out.push(cyl("dTrimB", 0.15, 0.12, p[0], p[1], 0.06, 8), cyl("dTrim", 0.1, h - 0.1, p[0], p[1], 0.16, 8), box("dTrimB", 0.26, 0.26, 0.1, p[0], p[1], h + 0.06));
  }
  // (the face i lies between the piers i and i + 1: its middle looks at (i + 1) * 45°)
  for (const i of range(8)) {
    if (i === 0 || i === 1) continue;
    const turn = (i + 1) * (Math.PI / 4) + Math.PI / 2, apothem = R * Math.cos(Math.PI / 8), tall = i === 7 || i === 2 ? 0.6 : 0.95;
    const part = masonry(-side / 2, side / 2, -apothem, 0.16, torn(-side / 2, side / 2, tall, 0.35, rng), rng, [[-0.13, 0.13, 0.3, 0.9]]);
    out.push(...move(turned(part, turn), 0, 0, 1.6), rod(at(i, R, 1.62), at(i + 1, R, 1.62), 0.08, 0.08, "dTrimB", 4));
  }
  // two arches crossed over the mouth, the green stone at their meeting
  for (const i of [3, 4, 5, 6]) out.push(rod(at(i, R, 2.5), at(i, 0.5, 3.2), 0.07, 0.07, "dTrim", 4), rod(at(i, 0.5, 3.2), [0, 0, 3.45], 0.07, 0.06, "dTrimB", 4));
  out.push(rock("dVerd", 0, 0, 3.55, 0.17, 0.17, 0.2, () => 0.5, 0.1, 1), rod([0, 0, 3.45], [0, 0, 2.9], 0.015, 0.015, "dIron", 4), rock("dGlow", 0, 0, 2.8, 0.12, 0.12, 0.16, () => 0.5, 0.05, 0),
    ...stump(-1.12, -1.12, 0.3, 1.5, rng), ...coffin(-0.75, 1.15, 1, rng, Q), ...heap(0.95, 0.35, 0.3, 0.3, 0.3, rng, 8));
  return out;
}

/** The drawing of each part, on its 3x3; `at`: the row of a `Line`. */
export const CRYPT_PARTS: Readonly<Record<string, (rng: Rng, at: number) => Primitive[]>> = {
  End: end,
  Line: (rng, at) => row(at, rng),
  Turn: turn,
  Fork: fork,
};
/** The parts of what joins the crypt. */
export const CRYPT_JOINED: Readonly<Record<string, Record<string, (rng: Rng) => Primitive[]>>> = { dossuary: { Head: charnel }, dlantern: { Turn: lantern }, ddeep: { Fork: deep } };
