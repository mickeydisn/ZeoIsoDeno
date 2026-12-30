/**
 * The moving parts of the worked buildings and their pivots (see MOVING in hameau.ts).
 * Apart from the drawings, so that the tables of moving parts import no drawing.
 */
import type { Vec3 } from "../../../../asset/voxelEnv/types.ts";
import type { Moving, Mover } from "../village/hameau.ts";

/** The tags of a building's moving parts: the one that turns, the one that rocks, and the glow that goes dark when it stops. */
export const TURN = 1, ROCK = 2, GLOW = 91;

export const WHEEL: Vec3 = [-0.8, 0.78, 0.76], SASH: Vec3 = [0.3, 0.62, 1.66], BELLOWS: Vec3 = [0.74, -0.2, 0.52];
export const FLY: Vec3 = [0.66, 0.86, 0.86], CROSS: Vec3 = [-0.22, 1.08, 0.52], TURBINE: Vec3 = [0.55, 1.12, 0.92];

export const HEADGEAR: Vec3 = [0, 0.3, 1.45], PIT_WHEEL: Vec3 = [0.42, -0.3, 1.95], TREAD: Vec3 = [0.5, 0.1, 0.58], KILN_BELLOWS: Vec3 = [0.28, -0.3, 0.4];
export const DRUM: Vec3 = [-0.02, -0.2, 0.68];
export const BEAM: Vec3 = [-0.1, 0.14, 1.45], CRANK: Vec3 = [-0.95, 0.32, 0.62], PUMP: Vec3 = [0.55, 0.45, 0.52];

export const LADLE: Vec3 = [-0.36, 0.06, 1.42], SAW: Vec3 = [0.3, 0.2, 0.52], COIL: Vec3 = [0.25, 0.3, 0];
export const GEAR_A: Vec3 = [-0.42, 0.32, 0.82], GEAR_B: Vec3 = [0.56, 0.32, 0.62], HOIST: Vec3 = [0.3, 0.05, 1.45], TABLE: Vec3 = [-0.5, 0.3, 0];
export const REEL: Vec3 = [0.58, 0.28, 0.72], FAN: Vec3 = [0.62, -0.82, 1.17], ARM: Vec3 = [0.88, -0.02, 0.62], MIXER: Vec3 = [-0.62, 0.14, 0];

export const CRUCIBLE: Vec3 = [-0.05, 0.1, 0.92], HULL: Vec3 = [0.02, -0.2, 0.94], TROLLEY: Vec3 = [0.35, -0.2, 2.12];
export const TRACKER: Vec3 = [0, -0.35, 1.25], FUEL_FAN: Vec3 = [0.72, -0.2, 1.3];

export const DERRICK: Vec3 = [0.55, -0.1, 1.45], MILL_STONES: Vec3 = [0.45, 0.28, 0.62], TURNTABLE: Vec3 = [0, 0.12, 0];
export const LATHE: Vec3 = [0.9, 0.3, 0.78], WAGON_HOOK: Vec3 = [-0.48, -0.42, 1.74];

export const CRYSTALS: Vec3 = [-0.12, -0.15, 0], ARMATURE: Vec3 = [0, 0.18, 1.3];
export const ROTOR: Vec3 = [0, -0.05, 1.02], STIRRER: Vec3 = [-0.4, -0.1, 0.82];

const glow: Mover = { part: GLOW, pivot: [0, 0, 0], axis: [0, 0, 1], speed: 0, lamp: true };

export const FORGED_HAND_MOVING: Record<string, Moving> = {
  charpentier: { parts: [{ part: TURN, pivot: WHEEL, axis: [0, 1, 0], speed: 1.6 }, { part: ROCK, pivot: SASH, axis: [0, 1, 0], speed: 3.2, swing: 0.09 }, glow] },
  mine_fer: { parts: [{ part: TURN, pivot: HEADGEAR, axis: [0, 1, 0], speed: 1.8 }, glow] },
  mine_cuivre: { parts: [{ part: TURN, pivot: HEADGEAR, axis: [0, 1, 0], speed: 1.8 }, glow] },
  mine_charbon: { parts: [{ part: TURN, pivot: PIT_WHEEL, axis: [0, 1, 0], speed: 2.2 }, glow] },
  poste_pierres: { parts: [{ part: TURN, pivot: TREAD, axis: [0, 1, 0], speed: 0.8 }, glow] },
  bas_fourneau: { parts: [{ part: ROCK, pivot: KILN_BELLOWS, axis: [0, 1, 0], speed: 2.4, swing: 0.14 }, glow] },
  bas_fourneau_cuivre: { parts: [{ part: ROCK, pivot: KILN_BELLOWS, axis: [0, 1, 0], speed: 2.4, swing: 0.14 }, glow] },
  four_briques: { parts: [glow] },
  forge: { parts: [{ part: ROCK, pivot: BELLOWS, axis: [0, 1, 0], speed: 2.2, swing: 0.13 }, glow] },
};

