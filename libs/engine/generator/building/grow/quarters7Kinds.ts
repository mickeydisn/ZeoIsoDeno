/**
 * What the quarters of age 7 may grow (voxelBuilding/kits/quarters7.ts): the works, the homes, the storage and the
 * place of the rocket. The kinds have the names of the blocks in the rules; `alias` says only those that have several drawings,
 * or a name of several words. Laid out by research.ts. Pure.
 */
import { type Family, familyWith, type SiteKind, type TowerHost } from "./researchKinds.ts";

type Kinds = Readonly<Record<string, SiteKind>>;
const hall = (tall: number, gives: string): SiteKind => ({ age: 7, w: 3, d: 3, tall, how: "hall", gives, plain: 1 });
/** The end of a wing of a hall, `d` rows long. */
const head = (d: number, tall: number, roof: string, gives = "work"): SiteKind => ({ age: 7, w: 3, d, tall, how: "hall", roof, head: d, gives });
/** The bend or the crossing of a hall, drawn whole from the ground up. */
const tower = (only: "Turn" | "Fork", tall: number, roof: string, gives: string): SiteKind => ({ ...hall(tall, gives), roof, only, tower: { [roof]: { at: 0 } } satisfies Record<string, TowerHost> });
/** The way through a house of this roof. */
const passage = (tall: number, roof: string, gives: string): SiteKind => ({ ...hall(tall, gives), roof, between: true });
const apart = (w: number, d: number, tall: number, gives: string): SiteKind => ({ age: 7, w, d, tall, gives });

const thing: SiteKind = { age: 7, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" };

export const CRAFT7_KINDS: Kinds = {
  hall7: hall(7, "hall"),
  // a clean room: a house of its own
  circuitfab: hall(8, "work"),
  gate7: { ...hall(7, "hall"), roof: "hall7", between: true },
  alloyfurnace: tower("Turn", 9, "hall7", "work"),
  arms7: tower("Fork", 7, "hall7", "boost"),
  engineworks: head(5, 4, "hall7"),
  hullworks: { ...head(5, 4, "hall7"), side: true },
  plasticworks: head(4, 4, "hall7"),
  rationplant: head(4, 4, "hall7"),
  // what burns, freezes or wants the sky: away from the halls
  refinery: apart(4, 4, 6, "work"),
  fuelplant: apart(4, 4, 5.5, "work"),
  solarfarm: apart(4, 4, 3.5, "boost"),
  canteen7: apart(2, 2, 1.5, "seats"),
  thing7: thing,
};
export const HOME7_KINDS: Kinds = {
  // the three residences: the sail and the nacelle are both the clear tower, the canopy is the garden tower
  tower: hall(11, "beds"),
  pod7: hall(8, "beds"),
  leaf7: hall(9, "beds"),
  court7: passage(5, "leaf7", "garden"),
  greens7: tower("Turn", 9, "leaf7", "boost"),
  shuttle7: head(5, 4, "pod7", "link"),
  pool7: head(4, 4, "tower", "seats"),
  thing7: thing,
};
export const STORE7_KINDS: Kinds = {
  hangar7: hall(5, "room"),
  port7: passage(6, "hangar7", "room"),
  sphere7: hall(5, "room"),
  hive7: hall(7, "room"),
  // a port holds one group of goods: what comes with it has a drawing on each of the three bodies
  robothub: head(4, 5, "hive7", "porters"),
  robotbay7: head(4, 5, "hangar7", "porters"),
  robottank7: head(4, 5, "sphere7", "porters"),
  lounge7: { ...hall(7, "seats"), roof: "hangar7", only: "Turn", tower: { hangar7: { at: 0 }, sphere7: { at: 0 }, hive7: { at: 0 } } },
  airport: apart(6, 6, 6, "link"),
  apron7: apart(4, 4, 1, "seats"),
  thing7: thing,
};
export const RESEARCH7_KINDS: Kinds = {
  study7: hall(6, "place"),
  arch7: passage(7, "study7", "place"),
  chiplab: hall(6, "study"),
  memory7: hall(6, "archive"),
  radar7: tower("Turn", 8, "study7", "boost"),
  control7: head(4, 4, "study7", "study"),
  gym7: head(5, 3, "study7", "seats"),
  garden7: apart(3, 3, 2, "garden"),
  launchpad: apart(6, 6, 9, "boost"),
  // the pieces of the rocket: each one stands on the pad, over the one before
  ...Object.fromEntries(["engines7", "body7", "cabin7", "tanks7"].map((k) => [k, { ...apart(3, 3, 9, "boost"), onto: { kind: "launchpad", at: [1, 1] } } satisfies SiteKind])),
  thing7: thing,
};
const manners: Family["manners"] = { trees: 0.5, winding: true, everyDoor: true, lean: 26, network: 4 };
export const CRAFTS7: Family = familyWith(CRAFT7_KINDS, { 7: "loop7" }, manners);
export const HOMES7: Family = { ...familyWith(HOME7_KINDS, { 7: "lawn7" }, { ...manners, trees: 0.7 }), alias: { tower: ["tower", "pod7"], garden_tower7: "leaf7" } };
/** No order asks for its court: it names the family (siteFamilies.ts). */
export const STORES7: Family = { ...familyWith(STORE7_KINDS, { 7: "quay7" }, { ...manners, trees: 0.3 }), alias: { hangar7: ["hangar7", "hangar7", "port7"], robothub: ["robothub", "robotbay7", "robottank7"] } };
export const LORE7: Family = {
  ...familyWith(RESEARCH7_KINDS, { 7: "esplanade7" }, manners),
  alias: { study7: ["study7", "study7", "arch7"], rocket_engines: "engines7", rocket_hull: "body7", rocket_cabin: "cabin7", rocket_tanks: "tanks7" },
};
