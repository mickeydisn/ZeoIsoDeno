/**
 * Homes, their towers: the bend or the crossing of a house itself (houseTower.ts), drawn with each house of the later
 * ages. `turret3`: a round stair of stone under a floor of oak in a bend, a belfry of oak over a crossing. `turret4`: a
 * slender tower of pale stone in a bend, its gallery on corbels under a pepper-pot of slate. Pure.
 */
import { door3, HOMES3 } from "./homes3.ts";
import { HOMES4 } from "./homes4.ts";
import { HOMES5 } from "./age5/homes5.ts";
import { archN, beam, box, type Model, moved, pane, polar, type Primitive, Q, type Rng, rock, rod, roofY, spun, TAU, turned } from "./homesTools.ts";
import { FAMILIES } from "../../../building/grow/quarters/quarters.ts";
import { hostsOf, round, stones, type Tower, towerModels } from "../houses/houseTower.ts";

/** What a tower takes from its house: the tiles of its roof (with their `B` and `D`), the infill of its timber, its stones. */
interface Dress {
  tile: string;
  infill: string;
  stone: [string, string, string];
}
const GREY: Dress["stone"] = ["foot", "footD", "footP"], HONEY: Dress["stone"] = ["honeyC", "honeyD", "cream"], PALE: Dress["stone"] = ["pale5B", "pale5D", "trim5"];

// ---------- age 3 ----------

/** An oak-framed floor of a round of `n` faces: a lit window in each, or in one of two. */
function framed(n: number, r: number, z0: number, z1: number, infill: string, every = 1): Primitive[] {
  const { apothem, side, ring, each } = round(n), a = apothem(r), w = side(r);
  return [...ring([[r, z0], [r, z1]], () => infill), ...each((i) => [
    box("oak", 0.075, 0.06, z1 - z0, -w / 2, -a - 0.01, z0), ...[z0, z1 - 0.075].map((z) => box("oak", w, 0.05, 0.075, 0, -a - 0.012, z)),
    ...(i % every ? [beam("oak", [-w / 2, -a - 0.012, z0 + 0.06], [w / 2, -a - 0.012, z1 - 0.08], 0.045)] : [box("oak", w, 0.05, 0.05, 0, -a - 0.012, z0 + 0.19), ...pane(0, -a - 0.02, z0 + 0.26, { w: Math.min(0.24, w - 0.18), h: z1 - z0 - 0.44, frame: "oak", bar: "iron", lit: true })]),
  ])];
}
/** A roof over a round: its profile, laid in two tiles in turn, a line down each edge. */
function cap3(n: number, profile: [number, number][], tile: string): Primitive[] {
  const { ring } = round(n), out = ring(profile, (i, k) => (i + k) % 2 ? tile : `${tile}B`), half = Q + Math.PI / n;
  for (let i = 0; i < n; i++) profile.slice(1).forEach(([r1, z1], k) => {
    const [r0, z0] = profile[k], a = half + (i * TAU) / n, [x0, y0] = polar(r0, a), [x1, y1] = polar(r1, a);
    out.push(rod([x0, y0, z0 + 0.01], [x1, y1, z1 + 0.01], 0.02, 0.02, `${tile}D`, 5));
  });
  return out;
}
const flagOn = (z: number, rng: Rng): Primitive[] => [rock("gold", 0, 0, z + 0.05, 0.1, 0.1, 0.11, rng, 0, 1), rod([0, 0, z], [0, 0, z + 0.62], 0.02, 0.02, "gold", 5), box("wine", 0.38, 0.02, 0.2, 0.2, 0, z + 0.38)];

