/**
 * The ruins of the age-4 dungeon as cut shapes: a centre line widened to three tiles and laid tile by tile, as the
 * homes are (`shapeBodies`). The nave is drawn here, the cloister in dungeonsCloister.ts, the crypt in dungeonsCrypt.ts, the
 * halls, kilns and sheds of the age-5 foundry in dungeonsFoundry.ts, the buildings of the age-6 junction in dungeonsJunction.ts, of the age-7 launch site in dungeonsLaunch.ts, those of the age-3 necropolis in dungeonsNecropolis.ts, of the age-1 barrows in dungeonsBarrows.ts. Each part is drawn on 3x3 tiles about its middle and cut into its tiles (`cutPolys`).
 * So that any tile meets any other: the walls stand at x or y = ±H, a full `TALL` at every edge of a tile, and are
 * built one tile long, so a block never crosses a seam. A chapel ends a wing (`Head`), a round chevet takes a bend
 * and a bell tower a T (`tower`), of the same stone as the great annexes (dungeonsRichThings.ts). Pure.
 */
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { type Body, type Core, shapeBodies } from "../../building/grow/research/bodies.ts";
import { cap } from "../../building/grow/research/researchTiles.ts";
import type { DungeonId } from "../../building/grow/dungeons/dungeonGraph.ts";
import { tone } from "../dungeonScene.ts";
import type { ColoredFace } from "../types.ts";
import { DUNGEON_PALETTE } from "./dungeons.ts";
import { BARROWS_JOINED, HENGE_PARTS, HOWE_PARTS, LODGE_PARTS } from "./dungeonsBarrows.ts";
import { CAMP_BUILDINGS } from "./dungeonsCutCamp.ts";
import { CLOISTER_JOINED, CLOISTER_PARTS } from "./dungeonsCloister.ts";
import { CRYPT_JOINED, CRYPT_PARTS } from "./dungeonsCrypt.ts";
import { FOUNDRY_JOINED, FOUNDRY_PARTS, KILN_PARTS, SHED_PARTS } from "./dungeonsFoundry.ts";
import { JUNCTION_JOINED, OFFICE_PARTS, TURBINE_PARTS, VAULT_PARTS } from "./dungeonsJunction.ts";
import { CASEMATE_PARTS, FIELD_PARTS, LAB_PARTS, LAUNCH_JOINED } from "./dungeonsLaunch.ts";
import { ARCHIVE_PARTS, NECRO_JOINED, PERI_PARTS, TOMB_PARTS } from "./dungeonsNecropolis.ts";
import { arch, brazier, COURSE, face, H, type Hole, heap, lancet, masonry, mossAt, move, pick, range, roots, skull, STONES, THICK, torn } from "./dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rock, rod, spun, turned, type Vec3 } from "./homesTools.ts";
import { cutPolys, polysOf, slabOf } from "./researchTools.ts";

