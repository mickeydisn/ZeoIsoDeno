/**
 * Drawings that exist already, brought into the growing quarters as models cut in tiles (researchTools.ts): the building
 * placed on its own (placeableData.ts) is taken as it is, with its kit, its params and its colours. A role keeps the
 * name of its drawing before it (`mine_fer.log`), so that two drawings never share a colour by chance. Pure.
 */
import { PLACEABLE_DATA } from "../placeable/placeableData.ts";
import type { TileShape } from "../types.ts";
import { age1 } from "./age1.ts";
import { ages } from "./ages.ts";
import { boats } from "./boats.ts";
import { bourg } from "./bourg.ts";
import { industry } from "./industry.ts";
import { paris } from "./paris.ts";
import { railway } from "./railway.ts";
import { signal } from "./signal.ts";
import { town } from "./town.ts";
import { hameau } from "./hameau.ts";
import { grown } from "./hameauOutils.ts";
import type { BuildingArchetype, KitContext } from "./kit.ts";
import { box, type Model, type Primitive } from "./researchTools.ts";
import { totemKit } from "./totem.ts";

/** The archetypes a drawing may come from: add yours here. */
const FROM: Readonly<Record<string, BuildingArchetype>> = { hameau, age1, totem: totemKit, ages, boats, bourg, industry, paris, railway, signal, town };
/**
 * A kind of a quarter: the building it is drawn as, its tiles each way (the footprint of the building, `deep` when it is
 * not square) and the free tiles kept all round it (a monument).
 */
const PLACED: Readonly<Record<string, readonly [building: string, side: number, deep?: number, around?: number]>> = {
  totem: ["totem_square", 5],
  quarry: ["poste_pierres", 3],
  ironmine: ["mine_fer", 3],
  coalmine: ["mine_charbon", 3],
  claypit: ["glaisiere", 3],
  coppermine: ["mine_cuivre", 3],
  // the monuments, a free tile all round
  hall: ["grande_halle", 4, 4, 1],
  belfry: ["beffroi", 3, 3, 1],
  observatory: ["observatoire", 3, 3, 1],
  lighthouse: ["phare", 3, 3, 1],
  antenna: ["antenne", 4, 4, 1],
  watchtower: ["tour_guet", 2],
  // the camp, the farm and the works
  fisher: ["cabane_peche", 3],
  fishing_quay: ["bourgade_quay", 2],
  resintap: ["resinier", 2],
  grainpicker: ["cueilleur_ble", 2],
  shipyard: ["chantier_naval", 3],
  cart4: ["caleche", 2],
  pen_fence: ["bourgade_fence", 1],
  well3: ["bourgade_well", 1],
  barn4: ["entrepot", 4],
  dairy: ["fromagerie", 3],
  orchard: ["verger", 3],
  pump5: ["machine_vapeur", 3],
  belt6: ["bras_mecanique", 1],
  waterwheel: ["roue_eau", 2, 3],
  greatforge: ["grande_forge", 4],
  powerplant: ["centrale", 4],
  // the home and the store of age 5
  kiosk: ["kiosque", 1],
  postercolumn: ["colonne_affiches", 1],
  cafetables: ["cafe_terrasse", 1],
  port: ["port", 4],
  caravanserai: ["caravanserail", 4],
  viaduct: ["viaduc", 5],
  station: ["gare", 4],
};

/** A drawing made bigger, to stand on more tiles than its building: the quarry is as large as the other mines. */
const BIGGER: Readonly<Record<string, number>> = { poste_pierres: 1.45 };

/** Colours a drawing changes when it stands among the pieces of a quarter. */
const RECOLOURED: Readonly<Record<string, Record<string, string>>> = {
  // its square alone is near black: the trodden earth of the elders' circle
  totem_square: { earthDark: "#7d5f42", earthDarkB: "#8d6e4d" },
};

export const PLACED_PALETTE: Record<string, string> = { forecourt: "#a89c88" };
export const PLACED_MATERIALS: NonNullable<BuildingArchetype["materials"]> = {};

/** The roles of a building as the models here name them, their colours and materials kept. */
export function colours(building: string): (prims: Primitive[]) => Primitive[] {
  const layer = PLACEABLE_DATA.looks[building].layers.H, kit = PLACEABLE_DATA.kits[layer.kit!], from = FROM[kit.archetype];
  const all = { ...from.palette, ...kit.palette, ...layer.palette, ...RECOLOURED[building] } as Record<string, string | readonly string[]>;
  for (const [role, c] of Object.entries(all)) PLACED_PALETTE[`${building}.${role}`] = typeof c === "string" ? c : c[0];
  for (const [role, m] of Object.entries(from.materials ?? {})) PLACED_MATERIALS[`${building}.${role}`] = m;
  return (prims) => prims.map((p) => ({ ...p, role: `${building}.${p.role}` }) as Primitive);
}

/** The free ring about a monument, flagged tile by tile: every tile of the model draws something. */
const forecourt = (w: number, d: number): Primitive[] =>
  Array.from({ length: w * d }, (_, i) => [i % w, Math.floor(i / w)]).filter(([x, y]) => x === 0 || y === 0 || x === w - 1 || y === d - 1)
    .map(([x, y]) => box("forecourt", 0.86, 0.86, 0.02, x - (w - 1) / 2, y - (d - 1) / 2, 0));

function placed(building: string, side: number, deep = side, around = 0): Model {
  const layer = PLACEABLE_DATA.looks[building].layers.H, kit = PLACEABLE_DATA.kits[layer.kit!], from = FROM[kit.archetype], named = colours(building);
  const shape = { layer: "H", sides: ["out", "out", "out", "out"], notches: [] } as unknown as TileShape;
  const bigger = BIGGER[building] ?? 1, own = () => grown(named(from.generate({ ...from.defaults, ...kit.params, fill: 100 }, shape, { seed: 0, envModels: {} } as KitContext)), bigger);
  const w = side + 2 * around, d = deep + 2 * around, draw = () => around ? [...forecourt(w, d), ...own()] : own();
  return { w, d, parts: { a: draw } };
}

export const PLACED_MODELS: Record<string, Model> = Object.fromEntries(Object.entries(PLACED).map(([kind, [building, side, deep, around]]) => [kind, placed(building, side, deep, around)]));