/** In a bend: a round stair of stone from the ground, its lit floor of oak standing out on corbels, a tall cone. */
const roundTurret: Tower<Dress> = {
  base: ({ at }, { stone: [stone, dark, pale] }) => {
    const n = 14, R = 1.14, T = 0.98, r = (h: number) => R + ((T - R) * h) / at, { ring, face, apothem } = round(n), half = at / 2;
    return [
      ...ring([[R + 0.1, 0], [R + 0.09, 0.22], [R, 0.27]], (i) => i % 3 ? dark : stone), ...ring([[R, 0.2], [r(half), half], [T, at]], () => stone), ...stones(n, r, 0.34, at - 0.15, [pale, dark, pale]),
      ...ring([[r(half) + 0.05, half], [r(half) + 0.05, half + 0.07], [r(half), half + 0.08]], () => pale),
      // the stair windows climb round it
      ...[[-1, 0.3], [-2, 0.44], [-3, 0.58], [2, 0.26], [3, 0.4], [-4, 0.22], [1, 0.55], [0, 0.62]].flatMap(([i, h]) => face(i, pane(0, -apothem(r(h * at)) - 0.01, h * at + 0.05, { w: 0.15, h: 0.36, frame: pale, arch: true, lit: true }))),
      ...moved(door3(-1.12), 0, 1.1 - apothem(R)),
    ];
  },
  top: (rng, { tile, infill, stone: [stone, , pale] }) => {
    const n = 14, T = 0.98, U = 1.1, z = 0.24, top = z + 0.86, { ring, each, apothem } = round(n);
    return [
      ...ring([[T, 0], [T, z]], () => stone), ...each(() => [box(pale, 0.13, 0.16, 0.13, 0, -apothem(T) - 0.05, z - 0.22), box("oakB", 0.12, 0.28, 0.1, 0, -apothem(T) - 0.1, z - 0.09)]),
      ...ring([[T, z - 0.03], [U + 0.03, z], [U + 0.03, z + 0.08]], () => "oakB"), ...framed(n, U, z + 0.06, top, infill, 2), ...ring([[U + 0.17, top - 0.05], [U + 0.18, top]], () => "oak"),
      ...cap3(n, [[U + 0.18, top - 0.01], [0.98, top + 0.22], [0.72, top + 0.82], [0.36, top + 1.7], [0.02, top + 2.55]], tile), ...flagOn(top + 2.52, rng),
      // four little gables on the cone
      ...[0, 3.5, 7, 10.5].flatMap((i) => turned([box(infill, 0.26, 0.4, 0.26, 0, -0.72, top + 0.3), box("lit", 0.13, 0.02, 0.17, 0, -0.925, top + 0.35), ...moved(roofY({ half: 0.15, z: 0, rise: 0.2, eave: 0.05, tiles: [tile], line: `${tile}D`, ridge: `${tile}D`, board: "oak", courses: 1, thick: 0.03 }, -0.24, 0.3, true, false), 0, -0.72, top + 0.55)], (i * TAU) / n)),
    ];
  },
};
/** Over a crossing: eight sides of oak out of the ridges, a skirt of tiles at the foot, a bell roof with its open lantern. */
const belfryTurret: Tower<Dress> = {
  base: ({ ridge, at }, { tile, infill }) => {
    const n = 8, R = 0.8, from = ridge - 0.7, { ring, each, apothem } = round(n);
    return [...ring([[R, from], [R, at]], () => infill), ...each(() => [box("oak", 0.07, 0.06, at - from, -0.306, -apothem(R) - 0.005, from)]), ...cap3(n, [[1.16, ridge - 0.42], [0.98, ridge - 0.1], [R, Math.min(at - 0.02, ridge + 0.1)]], tile)];
  },
  top: (rng, { tile, infill }) => {
    const n = 8, R = 0.8, U = 0.98, z = 0.26, top = z + 0.92, t = top + 1.42, { ring, each, apothem } = round(n);
    return [
      ...ring([[R, 0], [R, z]], () => infill), ...each(() => [box("oak", 0.07, 0.06, z, -0.306, -apothem(R) - 0.005, 0), ...[-0.2, 0.2].map((x) => beam("oakB", [x, -apothem(R), 0.02], [x, -apothem(U) - 0.02, z + 0.02], 0.07))]), ...ring([[R, z - 0.03], [U + 0.03, z], [U + 0.03, z + 0.08]], () => "oakB"),
      ...framed(n, U, z + 0.06, top, infill), ...ring([[U + 0.18, top - 0.06], [U + 0.2, top]], () => "oak"),
      ...cap3(n, [[U + 0.2, top - 0.01], [1.0, top + 0.14], [0.8, top + 0.34], [0.72, top + 0.62], [0.62, top + 0.88], [0.4, top + 1.12], [0.3, top + 1.3]], tile),
      // the lantern and its bell
      ...ring([[0.38, t - 0.14], [0.38, t - 0.04], [0.02, t - 0.03]], () => "oak"), ...each((i) => i % 2 ? [box("oak", 0.05, 0.05, 0.4, 0, -0.28, t - 0.05)] : []), ...spun([[0.17, t], [0.13, t + 0.08], [0.09, t + 0.22], [0.02, t + 0.26]], 10, () => "gold"),
      ...cap3(n, [[0.44, t + 0.34], [0.26, t + 0.5], [0.1, t + 0.8], [0.02, t + 1.0]], tile), ...flagOn(t + 0.98, rng),
    ];
  },
};

// ---------- age 4 ----------