/** A ruin laid as a cut shape: the kinds `shapeBodies` reads, and the words of the inventory. */
export interface CutRuin {
  /** The dungeon it stands in. */
  dungeon: DungeonId;
  /** A cross of four ways has tiles too, drawn by the annex of the T. */
  cross?: boolean;
  /** Its own rows, ends, bends and Ts. */
  kind: string;
  /** What ends a wing, takes a bend, takes a T. */
  head: string;
  bend: string;
  fork: string;
  name: string;
  /** The three rows of its `Line`. */
  looks: readonly string[];
}
export const CUT_RUINS: Readonly<Record<string, CutRuin>> = {
  mounds: { dungeon: "barrows", kind: "dbhowe", head: "dbbarrow", bend: "dbcairn", fork: "dbdolmen", name: "La galerie du tertre", looks: ["sous son tertre", "effondrée", "à la chambre ouverte"] },
  elders: { dungeon: "barrows", kind: "dblodge", head: "dbbonehut", bend: "dbtotem", fork: "dbsmoke", name: "La loge des anciens", looks: ["sous ses peaux", "aux côtes nues", "au trou de fumée"] },
  stones: { dungeon: "barrows", kind: "dbhenge", head: "dbmenhirs", bend: "dbcharnel", fork: "dbskygate", name: "L’enclos de pierres", looks: ["à l’autel", "à la pierre tombée", "au râtelier à crânes"] },
  nave: { dungeon: "cathedral", kind: "dnave", head: "dchapel", bend: "dapse", fork: "dsteeple", name: "La nef", looks: ["intacte", "crevée", "avec passage"] },
  cloister: { dungeon: "cathedral", kind: "dcloister", head: "dchapter", bend: "dlavabo", fork: "dlibrary", name: "Le cloître", looks: ["à arcades", "crevée", "à la fontaine"] },
  crypt: { dungeon: "cathedral", kind: "dcrypt", head: "dossuary", bend: "dlantern", fork: "ddeep", name: "La crypte", looks: ["voûtée", "crevée", "à la descente"] },
  colonnade: { dungeon: "necropolis", kind: "dnperi", head: "dnmauso", bend: "dnpylon", fork: "dngate", name: "Le péristyle", looks: ["au long bassin", "noyé", "au palmier"] },
  kingtombs: { dungeon: "necropolis", kind: "dntomb", head: "dnking", bend: "dnpyramid", fork: "dncolossus", name: "La salle des tombes", looks: ["à encorbellements", "inondée", "à la descente"] },
  tablets: { dungeon: "necropolis", kind: "dnarch", head: "dnstele", bend: "dndome", fork: "dnstars", name: "Les archives", looks: ["sous leur voûte", "effondrées", "aux rayonnages"] },
  // (keys apart from the composed ruins "hall", "kiln", "shed", which the scene would otherwise lay as these)
  casthall: { dungeon: "foundry", kind: "dfhall", head: "dfurnace", bend: "dstack", fork: "dcrucible", name: "La halle de fonte", looks: ["sous sa ferme", "crevée", "au chariot"] },
  firekilns: { dungeon: "foundry", kind: "dfkiln", head: "dboiler", bend: "dbottle", fork: "dhoist", name: "Les fours", looks: ["à coupole", "éventrés", "au wagonnet"] },
  beamshed: { dungeon: "foundry", kind: "dfshed", head: "dhammer", bend: "dderrick", fork: "dwheel", name: "Le hangar", looks: ["à demi couvert", "effondré", "à la ferraille"] },
  turbinehall: { dungeon: "junction", kind: "djturb", head: "djcoil", bend: "djcooler", fork: "djpylon", name: "La salle des turbines", looks: ["à la turbine", "effondrée", "aux conduites"] },
  alloyvault: { dungeon: "junction", kind: "djvault", head: "djhorn", bend: "djtank", fork: "djsignal", name: "Le caveau d’alliage", looks: ["aux fûts", "fissuré", "au wagonnet"] },
  officeblock: { dungeon: "junction", kind: "djoffice", head: "djcore", bend: "djshaft", fork: "djatrium", name: "La tour de bureaux", looks: ["aux bureaux", "effondrée", "aux archives"] },
  labs: { dungeon: "launchsite", kind: "dllab", head: "dlwreck", bend: "dldome", fork: "dlring", name: "Les laboratoires", looks: ["sous leur coque", "soufflés", "au tube"] },
  casemates: { dungeon: "launchsite", kind: "dlcasemate", head: "dlmast", bend: "dlradar", fork: "dlsilo", name: "Les casemates", looks: ["aux réserves", "percées", "à la fusée"] },
  fieldarray: { dungeon: "launchsite", kind: "dlfield", head: "dlcapsule", bend: "dlgantry", fork: "dlneedle", name: "Le champ d’instruments", looks: ["au panneau", "au panneau tombé", "aux baies"] },
  ...Object.fromEntries(Object.entries(CAMP_BUILDINGS).map(([id, b]) => [id, b.ruin])),
};
const camp = Object.values(CAMP_BUILDINGS);
export const CUT_BODIES: Readonly<Record<string, Body>> = Object.fromEntries(Object.values(CUT_RUINS).flatMap((r): [string, Body][] => [
  [r.kind, { roof: r.kind, plain: 0, cycle: true }],
  [r.head, { roof: r.kind, plain: 0, head: 3 }],
  [r.bend, { roof: r.kind, plain: 0, tower: [r.kind], joint: "Turn" }],
  [r.fork, { roof: r.kind, plain: 0, tower: [r.kind], joint: "Fork" }],
]));
export const CUT_NAMES: Readonly<Record<string, string>> = {
  dbhowe: "Galerie du tertre", dbbarrow: "Long tumulus", dbcairn: "Cairn à degrés", dbdolmen: "Grand dolmen",
  dblodge: "Loge des anciens", dbbonehut: "Hutte d’os", dbtotem: "Autel des idoles", dbsmoke: "Maison des fumées",
  dbhenge: "Enclos de pierres", dbmenhirs: "Assemblée de menhirs", dbcharnel: "Charnier", dbskygate: "Porte des astres",
  dnave: "Nef", dchapel: "Chapelle de l’ange", dapse: "Abside", dsteeple: "Clocher",
  dcloister: "Cloître", dchapter: "Salle capitulaire", dlavabo: "Lavabo", dlibrary: "Tour des livres",
  dcrypt: "Crypte", dossuary: "Ossuaire", dlantern: "Lanterne des morts", ddeep: "Puits des profondeurs",
  dnperi: "Péristyle", dnmauso: "Mausolée", dnpylon: "Pylône des rois", dngate: "Porte triomphale",
  dntomb: "Salle des tombes", dnking: "Tête du roi", dnpyramid: "Pyramide d’angle", dncolossus: "Roi assis",
  dnarch: "Archives", dnstele: "Stèle des rois", dndome: "Tour des livres des morts", dnstars: "Tour des étoiles",
  dfhall: "Halle de fonte", dfurnace: "Haut fourneau", dstack: "Grande cheminée", dcrucible: "Creuset",
  dfkiln: "Fours", dboiler: "Chaufferie", dbottle: "Four-bouteille", dhoist: "Monte-charge",
  dfshed: "Hangar", dhammer: "Marteau-pilon", dderrick: "Grue", dwheel: "Grande roue",
  djturb: "Salle des turbines", djcoil: "Bobine", djcooler: "Tour de refroidissement", djpylon: "Pylône électrique",
  djvault: "Caveau d’alliage", djhorn: "Corne de refroidissement", djtank: "Sphère de confinement", djsignal: "Poste d’aiguillage",
  djoffice: "Bureaux", djcore: "Cœur fendu", djshaft: "Cage d’ascenseur", djatrium: "Tour éventrée",
  dllab: "Laboratoire", dlwreck: "Épave", dldome: "Observatoire", dlring: "Petit anneau",
  dlcasemate: "Casemate", dlmast: "Mât", dlradar: "Tour radar", dlsilo: "Silo",
  dlfield: "Champ d’instruments", dlcapsule: "Capsule", dlgantry: "Portique", dlneedle: "Aiguille",
  ...Object.fromEntries(camp.flatMap((b) => Object.entries(b.names))),
};