export const FORGED_MACHINE_MOVING: Record<string, Moving> = {
  machine_vapeur: { parts: [{ part: TURN, pivot: FLY, axis: [0, 1, 0], speed: 2 }, { part: ROCK, pivot: CROSS, axis: [0, 1, 0], speed: 2, swing: 0.11 }, glow] },
  centrale: { parts: [{ part: TURN, pivot: TURBINE, axis: [0, 1, 0], speed: 3 }, glow] },
  fonderie_vapeur: { parts: [{ part: ROCK, pivot: LADLE, axis: [0, 1, 0], speed: 1.3, swing: 0.2 }, glow] },
  scierie_vapeur: { parts: [{ part: TURN, pivot: SAW, axis: [0, 1, 0], speed: 6 }, glow] },
  tuyauterie: { parts: [{ part: TURN, pivot: COIL, axis: [0, 0, 1], speed: 1.4 }, glow] },
  // two gears in mesh turn against each other, the small one faster
  taillerie_engrenages: { parts: [{ part: TURN, pivot: GEAR_A, axis: [0, 1, 0], speed: 0.9 }, { part: ROCK, pivot: GEAR_B, axis: [0, 1, 0], speed: -1.4 }, glow] },
  atelier_machines: { parts: [{ part: TURN, pivot: TABLE, axis: [0, 0, 1], speed: 0.7 }, { part: ROCK, pivot: HOIST, axis: [0, 1, 0], speed: 1.8, swing: 0.16 }, glow] },
  trefilerie: { parts: [{ part: TURN, pivot: REEL, axis: [0, 1, 0], speed: 2.6 }, glow] },
  usine_circuits: { parts: [{ part: TURN, pivot: FAN, axis: [0, 0, 1], speed: 5 }, { part: ROCK, pivot: ARM, axis: [0, 0, 1], speed: 2.6, swing: 0.3 }, glow] },
  plasturgie: { parts: [{ part: TURN, pivot: MIXER, axis: [0, 0, 1], speed: 2.2 }, glow] },
  // the pump nods: its beam swings to and fro, the crank goes round
  puits_petrole: { parts: [{ part: ROCK, pivot: BEAM, axis: [0, 1, 0], speed: 1.6, swing: 0.16 }, { part: TURN, pivot: CRANK, axis: [0, 1, 0], speed: 1.6 }, glow] },
  raffinerie: { parts: [{ part: TURN, pivot: PUMP, axis: [0, 1, 0], speed: 2.4 }, glow] },
  // the drum turns about its own length
  four_chaux: { parts: [{ part: TURN, pivot: DRUM, axis: [1, 0, 0], speed: 1.2 }, glow] },
  // age 7
  chantier_traverses: { parts: [{ part: TURN, pivot: DERRICK, axis: [0, 0, 1], speed: 0.6 }, glow] },
  moulin_vapeur: { parts: [{ part: TURN, pivot: MILL_STONES, axis: [0, 0, 1], speed: 1.5 }, glow] },
  atelier_locomotives: { parts: [{ part: TURN, pivot: TURNTABLE, axis: [0, 0, 1], speed: 0.45 }, glow] },
  wagonnerie: { parts: [{ part: TURN, pivot: LATHE, axis: [0, 1, 0], speed: 2.4 }, { part: ROCK, pivot: WAGON_HOOK, axis: [1, 0, 0], speed: 1.3, swing: 0.09 }, glow] },
  // age 8
  serre_cristaux: { parts: [{ part: TURN, pivot: CRYSTALS, axis: [0, 0, 1], speed: 0.5 }, glow] },
  aimanterie: { parts: [{ part: ROCK, pivot: ARMATURE, axis: [1, 0, 0], speed: 3, swing: 0.1 }, glow] },
  atelier_dynamos: { parts: [{ part: TURN, pivot: ROTOR, axis: [1, 0, 0], speed: 2.2 }, glow] },
  fabrique_batteries: { parts: [{ part: TURN, pivot: STIRRER, axis: [0, 0, 1], speed: 1.6 }, glow] },
  // age 9
  four_alliages: { parts: [{ part: ROCK, pivot: CRUCIBLE, axis: [1, 0, 0], speed: 1.1, swing: 0.16 }, glow] },
  atelier_coques: { parts: [{ part: TURN, pivot: HULL, axis: [1, 0, 0], speed: 0.6 }, { part: ROCK, pivot: TROLLEY, axis: [0, 1, 0], speed: 1.7, swing: 0.5 }, glow] },
  champ_solaire: { parts: [{ part: TURN, pivot: TRACKER, axis: [0, 0, 1], speed: 0.35 }, glow] },
  usine_carburant: { parts: [{ part: TURN, pivot: FUEL_FAN, axis: [0, 0, 1], speed: 5 }, glow] },
};

