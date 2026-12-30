/**
 * The "monorail" kit: every tile of the monorail (monorail.ts draws them). A kit is an album, as the research kits
 * (research.ts): `kind` names a list below, drawing i of the album is its entry i. The sheet shows each one in its
 * four quarter turns, so one drawing serves the four ways of the grid. Drawn along x, from -x; a climb rises to +x;
 * a bend goes from the -x side to the +y side. Pure.
 */
import { beam, BEAM, buffer, car, DECK, type Ends, freight, galleryFrame, galleryPost, place, pylon, STEP } from "./monorail.ts";
import { station, stop } from "./monorailStation.ts";
import { DEPOT_PARTS } from "./monorailDepot.ts";
import { bank, bed, crossing, signal, SIGNALS } from "./monorailGround.ts";
import { craft2, lookOf } from "../crafts/craft.ts";
import { fromAlbum } from "../research/research.ts";
import { box, cellPrims, PALETTE, polysOf, type Primitive, type Vec3 } from "../research/researchTools.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import type { ParamTree, TileShape } from "../../types.ts";

/** Two tiles share this much, so that no line shows where their beams meet. */
const LAP = 0.006;
const R2 = Math.SQRT1_2;

/** A line across a tile: its points (x, y) and the way at both ends. */
interface Way { pts: [number, number][]; ends: Ends }
const sample = (f: (t: number) => [number, number], n = 10): [number, number][] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const hermite = (a: [number, number], u: [number, number], b: [number, number], v: [number, number]) => (t: number): [number, number] => {
  const t2 = t * t, t3 = t2 * t, k = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
  return [0, 1].map((i) => k[0] * a[i] + k[1] * u[i] + k[2] * b[i] + k[3] * v[i]) as [number, number];
};
const STRAIGHT: Way = { pts: [[-0.5, 0], [0.5, 0]], ends: [[1, 0], [1, 0]] };
/** The quarter circle from the -x side to the +y side. */
const TURN: Way = { pts: sample((t) => { const q = (Math.PI / 2) * t; return [-0.5 + 0.5 * Math.sin(q), 0.5 - 0.5 * Math.cos(q)]; }, 14), ends: [[1, 0], [0, 1]] };
const mirror = (w: Way): Way => ({ pts: w.pts.map(([x, y]) => [x, -y]), ends: w.ends.map(([x, y]) => [x, -y]) as Ends });
const TURN_R = mirror(TURN);
const DIAGONAL: Way = { pts: [[-0.5, 0], [0, 0.5]], ends: [[1, 1], [1, 1]] };
/** From the straight into the diagonal, to the left (+y) or the right. */
const into = (s: 1 | -1): Way => ({ pts: sample(hermite([-0.5, 0], [0.7, 0], [0, s * 0.5], [0.7 * R2, s * 0.7 * R2])), ends: [[1, 0], [1, s]] });
/** The same way, the tile turned half a turn: it comes from +x. */
const opposite = (w: Way): Way => ({ pts: w.pts.map(([x, y]) => [-x, -y]), ends: w.ends.map(([x, y]) => [-x, -y]) as Ends });
/**
 * The switches, both ways of the line to the +y side: by two turns, or by two slants that leave through that side.
 * Two of the slanting ones face to face over it make the scissors crossover of a station.
 */
const SWITCHES: [string, Way[]][] = [["aiguille", [STRAIGHT, TURN, opposite(TURN_R)]], ["aiguille_x", [STRAIGHT, into(1), opposite(into(-1))]]];

/** The under side of the beam along a climb of one level, t from 0 to 1: level or sloped at each end. */
const CLIMB: Record<string, (t: number) => number> = {
  seule: (t) => t * t * (3 - 2 * t), debut: (t) => t * t * (2 - t), milieu: (t) => t, fin: (t) => t * (1 + t - t * t),
};

type Height = number | ((t: number) => number);
/** The points of a way at the height `z`, each end a little long, so that two tiles meet without a line. */
function line(w: Way, z: Height): Vec3[] {
  const n = w.pts.length - 1, at = typeof z === "number" ? () => z : z;
  const pts: Vec3[] = w.pts.map(([x, y], i) => [x, y, at(i / n)]);
  for (const [i, s] of [[0, -1], [n, 1]]) { const [ex, ey] = w.ends[i ? 1 : 0], l = Math.hypot(ex, ey); pts[i] = [pts[i][0] + (s * LAP * ex) / l, pts[i][1] + (s * LAP * ey) / l, pts[i][2]]; }
  return pts;
}
/** The beam of a way, its under side at `z` (a height, or one along the way). */
const track = (w: Way, z: Height = DECK): Primitive[] => beam(line(w, z), w.ends);
/** The same on the ground, on its bed. */
const ground = (w: Way): Primitive[] => [...bed(line(w, 0), w.ends), ...track(w, 0)];