const TALL = 1.8, SPRING = 1.5, RISE = 0.8, Y = -H - THICK / 2;
/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;

type Look = "window" | "plain" | "breach" | "passage" | "stub";

/** One tile of wall on side `s`, from `a` to `b` along it (seen from outside, left to right). */
function wall(s: number, a: number, b: number, look: Look, rng: Rng): Primitive[] {
  const mid = (a + b) / 2, out: Primitive[] = [], holes: Hole[] = [];
  let top = (_x: number) => TALL;
  if (look === "passage") holes.push([mid - 0.28, mid + 0.28, 0, 1.2]);
  if (look === "breach") top = (x) => Math.min(TALL, 0.35 + Math.floor(Math.abs(x - mid) / 0.17) * COURSE * 1.5);
  out.push(...masonry(a, b, -H, THICK, top, rng, holes));
  if (look === "window") {
    out.push(...lancet(mid, Y, 0.55, 0.3, 0.95));
    if (rng() < 0.5) out.push(...mossAt(mid, -H, TALL - 0.018, (b - a) * 0.6, THICK + 0.05, rng));
  }
  if (look === "plain") out.push(...mossAt(mid, -H, TALL - 0.018, (b - a) * 0.5, THICK + 0.05, rng), ...roots(mid, Y - 0.02, TALL - COURSE, rng, 2));
  if (look === "breach") out.push(...heap(mid, -1.3, 0.28, 0.08, 0.22, rng, 6), ...heap(mid, -0.82, 0.3, 0.2, 0.35, rng, 7), rod([mid - 0.35, Y + 0.05, 0.75], [mid + 0.15, -0.72, 0.15], 0.06, 0.06, "dRoot", 5));
  if (look === "passage") {
    out.push(...arch(mid, Y - 0.02, 0.86, 0.66, 0.44, 0.08), ...[-1, 1].map((k) => box("dTrimB", 0.11, 0.38, 0.86, mid + k * 0.335, -H - 0.01, 0)), box("dTrim", 0.62, 0.3, 0.07, mid, -1.3, 0));
  }
  return turned(out, s * Q);
}

/** The floor of the tile of the module at (i, j), up to the walls, and a few worn slabs; `clear`: none. */
function floor(i: number, j: number, rng: Rng, clear = false): Primitive[] {
  const span = (k: number): [number, number] => [Math.max(-H, k - 1.5), Math.min(H, k - 0.5)];
  const [x0, x1] = span(i), [y0, y1] = span(j);
  return [
    box("dFloor", x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
    ...range(clear ? 0 : 2).map(() => box(pick(rng, ["dFloorB", "dSD"]), 0.24, 0.2, 0.012 + rng() * 0.02, x0 + 0.17 + rng() * (x1 - x0 - 0.34), y0 + 0.17 + rng() * (y1 - y0 - 0.34), 0.06, rng() * 0.4)),
  ];
}
const floors = (rows: number[], rng: Rng, clear = false) => rows.flatMap((j) => [0, 1, 2].flatMap((i) => floor(i, j, rng, clear)));

/** The pointed line of the vault, `u` from 0 (west) to 1 (east). */
const spring = (u: number): [number, number] => [-(H - 0.05) * Math.cos(u * Math.PI), SPRING + RISE * Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 1.6))];
/** The two springers of a rib across the nave at `y`: its middle has fallen, so nothing hangs over the middle tile. */
const rib = (y: number, long = 3): Primitive[] =>
  range(10).filter((i) => i < long || i > 9 - long).map((i) => {
    const [x0, z0] = spring(i / 10), [x1, z1] = spring((i + 1) / 10);
    return rod([x0, y, z0], [x1, y, z1], 0.065, 0.065, i % 2 ? "dTrim" : "dTrimB", 4);
  });
/** A length of rib lying where it fell. */
const fallen = (x: number, y: number, a: number): Primitive[] =>
  [-1, 0].map((k) => rod([x + Math.cos(a) * k * 0.34, y + Math.sin(a) * k * 0.34, 0.14], [x + Math.cos(a) * (k + 1) * 0.34, y + Math.sin(a) * (k + 1) * 0.34, k ? 0.14 : 0.2], 0.065, 0.065, k ? "dTrim" : "dTrimB", 4));
/** What is left of one half of the vault (`east`), from y = a to b, `n` courses up from the wall. */
const vault = (east: boolean, a: number, b: number, n: number, rng: Rng): Primitive[] =>
  range(n).flatMap((k) => {
    const [x0, z0] = spring((east ? 8 - k : k) / 8), [x1, z1] = spring((east ? 7 - k : k + 1) / 8);
    const far = b - (k === n - 1 ? 0.1 + rng() * 0.3 : 0);
    return face(k % 3 === 1 ? "dSB" : "dSD", [[x0, a, z0], [x1, a, z1], [x1, far - rng() * 0.08, z1], [x0, far, z0]], 0.11);
  });