/** In a bend, drawn a little out of it: a slender shaft of pale stone, its stair windows, a gallery on corbels, a tall pepper-pot of slate. */
const pepperPot: Tower<Dress> = {
  base: ({ at }) => {
    const n = 16, R = 0.98, T = 0.76, r = (h: number) => R + ((T - R) * h) / at, { ring, face, apothem } = round(n);
    const band = (h: number) => ring([[r(h), h - 0.05], [r(h) + 0.06, h], [r(h) + 0.06, h + 0.07], [r(h), h + 0.09]], () => "cream");
    const shaft: Primitive[] = [
      ...ring([[R + 0.12, 0], [R + 0.1, 0.26], [R, 0.36]], (i) => i % 2 ? "honeyD" : "honeyC"), ...ring([[r(0.3), 0.3], [r(at / 2), at / 2], [T, at]], () => "creamB"), ...stones(n, r, 0.44, at - 0.15, ["cream", "honey", "ivory"]), ...band(at * 0.42), ...band(at * 0.84),
      // a stair of windows
      ...[[-1, 0.28], [-2, 0.5], [-3, 0.62], [1, 0.62], [2, 0.5], [3, 0.24], [0, 0.66]].flatMap(([i, h]) => face(i, pane(0, -apothem(r(h * at)) - 0.015, h * at, { w: 0.15, h: 0.36, frame: "cream", arch: true, lit: i % 2 === 0, flowers: i === -2 }))),
    ];
    // its green door on N, under a lamp
    const y = -apothem(R) - 0.06;
    shaft.push(...archN(0, y, 0.44, 0, 0.92, "cream", "green", false, 0.06), ...[-0.1, 0, 0.1].map((x) => box("greenB", 0.015, 0.05, 0.66, x, y - 0.035, 0.02)), rock("gold", 0.12, y - 0.07, 0.44, 0.025, 0.025, 0.025, () => 0.5, 0, 0), box("creamB", 0.7, 0.26, 0.07, 0, y - 0.08, 0), box("iron", 0.12, 0.12, 0.03, 0, y - 0.12, 1.2), box("lit", 0.09, 0.09, 0.14, 0, y - 0.12, 1.06));
    return moved(shaft, -0.22, -0.22);
  },
  top: (rng) => {
    const n = 16, T = 0.76, U = 0.9, z = 0.3, top = z + 0.74, { ring, face, each, apothem } = round(n);
    return moved([
      ...ring([[T, 0], [T, z]], () => "creamB"),
      // the gallery: corbels, arches lit all round, a cornice
      ...each(() => [box("honeyC", 0.12, 0.2, 0.12, 0, -apothem(T) - 0.03, z - 0.2), box("honey", 0.12, 0.28, 0.1, 0, -apothem(T) - 0.05, z - 0.09)]),
      ...ring([[T, z - 0.02], [U + 0.05, z], [U + 0.05, z + 0.09], [U, z + 0.11]], () => "cream"), ...ring([[U, z + 0.1], [U, top]], () => "creamB"),
      ...each((i) => i % 2 ? [box("cream", 0.1, 0.05, top - z - 0.1, 0, -apothem(U) - 0.01, z + 0.1)] : pane(0, -apothem(U) - 0.01, z + 0.22, { w: 0.2, h: 0.38, frame: "cream", arch: true, lit: true })),
      ...ring([[U, top - 0.1], [U + 0.16, top - 0.02], [U + 0.16, top + 0.04]], () => "cream"),
      ...cap3(n, [[U + 0.18, top + 0.02], [0.86, top + 0.26], [0.7, top + 0.8], [0.48, top + 1.5], [0.24, top + 2.3], [0.03, top + 3.1]], "slate"), ...flagOn(top + 3.06, rng),
      // four lucarnes at the foot of the slates
      ...[0, 4, 8, 12].flatMap((i) => face(i, [box("cream", 0.26, 0.4, 0.3, 0, -0.64, top + 0.3), box("lit", 0.14, 0.02, 0.2, 0, -0.85, top + 0.35), ...moved(roofY({ half: 0.15, z: 0, rise: 0.24, eave: 0.06, tiles: ["slate", "slateB"], line: "slateD", ridge: "slateD", board: "creamB", courses: 2, thick: 0.03 }, -0.89, -0.4, true, false), 0, 0, top + 0.59)])),
    ], -0.22, -0.22);
  },
};

/** The houses they stand on, their roof of red tiles or of slate. */
const RED: Dress = { tile: "tileM", infill: "infill", stone: GREY }, SLATE: Dress = { tile: "slate", infill: "cream", stone: HONEY };
const HOSTS: Record<string, [Model, Dress]> = {
  wing3: [HOMES3.wing3, RED], house3: [HOMES3.house3, RED], work3: [HOMES3.work3, RED], town4: [HOMES4.town4, { ...RED, infill: "cream", stone: HONEY }],
  step4: [HOMES4.step4, SLATE], tall4: [HOMES4.tall4, SLATE], brick5: [HOMES5.brick5, { ...SLATE, stone: PALE }], block5: [HOMES5.block5, { ...SLATE, stone: PALE }],
};
export const HOMES_HEADS: Record<string, Model> = {
  ...towerModels("turret3", hostsOf(FAMILIES.home1.own.turret3.tower!, HOSTS), { Turn: roundTurret, Fork: belfryTurret }, [RED, SLATE]),
  ...towerModels("turret4", hostsOf(FAMILIES.home1.own.turret4.tower!, HOSTS), { Turn: pepperPot }, [SLATE]),
};