/** A track tile: its beam and, if `post`, its pylon under the middle of the way. */
interface Rail { name: string; draw: (post: boolean) => Primitive[] }
const rail = (name: string, w: Way, post: [number, number, number], lift = 0): Rail => ({
  name,
  draw: (p) => [...track(w, DECK + lift), ...(p ? pylon(post[0], post[1], 0, DECK + lift, post[2]) : [])],
});
const climb = (name: string): Rail => ({
  name: `pente_${name}`,
  draw: (p) => {
    const z = (t: number) => DECK + STEP * CLIMB[name](t);
    return [...track({ pts: sample((t) => [t - 0.5, 0], 10), ends: STRAIGHT.ends }, z), ...(p ? pylon(0, 0, 0, z(0.5)) : [])];
  },
});

const MID: [number, number, number] = [0, 0, 0];
const ON_TURN: [number, number, number] = [-0.5 + 0.5 * R2, 0.5 - 0.5 * R2, Math.PI / 4];
const ON_DIAGONAL: [number, number, number] = [-0.25, 0.25, Math.PI / 4];
/** The middle of the way into a diagonal, where its pylon stands. */
const ON_INTO = (s: 1 | -1): [number, number, number] => [...into(s).pts[5], s * Math.PI / 8];
/** The track and the same with pylons, in the order of the album. */
export const RAILS: Rail[] = [
  rail("droite", STRAIGHT, MID), rail("virage", TURN, ON_TURN), rail("diagonale", DIAGONAL, ON_DIAGONAL), rail("raccord_gauche", into(1), ON_INTO(1)), rail("raccord_droite", into(-1), ON_INTO(-1)),
  climb("seule"), climb("debut"), climb("milieu"), climb("fin"),
  ...SWITCHES.map(([name, ways]): Rail => ({ name, draw: (p) => [...ways.flatMap((w) => track(w)), ...(p ? pylon(0, 0, 0, DECK) : [])] })),
  { name: "croisement", draw: (p) => [...track(STRAIGHT), ...place(track(STRAIGHT), [0, 0, 0], Math.PI / 2), ...(p ? pylon(0, 0, 0, DECK) : [])] },
  { name: "terminus", draw: (p) => [...track({ pts: [[-0.5, 0], [0.1, 0]], ends: STRAIGHT.ends }), ...buffer(0.06, 0, DECK), ...(p ? pylon(0, 0, 0, DECK) : [])] },
  // over ground one or two levels lower: the same beam on taller pylons
  rail("droite_haute_1", STRAIGHT, MID, STEP), rail("virage_haut_1", TURN, ON_TURN, STEP), rail("diagonale_haute_1", DIAGONAL, ON_DIAGONAL, STEP),
  rail("droite_haute_2", STRAIGHT, MID, 2 * STEP), rail("virage_haut_2", TURN, ON_TURN, 2 * STEP), rail("diagonale_haute_2", DIAGONAL, ON_DIAGONAL, 2 * STEP),
];

// ---------- on the ground, and up to the pylons ----------

type Drawing = [name: string, draw: () => Primitive[]];
const SHORT: Way = { pts: [[-0.5, 0], [0.1, 0]], ends: STRAIGHT.ends };
const flatWays: [string, Way][] = [["droite", STRAIGHT], ["virage", TURN], ["diagonale", DIAGONAL], ["raccord_gauche", into(1)], ["raccord_droite", into(-1)]];
const along = (f: (t: number) => number, from = 0, by = STEP): Vec3[] => line({ pts: sample((t) => [t - 0.5, 0], 10), ends: STRAIGHT.ends }, (t) => from + by * f(t));
/** A climb of one level on the ground, over its stone bank. */
const slope = (f: (t: number) => number, from: number, niche: boolean, hidden?: "high" | "low"): Primitive[] => [...bank(along(f, from), STRAIGHT.ends, niche, hidden), ...bed(along(f, from), STRAIGHT.ends), ...beam(along(f, from), STRAIGHT.ends)];
export const GROUND: Drawing[] = [
  ...flatWays.map(([n, w]): Drawing => [n, () => ground(w)]),
  ...Object.keys(CLIMB).map((n): Drawing => [`pente_${n}`, () => slope(CLIMB[n], 0, false)]),
  // the beds first, then the beams: no bed covers a beam
  ...SWITCHES.map(([n, ways]): Drawing => [n, () => [...ways.flatMap((w) => bed(line(w, 0), w.ends)), ...ways.flatMap((w) => track(w, 0))]]),
  ["croisement", () => [...ground(STRAIGHT), ...place(ground(STRAIGHT), [0, 0, 0], Math.PI / 2)]],
  ["terminus", () => [...ground(SHORT), ...buffer(0.06, 0, 0)]],
  // from the ground to the deck: three tiles, a level each, the last one on a pylon
  ["rampe_1", () => slope(CLIMB.debut, 0, false)],
  ["rampe_2", () => slope(CLIMB.milieu, STEP, true)],
  ["rampe_3", () => [...beam(along(CLIMB.fin, 2 * STEP), STRAIGHT.ends), ...pylon(0, 0, 0, 2 * STEP + STEP * CLIMB.fin(0.5))]],
  ["passage_ouvert", () => [...ground(STRAIGHT), ...crossing(false)]],
  ["passage_ferme", () => [...ground(STRAIGHT), ...crossing(true)]],
];