/** A row of the straight wing, about the middle of its tiles: 0 intact, 1 burst, 2 with a way through. */
function row(look: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [
    // seen from outside the west wall runs from south to north
    ...wall(W, -0.5, 0.5, look === 0 ? "window" : look === 1 ? "breach" : "passage", rng),
    ...wall(E, -0.5, 0.5, look === 2 ? "passage" : "window", rng),
  ];
  if (look === 0) out.push(...rib(0), ...vault(false, -0.5, 0.5, 2, rng), ...fallen(0.05, 0.1, 0.5), ...heap(0.15, -0.1, 0.3, 0.25, 0.16, rng, 4));
  if (look === 1) out.push(...rib(0, 2), ...heap(-0.15, 0, 0.45, 0.28, 0.45, rng, 10), rod([-0.32, -0.22, 0.2], [0.36, 0.18, 0.18], 0.13, 0.13, "dTrimB", 8));
  if (look === 2) out.push(...rib(0), ...vault(true, -0.5, 0.5, 2, rng), ...range(4).map((i) => box("dTrimB", 0.44, 0.5, 0.02, -0.75 + i * 0.5, 0, 0.06)));
  return out;
}

/** A corner pier; torn: its head gone. */
function pier(x: number, y: number, rng: Rng, broken = false): Primitive[] {
  const n = broken ? 3 : 7;
  const out = range(n).flatMap((j) => [box(pick(rng, STONES), 0.44 - (j % 2) * 0.02, 0.44 - (j % 2) * 0.02, COURSE - 0.015, x, y, j * COURSE), box("dMortar", 0.37, 0.37, COURSE, x, y, j * COURSE)]);
  return [...out, broken ? rock("dS", x, y, n * COURSE + 0.08, 0.19, 0.18, 0.13, rng, 0.45, 0) : box("dTrimB", 0.52, 0.52, 0.09, x, y, n * COURSE)];
}
/** The inner angle of the corner `c` (0 NE, 1 SE): a short return on each of the two ways that go on, and their pier. */
const angle = (c: number, rng: Rng): Primitive[] => [
  ...wall(c, H + 0.12, 1.5, "stub", rng), ...wall((c + 1) % 4, -1.5, -H - 0.12, "stub", rng),
  ...pier(c === 0 || c === 1 ? H : -H, c === 1 || c === 2 ? H : -H, rng),
];

/** The gable row: the end wall in three tiles, raised in the middle, its door and fire. */
function end(rng: Rng): Primitive[] {
  const high = (x: number) => 2.7 - Math.floor(Math.abs(x) / 0.2) * COURSE;
  return [
    ...floors([0], rng),
    ...masonry(-0.5, 0.5, -H, THICK, high, rng, [[-0.32, 0.32, 0, 1.2]]),
    ...masonry(-H + 0.1, -0.5, -H, THICK, torn(-H, -0.5, TALL, 0.3, rng), rng), ...masonry(0.5, H - 0.1, -H, THICK, torn(0.5, H, TALL, 0.5, rng), rng),
    box("dVoid", 0.64, 0.05, 1.05, 0, -H + 0.08, 0), ...arch(0, Y - 0.02, 0.84, 0.74, 0.5, 0.09), ...[-1, 1].map((s) => box("dTrimB", 0.12, 0.38, 0.84, s * 0.37, -H - 0.02, 0)),
    ...lancet(0, Y, 1.55, 0.26, 0.7), ...brazier(0.66, -1.36, 0, 1), ...heap(-0.75, -1.34, 0.18, 0.08, 0.12, rng, 4),
    // the side walls, from the corner piers to the next row
    // (west is seen from south to north, east from north to south)
    ...wall(W, 0.5, H - 0.1, "stub", rng), ...wall(E, 0.1 - H, -0.5, "stub", rng),
    ...pier(-H, -H, rng), ...pier(H, -H, rng),
  ];
}

/** The arches that open a crossing on the way that goes on at side `s`: their springers, the key gone. */
const opening = (s: number): Primitive[] => turned([...rib(-0.98)], s * Q);
/** A broken column: its foot, what stands of it, its stone on top. */
const column = (x: number, y: number, h: number, rng: Rng): Primitive[] =>
  [cyl("dTrim", 0.2, 0.1, x, y, 0.06, 8), cyl("dTrimB", 0.13, h, x, y, 0.06, 8), rock("dSC", x, y, h + 0.14, 0.15, 0.13, 0.1, rng, 0.45, 0)];
/** The tomb in the middle of a plain crossing, its lid slid, two candles of stone. */
const tomb = (rng: Rng): Primitive[] => [
  box("dSD", 0.84, 0.84, 0.08, 0, 0, 0.06), box("dSC", 0.42, 0.72, 0.3, 0, 0, 0.14), box("dVoid", 0.28, 0.58, 0.02, 0, 0, 0.43), box("dTrimB", 0.48, 0.76, 0.1, 0.12, -0.05, 0.45, 0.3),
  ...skull(-0.1, 0.18, 0.44, 1.3), ...[-1, 1].flatMap((s) => brazier(s * 0.34, 0.33, 0.14, 0.7)), ...heap(-0.25, -0.3, 0.2, 0.15, 0.15, rng, 4),
];

