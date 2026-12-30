/**
 * The "boats" kit: the fleet, from the log raft to the rusty cargo ship. Dark worn wood (never
 * black), sails of dirty cloth, ropes, tar, then rust. One boat per piece, the bow to the east,
 * nothing under the water. The parts that move are tagged: see BOATS_MOVING in boatsMoving.ts.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { pick, subRng } from "../../../../asset/voxelEnv/params.ts";
import type { Material } from "../../model/materials.ts";
import type { ParamTree, TileShape } from "../../types.ts";
import type { BuildingArchetype, KitContext } from "../kit.ts";
import { log, rod } from "../camp/camp.ts";
import { box, clamp01, cyl, type Rng } from "../drawing/hameauOutils.ts";
import { SMOKE_PART } from "../industry/worksMoving.ts";
import { shadeHollows } from "../drawing/rustique.ts";
import { SHORE_PIECES } from "./fishing.ts";
import { BIG_BOATS, SAIL_MAIN, swaying } from "./ships.ts";
import { bench, cask, coil, cord, hatch, hull, lantern, mast, sail, type Station } from "./boatParts.ts";

export type Boat = (rng: Rng, fill: number) => Primitive[];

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

/** Age 3: the fishing boat, its small brown sail, the net over the side and baskets of fish. */
const barque: Boat = (rng) => {
  const st: Station[] = [[-0.95, 0.22, 0.14, 0.34], [-0.55, 0.4, 0.27, 0.26], [0.1, 0.44, 0.3, 0.24], [0.65, 0.32, 0.2, 0.29], [1.08, 0.02, 0.01, 0.42]];
  const out: Primitive[] = [...hull(st, ["tar", "woodB", "wood", "woodB"], "cut", "deck", 0.08), ...mast(0.18, 0.16, 1.45, 0.032)];
  out.push(...swaying(SAIL_MAIN, sail(0.22, 0.55, 1.34, 0.82, 0.16, 0.6)), cord([0.18, 0, 1.43], [1.05, 0, 0.42]), cord([0.18, 0, 1.43], [-0.92, 0, 0.36]));
  // the net heaped over the side, its cork floats
  for (let i = 0; i < 9; i++) {
    const x = -0.62 + i * 0.07;
    out.push(cord([x, 0.28, 0.24], [x + 0.11, 0.5 + rng() * 0.05, 0.03], 0.006, "net"), cord([x + 0.11, 0.28, 0.24], [x, 0.5 + rng() * 0.05, 0.03], 0.006, "net"));
    if (i % 2) out.push(box("cork", 0.04, 0.04, 0.035, x + 0.05, 0.52, 0.02));
  }
  for (const [x, y] of [[-0.3, -0.14], [-0.52, 0.08]]) {
    out.push(cyl("basket", 0.09, 0.11, x, y, 0.19, 9, 0.12));
    for (let i = 0; i < 4; i++) out.push(box("fish", 0.11, 0.032, 0.028, x + (rng() - 0.5) * 0.08, y + (rng() - 0.5) * 0.08, 0.295, rng() * 3.1));
  }
  return [...out, ...coil(0.55, 0.05, 0.22), ...hatch(0.55, -0.02, 0.17, 0.26, 0.24), ...bench(-0.68, -0.1, 0.19, 1.57), ...cask(0.3, -0.26, 0.17, 0.06, 0.13), ...lantern(-0.84, 0, 0.3)];
};

export const BOAT_PIECES: Record<string, Boat> = { radeau, pirogue, barque_peche: barque, ...BIG_BOATS, ...SHORE_PIECES };

/** The colours of the fleet: mid brown wood, grey dirty cloth, tar, then iron and rust. */
const PALETTE: Record<string, string> = {
  log: "#a07c52", logB: "#8c6842", logCut: "#c9a271", cut: "#a8804f", wood: "#8c6640", woodB: "#795636", spar: "#846444", plank: "#9a744a", plankB: "#85603c",
  deck: "#94764f", hollow: "#5f4630", tar: "#55422f", tarB: "#4b3b2c", rope: "#c2a878", seam: "#7a6850", net: "#8d8468", cork: "#a8704a", basket: "#a2824e", fish: "#9fadb0",
  sail: "#d8caa9", sailB: "#c8b894", sailC: "#dfd2b4", patch: "#8d5440", hideSack: "#937759", canvas: "#8b8566", canvasB: "#7a755a",
  box1: "#6e4a3e", box2: "#4d5756", box3: "#7a5a43", box4: "#827e72", stone: "#8b877d", stoneB: "#77736a", iron: "#50535a", ironB: "#40434a", lamp: "#ffc766", red: "#8e4332", rust: "#8f5a3a", rustB: "#77462f", hullPaint: "#59605e", hullPaintB: "#4c5353",
  white: "#bcb6a6", glass: "#5f8480", brass: "#b7914a", funnel: "#474440", smoke: "#9a948c", crate: "#a98a58", coal: "#3b3835", sack: "#c3ae86",
};

const of = (material: Material, roles: string): Record<string, Material> => Object.fromEntries(roles.split(" ").map((r) => [r, material]));
const MATERIALS: Record<string, Material> = {
  ...of("bark", "log logB"), ...of("wood", "logCut cut basket plank plankB deck hollow crate"), ...of("stripped", "spar"),
  ...of("twine", "rope net seam"), ...of("hide", "sail sailB sailC patch hideSack canvas canvasB sack"), ...of("lit", "lamp"), ...of("plain", "wood woodB tar tarB box1 box2 box3 box4"),
  ...of("metal", "iron ironB red rust rustB hullPaint hullPaintB funnel white brass"), ...of("rock", "coal"), ...of("plain", "cork fish glass smoke"),
};

export const boats: BuildingArchetype = {
  id: "boats",
  label: "Boats: the fleet on the water",
  defaults: { piece: "radeau", shade: { faceJitter: 0.02, heightAO: 0.12 } },
  palette: PALETTE,
  materials: MATERIALS,
  generate(params: ParamTree, _shape: TileShape, ctx: KitContext): Primitive[] {
    const make = BOAT_PIECES[String(params.piece)] ?? radeau;
    const fill = clamp01(pick(params.fill, subRng(ctx.seed, "fill"), 100) / 100);
    // no mirrored variant: a boat is seen turning, both its sides show anyway
    const made = make(subRng(ctx.seed, String(params.piece)), fill), skins = made.filter((q) => q.shape === "hull");
    // drawn puffs are tagged: the page draws living smoke at the funnel instead
    const rest = made.filter((q) => q.shape !== "hull").map((q) => q.role === "smoke" ? { ...q, part: SMOKE_PART } : q);
    return [...shadeHollows(rest, 0.35), ...skins];
  },
};