/** The climbs that do not begin on their own ground, those that end against higher ground, the tall pylons alone. */
export const SLOPES: Drawing[] = [
  // up to ground that is nearer to the eye
  ...Object.keys(CLIMB).map((n): Drawing => [`pente_${n}_cachee`, () => slope(CLIMB[n], 0, false, "high")]),
  // from ground that is nearer to the eye, over a hollow
  ...Object.keys(CLIMB).map((n): Drawing => [`talus_${n}_cache`, () => slope(CLIMB[n], STEP, true, "low")]),
  // one level over the ground, on a bank; two levels over it, on a pylon
  ...Object.keys(CLIMB).map((n): Drawing => [`talus_${n}`, () => slope(CLIMB[n], STEP, true)]),
  ...Object.keys(CLIMB).map((n): Drawing => [`rampe_${n}`, () => [...beam(along(CLIMB[n], 2 * STEP), STRAIGHT.ends), ...pylon(0, 0, 0, 2 * STEP + STEP * CLIMB[n](0.5))]]),
  // under a switch, a crossing, an end or the way into a diagonal, one or two levels over the usual deck
  ...([["droit", MID], ["gauche", ON_INTO(1)], ["droite", ON_INTO(-1)]] as const).flatMap(([n, [x, y, yaw]]) => [1, 2].map((up): Drawing => [`pylone_${n}_${up}`, () => pylon(x, y, 0, DECK + up * STEP, yaw)])),
];

// ---------- the signals ----------

/** Beside the line, clear of the cars, on the right of the train that comes from -x. */
const ASIDE = 0.42;
const signals = (suffix: string, at: [number, number], yaw: number): Drawing[] => SIGNALS.flatMap((k) => ["vert", "rouge"].flatMap((c): Drawing[] => {
  const x = at[0] + ASIDE * Math.sin(yaw), y = at[1] - ASIDE * Math.cos(yaw), draw = () => signal(k, c === "vert");
  return [
    [`${k}_${c}_sol${suffix}`, () => place(draw(), [x, y, 0], yaw)],
    // up on the pylons: the post stands on an arm out of the beam
    [`${k}_${c}_haut${suffix}`, () => [...place([box("iron", 0.09, ASIDE, 0.045, 0, ASIDE / 2, DECK - 0.01), box("gold", 0.1, 0.05, 0.05, 0, 0.03, DECK - 0.012)], [x, y, 0], yaw), ...place(draw(), [x, y, DECK + 0.02], yaw)]],
  ];
}));

// ---------- the trains ----------

const TOP = DECK + BEAM;
/** A car in the middle of its tile, turned by `yaw`; `rise`: the levels the line climbs over a tile there. */
const posed = (name: string, prims: () => Primitive[], yaw: number, rise = 0): Drawing => [name, () => place(prims(), [0, 0, TOP + rise / 2], yaw, Math.atan(rise))];
/** 8 headings a quarter turn (the sheet turns them), then the climbs; "descente": the nose at the low end. */
const cars = (name: string, prims: () => Primitive[], down?: () => Primitive[]): Drawing[] => [
  ...Array.from({ length: 8 }, (_, n) => posed(`${name}_cap_${String(n).padStart(2, "0")}`, prims, (n * Math.PI) / 16)),
  posed(`${name}_montee`, prims, 0, STEP), posed(`${name}_montee_douce`, prims, 0, STEP / 2),
  ...(down ? [posed(`${name}_descente`, down, 0, STEP), posed(`${name}_descente_douce`, down, 0, STEP / 2)] : []),
];

// ---------- the gallery ----------

/** For a deck 3, 4 or 5 levels over the street: one corner post, and the frame the four of them carry. */
export const GALLERY: Drawing[] = [
  ...[3, 4, 5].map((n): Drawing => [`poteau_${n}`, () => galleryPost(n * STEP)]),
  ...[3, 4, 5].map((n): Drawing => [`cadre_${n}`, () => galleryFrame(n * STEP)]),
];