/** A bend (open east and south): the outer walls on the north and west, the arches of the two ways, a tomb. */
function turn(rng: Rng): Primitive[] {
  return [
    ...floors([0, 1, 2], rng),
    ...wall(N, -H + 0.1, -0.5, "stub", rng), ...wall(N, -0.5, 0.5, "window", rng), ...wall(N, 0.5, 1.5, "plain", rng),
    ...wall(W, -1.5, -0.5, "window", rng), ...wall(W, -0.5, 0.5, "plain", rng), ...wall(W, 0.5, H - 0.1, "stub", rng),
    ...pier(-H, -H, rng), ...angle(1, rng), ...opening(1), ...opening(2),
    ...vault(false, -H + 0.2, 0.5, 2, rng), ...column(-0.72, -0.72, 1.3, rng), ...column(0.82, -0.75, 0.5, rng), ...column(-0.75, 0.82, 0.8, rng),
    ...tomb(rng),
  ];
}

/** A T (open north, east and south): the west wall runs through, the arches of the three ways, a tomb. */
function fork(rng: Rng): Primitive[] {
  return [
    ...floors([0, 1, 2], rng),
    ...wall(W, -1.5, -0.5, "window", rng), ...wall(W, -0.5, 0.5, "plain", rng), ...wall(W, 0.5, 1.5, "window", rng),
    ...angle(0, rng), ...angle(1, rng), ...opening(0), ...opening(1), ...opening(2),
    ...column(-0.78, -0.78, 1.5, rng), ...column(-0.78, 0.78, 0.6, rng),
    ...tomb(rng),
  ];
}

// ---------- the end of a wing: the chapel of the angel (front to -y) ----------

/** The guardian over black water, one wing lost, small enough for the tile it stands on. */
function angel(rng: Rng): Primitive[] {
  const wing = (u: number, z: number): Vec3 => [u * 0.3, 0.1 - u * 0.1, z];
  return [
    box("dSD", 0.92, 0.92, 0.14, 0, 0, 0.06), box("dWater", 0.78, 0.78, 0.02, 0, 0, 0.2), ...masonry(-0.26, 0.26, 0, 0.42, () => 0.95, rng), box("dTrimB", 0.62, 0.54, 0.12, 0, 0, 0.9),
    ...spun([[0.27, 1.02], [0.15, 1.75], [0.23, 2.15], [0.09, 2.32]], 7, (i) => i % 2 ? "dTrim" : "dTrimB"),
    rock("dTrim", 0, -0.04, 2.5, 0.15, 0.14, 0.18, () => 0.5, 0.05, 1),
    ...([[1.45, 3.4, 2.7, "dTrim"], [1.35, 2.8, 2.05, "dTrimB"], [1.0, 2.1, 1.45, "dTrim"]] as const).flatMap(([u, z, lo, role]) => face(role, [wing(0.18, 2.2), wing(u, z), wing(u * 0.75, lo), wing(0.2, 1.55)], 0.1)),
    box("dVerd", 0.07, 0.05, 1.0, 0, -0.3, 1.02), box("dVerdB", 0.3, 0.07, 0.07, 0, -0.3, 1.85),
    ...face("dTrimB", [[-0.14, -0.4, 0.25], [-0.42, -0.2, 0.34], [-0.4, -0.42, 0.24]], 0.08),
  ];
}
/** The end of a wing: two towering stumps and the great window burst between them, the angel behind. */
function chapel(rng: Rng): Primitive[] {
  const jamb = (s: number): Primitive[] => {
    const [a, b] = s < 0 ? [-H - 0.15, -0.5] : [0.5, H + 0.15], h = s < 0 ? 2.4 : 1.8;
    return [...masonry(a, b, -H, THICK, torn(a, b, h, 0.45, rng), rng), ...lancet(s * 0.8, Y, 0.6, 0.26, 1.2), ...move(masonry(-0.15, 0.15, 0, 0.18, () => 1.6, rng), s * 0.8, -1.37), box("dTrimB", 0.36, 0.22, 0.09, s * 0.8, -1.37, 1.6)];
  };
  // what is left of the arch of the window, a springer from each jamb
  const at = (u: number): Vec3 => [-0.5 * Math.cos(u * Math.PI), -H, 2.0 + 0.75 * Math.sqrt(Math.max(0, 1 - Math.abs(1 - 2 * u) ** 1.7))];
  return [
    ...floors([0, 1, 2], rng),
    ...jamb(-1), ...jamb(1), ...masonry(-0.5, 0.5, -H, THICK, () => 0.6, rng), box("dTrim", 0.98, 0.42, 0.08, 0, -H, 0.6),
    ...[0, 1, 2, 6].map((i) => rod(at(i / 8), at((i + 1) / 8), 0.09, 0.09, i % 2 ? "dTrim" : "dTrimB", 4)),
    ...[W, E].flatMap((s) => {
      // (west is seen from south to north, east from north to south)
      const rows: [number, number, Look][] = s === W ? [[0.5, H - 0.1, "stub"], [-0.5, 0.5, "window"], [-1.5, -0.5, "window"]] : [[0.1 - H, -0.5, "stub"], [-0.5, 0.5, "window"], [0.5, 1.5, "window"]];
      return rows.flatMap(([a, b, look]) => wall(s, a, b, look, rng));
    }),
    ...pier(-H, -H, rng), ...pier(H, -H, rng), ...angel(rng), ...heap(0, -1.36, 0.35, 0.1, 0.25, rng, 8), ...[-1, 1].flatMap((s) => brazier(s * 0.68, -0.62, 0.06, 0.8)),
    ...fallen(0.1, 1.05, 2.8),
  ];
}

// ---------- the annex of a bend: a round chevet where the two outer walls would meet ----------