export const CHEESE: Vec3 = [0.35, 0.15, 0.6], PRESS: Vec3 = [0.1, 0.05, 1.4], GLOBE: Vec3 = [0.75, 0.1, 0.95], COMPASS: Vec3 = [0.2, 0.12, 0.27];
export const PULLEY: Vec3 = [0.35, -0.15, 1.35], CRATE_SAW: Vec3 = [-0.55, 0.3, 0.45], SEALER: Vec3 = [0.4, 0.2, 0.92];
const UP: Vec3 = [0, 0, 1], SOUTH: Vec3 = [0, 1, 0];
const spin = (pivot: Vec3, axis: Vec3, speed: number): Moving => ({ parts: [{ part: TURN, pivot, axis, speed }, glow] });
const rock_ = (pivot: Vec3, axis: Vec3, speed: number, swing: number): Moving => ({ parts: [{ part: ROCK, pivot, axis, speed, swing }, glow] });

/** The moving tool of each later worked building (craft houses first). */
export const FORGED_SHOP_MOVING: Record<string, Moving> = {
  fromagerie: spin(CHEESE, UP, 1.1), verger: spin(PRESS, UP, 0.7), cartographe: spin(GLOBE, UP, 0.5), boussolier: rock_(COMPASS, UP, 1.2, 0.5),
  poulieur: spin(PULLEY, SOUTH, 1.3), caisserie: spin(CRATE_SAW, UP, 5), conserverie_gres: rock_(SEALER, SOUTH, 2, 0.12),
};

export const CAN_TABLE: Vec3 = [0.3, 0.18, 0.5], ROLLER: Vec3 = [-0.55, 0.3, 0.66], STAMP: Vec3 = [0.68, 0.1, 1.05];
export const TUNER: Vec3 = [0.35, 0.3, 0.55], STUDIO_A: Vec3 = [-0.65, 0.05, 0.42], STUDIO_B: Vec3 = [0.4, 0.05, 0.42];

Object.assign(FORGED_SHOP_MOVING, {
  conserverie: spin(CAN_TABLE, UP, 0.9), ferblanterie: { parts: [{ part: TURN, pivot: ROLLER, axis: [1, 0, 0], speed: 2 }, { part: ROCK, pivot: STAMP, axis: SOUTH, speed: 3, swing: 0.06 }, glow] },
  laboratoire_radio: rock_(TUNER, UP, 0.9, 1.1),
  studio: { parts: [{ part: TURN, pivot: STUDIO_A, axis: UP, speed: 2 }, { part: ROCK, pivot: STUDIO_B, axis: UP, speed: 2 }, glow] },
});

export const HARBOR_WHEEL: Vec3 = [1.05, -0.65, 0.85], WATER_ARM: Vec3 = [1.55, 0.2, 1.35], WELL: Vec3 = [0.05, 0.2, 1.15];
export const ROBOT_ARM: Vec3 = [0.9, -0.35, 1.15], COOLER: Vec3 = [0.65, -0.3, 0.9], PROP: Vec3 = [-0.4, 0.5, 0.75], PACKER: Vec3 = [0.3, 0.25, 0.55];

Object.assign(FORGED_SHOP_MOVING, {
  gare: rock_(WATER_ARM, UP, 0.5, 0.7), port: spin(HARBOR_WHEEL, SOUTH, 0.8), caravanserail: spin(WELL, SOUTH, 1),
  base_robots: { parts: [{ part: TURN, pivot: ROBOT_ARM, axis: UP, speed: 0.6 }, glow] }, centre_calcul: spin(COOLER, UP, 4), atelier_moteurs: spin(PROP, SOUTH, 6),
  usine_rations: { parts: [{ part: TURN, pivot: PACKER, axis: UP, speed: 0.9 }, { part: ROCK, pivot: [-0.85, 0.3, 0.55], axis: SOUTH, speed: 2, swing: 0.5 }, glow] },
});

export const KEY: Vec3 = [-0.1, 0.28, 0.5], INK: Vec3 = [-0.25, -0.1, 0], BULBS: Vec3 = [0.3, 0.3, 0.55], RADAR: Vec3 = [1.4, -1.55, 1.9];

Object.assign(FORGED_SHOP_MOVING, {
  bureau_depeches: rock_(KEY, SOUTH, 5, 0.12), fabrique_encre: spin(INK, UP, 1.4), lamperie: spin(BULBS, UP, 0.8), aeroport: spin(RADAR, UP, 1.6),
});