// ---------- the stations ----------

/** The buildings of more than a tile: their size and their drawing, the middle of their footprint at the origin. */
const BUILDINGS: Record<string, { w: number; d: number; draw: () => Primitive[] }> = {
  gare: { w: 3, d: 2, draw: () => [...station(0, -0.5, DECK), ...place(beam([[-1.5, 0, DECK], [1.5, 0, DECK]]), [0, -0.5, 0])] },
  terminus: { w: 3, d: 2, draw: () => [...station(0, -0.5, DECK, true), ...place(beam([[-1.5, 0, DECK], [1.18, 0, DECK]]), [0, -0.5, 0])] },
  arret: { w: 2, d: 2, draw: () => [...stop(-0.5, -0.5, 0, DECK), ...beam([[-1, -0.5, DECK], [1, -0.5, DECK]])] },
};
const cut = new Map<string, ReturnType<typeof polysOf>>();
/** Tile (i, j) of a building: i along the line, j away from it. */
function cell(name: string, i: number, j: number): Primitive[] {
  const b = BUILDINGS[name];
  if (!cut.has(name)) cut.set(name, polysOf(b.draw()));
  return cellPrims(cut.get(name)!, b.w, b.d, i, j);
}
const cells = (name: string): [string, () => Primitive[]][] => {
  const { w, d } = BUILDINGS[name];
  return Array.from({ length: w * d }, (_, k) => [`${name}_${k % w}${Math.floor(k / w)}`, () => cell(name, k % w, Math.floor(k / w))]);
};

// ---------- the depot ----------

/** 3 by 2 tiles, in parts, so that a train goes in between them (monorailDepot.ts): "depot_<part>_<i><j>". */
const DEPOTS: Drawing[] = DEPOT_PARTS.flatMap(({ name, cells, draw }) => {
  let polys: ReturnType<typeof polysOf> | undefined;
  return cells.map(([i, j]): Drawing => [`depot_${name}_${i}${j}`, () => cellPrims(polys ??= polysOf(draw()), 3, 2, i, j)]);
});

// ---------- the albums ----------

/** Each list: the name of its drawings, in the order of the album (24 at most). */
export const MONORAIL: Record<string, Drawing[]> = {
  sol: GROUND,
  cotes: SLOPES,
  voie: RAILS.slice(0, 13).map((r) => [r.name, () => r.draw(false)]),
  pylones: RAILS.map((r) => [r.name, () => r.draw(true)]),
  feux: signals("", [0, 0], 0),
  feux_diagonale: signals("_diagonale", [ON_DIAGONAL[0], ON_DIAGONAL[1]], Math.PI / 4),
  locomotives: cars("locomotive", () => car(1), () => car(-1)),
  conteneurs: cars("conteneurs", () => freight(2)),
  conteneur: cars("conteneur", () => freight(1)),
  gares: [...cells("gare"), ...cells("terminus")],
  arrets: cells("arret"),
  galerie: GALLERY,
  depots: DEPOTS,
};

/** The colours of the station: warm timber, orange boards, blue tiles, a striped stall. */
const STATION: Record<string, string> = {
  stTile: "#5f7fa6", stTileB: "#52719a", stTileC: "#7c9cbd", stOrange: "#d6813c", stOrangeD: "#b0622c", stWood: "#744a2c", stWoodB: "#5f3b24", stWoodD: "#43291a", stDark: "#2c1d16",
  stPlank: "#b9854f", stPlankB: "#a6733f", stStone: "#b7b9bd", stStoneB: "#989ca3", stRed: "#cc553a", stWhite: "#f3ecdc", stOchre: "#c8902f", stGood: "#86a6cc", stGoodB: "#d08a4a", stRope: "#d9bd80",
};

export const monorail: BuildingArchetype = {
  id: "monorail",
  label: "Monorail: track, pylons, trains, stations, gallery, depot (kind)",
  // `cell`: a drawing by its number, for 3D
  defaults: { kind: "pylones", cell: -1, shade: { faceJitter: 0, heightAO: 0 } },
  palette: { ...craft2.palette, ...PALETTE, ...STATION, lampR: "#ff4a36", lampG: "#4cf07a", lampOffR: "#5a302c", lampOffG: "#27483a" },
  generate(params: ParamTree, shape: TileShape, ctx: KitContext): Primitive[] {
    const list = MONORAIL[String(params.kind)] ?? [], one = Number(params.cell ?? -1);
    if (one >= 0) return list[one]?.[1]() ?? [];
    // as the research albums: piece p, look v is drawing 3p + v
    return fromAlbum(shape.sides, (i) => list[i + lookOf(ctx.seed)]?.[1]() ?? []);
  },
};