function chevet(rng: Rng): Primitive[] {
  const n = 5, step = Math.PI / 2 / n, side = 2 * H * Math.tan(step / 2), tall = 2.1;
  const arc = range(n + 1).map((i): [number, number] => { const t = Math.PI + (i / n) * (Math.PI / 2); return [H * Math.cos(t), H * Math.sin(t)]; });
  const out: Primitive[] = [
    box("dFloor", 2 * H, H, 0.06, 0, H / 2, 0), box("dFloor", H, H, 0.06, H / 2, -H / 2, 0), slabOf("dFloor", [[0, 0], ...arc], 0, 0.06),
    ...wall(W, -1.5, -0.5, "window", rng), ...wall(W, -0.5, 0, "stub", rng), ...wall(N, 0, 0.5, "stub", rng), ...wall(N, 0.5, 1.5, "window", rng),
    ...angle(1, rng), ...opening(1), ...opening(2),
  ];
  // five high faces on the curve, buttressed between
  for (const i of range(n)) {
    const a = -Math.PI / 2 + (i + 0.5) * step, one = masonry(-side / 2, side / 2, -H, THICK, torn(-side / 2, side / 2, tall, 0.35, rng), rng);
    if (i % 2 === 0) one.push(...lancet(0, Y, 0.5, 0.19, 1.1));
    out.push(...turned(one, a));
  }
  for (const i of range(n + 1)) {
    const a = -Math.PI / 2 + i * step, h = i === 0 || i === n ? 1.8 : 1.2;
    out.push(...turned([...masonry(-0.09, 0.09, -H - 0.24, 0.2, () => h, rng), ...face("dTrimB", [[-0.09, -H - 0.34, h - 0.02], [0.09, -H - 0.34, h - 0.02], [0.09, -H - 0.1, h + 0.3], [-0.09, -H - 0.1, h + 0.3]], 0.06)], a));
    // the ribs of the half dome, broken before they meet
    const at = (u: number): Vec3 => { const t = u * (Math.PI / 12), r = (H - 0.05) * Math.cos(t); return [Math.sin(a) * r, -Math.cos(a) * r, tall - 0.3 + 1.2 * Math.sin(t)]; };
    if (i % 2 === 1 || i === 0) for (const k of range(i === 3 ? 2 : 3)) out.push(rod(at(k), at(k + 1), 0.08, 0.08, k % 2 ? "dTrim" : "dTrimB", 4));
  }
  out.push(box("dSD", 0.9, 0.7, 0.1, -0.02, -0.02, 0.06), box("dTrimB", 0.66, 0.4, 0.46, 0, 0, 0.16), box("dTrim", 0.78, 0.5, 0.09, 0, 0, 0.62), box("dBanner", 0.24, 0.52, 0.03, 0, 0, 0.71), ...brazier(0.24, 0.02, 0.73, 0.8), ...skull(-0.2, 0, 0.71, 1.3), ...heap(-0.7, -0.7, 0.25, 0.25, 0.2, rng, 7));
  return out;
}

// ---------- the annex of a T: the bell tower over the crossing ----------

function belfry(rng: Rng): Primitive[] {
  const out: Primitive[] = [...floors([0, 1, 2], rng), ...angle(0, rng), ...angle(1, rng), ...wall(W, -1.5, -H - 0.12, "stub", rng), ...wall(W, H + 0.12, 1.5, "stub", rng)];
  // four faces, each in three lengths, each lost to its own height; an arch to each way that goes on
  for (const [s, h] of [[N, 2.4], [E, 3.0], [S, 2.7], [W, 3.0]]) {
    const way = s !== W, part: Primitive[] = [];
    for (const [a, b] of [[-H - 0.12, -0.5], [-0.5, 0.5], [0.5, H - 0.12]]) {
      const mid = a < -0.6 || a > 0 ? (a + b) / 2 : 0;
      part.push(...masonry(a, b, -H, THICK, torn(a, b, h - (mid ? 0.3 : 0), 0.3, rng), rng, mid ? [] : [[-0.36, 0.36, 0, way ? 1.5 : 0]]));
    }
    part.push(box("dTrimB", 1.0, 0.42, 0.1, 0, -H, 1.9));
    if (way) part.push(...arch(0, Y - 0.02, 1.12, 0.78, 0.5, 0.085));
    else part.push(...lancet(0, Y, 0.45, 0.46, 1.2));
    out.push(...turned(part, s * Q));
  }
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const h = sx > 0 && sy < 0 ? 1.5 : 2.1;
    out.push(...range(Math.round(h / COURSE)).map((j) => box(pick(rng, STONES), 0.42, 0.42, COURSE - 0.015, sx * H, sy * H, j * COURSE)), box("dTrimB", 0.5, 0.5, 0.11, sx * H, sy * H, Math.round(h / COURSE) * COURSE));
  }
  // the bell fallen in the middle, half a spire still up on one pier
  out.push(rod([-0.24, 0, 0.32], [0.24, 0.05, 0.36], 0.18, 0.3, "dVerd", 10), rod([0.23, 0.05, 0.36], [0.31, 0.06, 0.37], 0.31, 0.33, "dVerdB", 10), rod([0.311, 0.06, 0.37], [0.33, 0.063, 0.37], 0.24, 0.24, "dVoid", 10),
    ...heap(0, 0.1, 0.4, 0.35, 0.2, rng, 6), rod([-H, -H, 2.2], [-H + 0.04, -H + 0.04, 3.6], 0.3, 0.07, "dVerdB", 8), rod([-H + 0.04, -H + 0.04, 3.6], [-H + 0.04, -H + 0.04, 3.95], 0.025, 0.025, "dIron", 4), ...roots(-0.7, -H - 0.19, 2.2, rng, 2));
  return out;
}

/** The drawing of each part, on its 3x3; `at`: the row of a `Line`. */
const PARTS: Readonly<Record<string, (rng: Rng, at: number) => Primitive[]>> = {
  End: end,
  // one row of a line, drawn on the middle one
  Line: (rng, at) => [...floors([1], rng, at === 2), ...row(at, rng)],
  Turn: turn,
  Fork: fork,
};
/** The parts of what joins a ruin: the whole 3x3 each. */
const JOINED: Readonly<Record<string, Record<string, (rng: Rng) => Primitive[]>>> = { dchapel: { Head: chapel }, dapse: { Turn: chevet }, dsteeple: { Fork: belfry }, ...CLOISTER_JOINED, ...CRYPT_JOINED, ...FOUNDRY_JOINED, ...JUNCTION_JOINED, ...LAUNCH_JOINED, ...NECRO_JOINED, ...BARROWS_JOINED, ...Object.assign({}, ...camp.map((b) => b.joined)) };
const OWN: Readonly<Record<string, typeof PARTS>> = { dnave: PARTS, dcloister: CLOISTER_PARTS, dcrypt: CRYPT_PARTS, dfhall: FOUNDRY_PARTS, dfkiln: KILN_PARTS, dfshed: SHED_PARTS, djturb: TURBINE_PARTS, djvault: VAULT_PARTS, djoffice: OFFICE_PARTS, dllab: LAB_PARTS, dlcasemate: CASEMATE_PARTS, dlfield: FIELD_PARTS, dnperi: PERI_PARTS, dntomb: TOMB_PARTS, dnarch: ARCHIVE_PARTS, dbhowe: HOWE_PARTS, dblodge: LODGE_PARTS, dbhenge: HENGE_PARTS, ...Object.assign({}, ...camp.map((b) => b.own)) };
/** Every tile there is, ruin by ruin. */
export const CUT_TILES: readonly { name: string; ruin: string; kind: string; part: string; index: number }[] = Object.entries(CUT_RUINS)
  .flatMap(([ruin, r]) => [r.kind, r.head, r.bend, r.fork].flatMap((kind) => Object.keys(OWN[kind] ?? JOINED[kind]).flatMap((part) => range(part === "End" ? 3 : 9).map((index) => ({ name: `${cap(kind)}${part}${index}`, ruin, kind, part, index })))));

type Polys = ReturnType<typeof polysOf>;
const drawn = new Map<string, Polys>();
/** Of the mortar behind the blocks only the long faces show, in their joints: the rest is left out, to stay light. */
const lean = (polys: Polys): Polys => polys.filter(({ pts, role }) => {
  if (role !== "dMortar") return true;
  const span = (i: number) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));
  return span(2) > 0.05 && Math.hypot(span(0), span(1)) > 0.31;
});
/** The faces of one tile ("DnaveLine4") at turn 0, about its middle. */
export function cutTile(name: string): Polys {
  const [, first, rest, part, n] = /^(D)([a-z]+)(End|Line|Turn|Fork|Head|Cross)(\d)$/.exec(name)!, kind = first.toLowerCase() + rest;
  const i = +n, col = i % 3, at = Math.floor(i / 3), line = part === "Line";
  // a row of a line is one tile long: the middle row of a module of its own
  const id = `${kind} ${part}${line ? at : ""}`;
  if (!drawn.has(id)) drawn.set(id, lean(polysOf(OWN[kind] ? OWN[kind][part](subRng(7, `cut ${id}`), at) : JOINED[kind][part](subRng(7, `cut ${id}`)))));
  return cutPolys(drawn.get(id)!, 3, 3, col, line ? 1 : at);
}

/** The faces of a tile turned `q` quarters and set on the cell (x, y), in tiles from the corner of the picture. */
export function cutTileFaces(name: string, q = 0, x = 0, y = 0): ColoredFace[] {
  const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q];
  return cutTile(name).map(({ pts, role }, n) => {
    const z = pts.reduce((a, p) => a + p[2], 0) / pts.length, k = (0.82 + 0.18 * Math.max(0, Math.min(1, z * 1.6))) * (0.97 + ((n * 7919) % 61) / 1000);
    return { pts: pts.map(([a, b, h]): Vec3 => [a * c - b * s + x + 0.5, a * s + b * c + y + 0.5, h]), color: tone(DUNGEON_PALETTE[role] ?? "#ff00ff", k) };
  });
}

export interface CutShape {
  id: string;
  name: string;
  line: [number, number][];
  /** Its first three cells are what ends the wing. */
  head?: true;
  /** An annex in each bend and on each T. */
  annexes?: true;
}
/** `n` cells from (x, y), one step (dx, dy) at a time. */
const go = (n: number, x: number, y: number, dx: number, dy: number): [number, number][] => range(n).map((i) => [x + i * dx, y + i * dy]);
const ELL = [...go(5, 0, 0, 1, 0), ...go(4, 4, 1, 0, 1)], TEE = [...go(7, 0, 0, 1, 0), ...go(4, 3, 1, 0, 1)];
const U = [...go(5, 0, 0, 0, 1), ...go(6, 1, 4, 1, 0), ...go(5, 7, 4, 0, -1)];
/** The shapes shown for a ruin. */
export function cutShapes(ruin: string): CutShape[] {
  const r = CUT_RUINS[ruin], [head, bend, fork] = [r.head, r.bend, r.fork].map((k) => CUT_NAMES[k].toLowerCase());
  return ([
    { id: "I3", name: "Droit, 3 de long", line: go(3, 0, 0, 1, 0) },
    { id: "I7", name: "Droit, 7 de long", line: go(7, 0, 0, 1, 0) },
    { id: "L", name: "En L", line: ELL },
    { id: "T", name: "En T", line: TEE },
    { id: "head", name: `Aile finie : ${head}`, line: go(7, 0, 0, 1, 0), head: true },
    { id: "bend", name: `En L, dans l’angle : ${bend}`, line: ELL, annexes: true },
    { id: "fork", name: `En T : ${fork}`, line: TEE, annexes: true },
    { id: "all", name: `En U : ${head}, deux fois ${bend}`, line: U, head: true, annexes: true },
    ...r.cross ? [{ id: "cross", name: `En croix : ${fork}`, line: [...go(7, 0, 3, 1, 0), ...go(3, 3, 0, 0, 1), ...go(3, 3, 4, 0, 1)], annexes: true }] : [],
  ] as CutShape[]).map((s) => ({ ...s, id: `${ruin}-${s.id}` }));
}

type Spot = [number, number];
const at = ([x, y]: Spot) => `${x},${y}`;
/** The ways that go on from a cell of a line, N, E, S, W. */
const ways = (has: ReadonlySet<string>, [x, y]: Spot) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => has.has(at([x + dx, y + dy])));
const bent = ([n, e, s, w]: boolean[]) => +n + +e + +s + +w === 2 && !(n && s) && !(e && w);

/** A house on a centre line, as the game would lay it: the tiles it stands on, each with its name and turn. */
function lay(r: CutRuin, line: Spot[], head: Spot[], annexed: (p: Spot) => boolean): { x: number; y: number; name: string; turn: number }[] {
  const has = new Set(line.map(at)), heads = head.map(at);
  const cores = new Map<string, Core>(line.map((p) => {
    const w = ways(has, p), many = w.filter(Boolean).length, row = heads.indexOf(at(p));
    const tower = !annexed(p) ? undefined : many > 2 ? r.fork : bent(w) ? r.bend : undefined;
    return [at(p), { kind: row < 0 ? r.kind : r.head, unit: row < 0 ? 0 : 1, ...(row < 0 ? {} : { head: row }), ...(tower ? { tower } : {}) }];
  }));
  const tiles = shapeBodies(cores, CUT_BODIES).tiles;
  // a cross: laid as a T, its nine tiles then take those of the cross
  if (r.cross) {
    for (const [x, y] of line.filter((p) => ways(has, p).every(Boolean))) {
      const unit = tiles.get(at([x, y]))!.unit;
      for (let i = 0; i < 9; i++) tiles.set(at([x + i % 3 - 1, y + Math.floor(i / 3) - 1]), { name: `${cap(r.fork)}Cross${i}`, turn: 0, unit });
    }
  }
  return [...tiles].map(([k, t]) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y, name: t.name, turn: t.turn };
  });
}

/** A shape of a ruin laid: its tiles and all their faces. */
export function cutShape(ruin: string, shape: CutShape): { laid: { x: number; y: number; name: string; turn: number }[]; tiles: Spot[]; faces: ColoredFace[] } {
  // one tile of room all round: the line is widened to three
  const line = shape.line.map(([x, y]): Spot => [x + 1, y + 1]);
  const laid = lay(CUT_RUINS[ruin], line, shape.head ? line.slice(0, 3) : [], () => !!shape.annexes);
  return { laid, tiles: laid.map((t): Spot => [t.x, t.y]), faces: laid.flatMap((t) => cutTileFaces(t.name, t.turn, t.x, t.y)) };
}

/**
 * A ruin of the dungeon on its cells of three by three (`cells`, in cells; no crossing of four ways): the line goes
 * from middle to middle and to the edge of its ends, so that it stands on those cells and no others. Its last end has
 * the head of the wing, one joint in two has an annex. Tiles from the corner of the cell (0, 0).
 */
export function cutRuin(ruin: string, cells: readonly Spot[]): { x: number; y: number; name: string; turn: number }[] {
  const has = new Set(cells.map(at)), line: Spot[] = [], joints: string[] = [];
  let head: Spot[] = [];
  for (const cell of cells) {
    const [x, y] = [3 * cell[0] + 1, 3 * cell[1] + 1], w = ways(has, cell), many = w.filter(Boolean).length;
    line.push([x, y]);
    if (w[1]) line.push([x + 1, y], [x + 2, y]);
    if (w[2]) line.push([x, y + 1], [x, y + 2]);
    if (many === 1) {
      const d = w.indexOf(true), [dx, dy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][d];
      line.push([x + dx, y + dy]);
      head = [[x + dx, y + dy], [x, y], [x - dx, y - dy]];
    }
    if (many > 2 || bent(w)) joints.push(at([x, y]));
  }
  return lay(CUT_RUINS[ruin], line, head, (p) => joints.indexOf(at(p)) % 2 === 0);
}
