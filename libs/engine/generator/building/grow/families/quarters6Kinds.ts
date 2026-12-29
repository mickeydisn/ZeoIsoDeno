/**
 * What the four quarters of the electric city may grow (voxelBuilding/kits/quarters.ts): the works and the homes of age
 * 6, and the two that open at age 5 and go on through age 6, the research and the storage. Each piece is made from its
 * single building of the rules (`from`); `opens` is the age it is learnt at. A hall goes on only with its own kind;
 * what works with a hall leans on it by one passage (`joint`); the others are reached by a way. Laid out by research.ts. Pure.
 */
import type { Joint } from "../research/bodies.ts";
import { CRAFTS5_KINDS } from "./crafts5Kinds.ts";
import { HOMES5_KINDS } from "./homes5Kinds.ts";
import { type Family, familyWith, RESEARCH_KINDS, type SiteKind, type TowerHost } from "./researchKinds.ts";

export interface QuarterKind extends SiteKind {
  /** The age it is learnt at: the quarters of research and storage hold pieces of two ages. */
  opens: 5 | 6;
  /** The single buildings it is made from. */
  from?: string;
}
type Kinds = Readonly<Record<string, QuarterKind>>;
/** An end of a house two tiles wide (slim.ts), two by two when new; `roof`, who may share it. */
const slim = (age: number, opens: 5 | 6, tall: number, roof: string, from: string): QuarterKind => ({ age, opens, w: 2, d: 2, tall, how: "slim", roof, gives: "room", from });
const hall = (age: number, opens: 5 | 6, tall: number, gives: string, from?: string, plain?: 1 | 2): QuarterKind => ({ age, opens, w: 3, d: 3, tall, how: "hall", ...(plain ? { plain } : {}), gives, from });
/** The way through halls of the kind `roof`. */
const gate = (age: number, opens: 5 | 6, tall: number, roof: string, gives: string): QuarterKind => ({ ...hall(age, opens, tall, gives), roof, between: true });
/** The end of a wing of a hall of the kind `roof`, `d` rows long. */
const head = (age: number, opens: 5 | 6, d: number, tall: number, roof: string, gives: string, from?: string): QuarterKind => ({ age, opens, w: 3, d, tall, how: "hall", roof, head: d, gives, from });
/** The end of a wing that rather leaves from the side of a hall: a T. */
const wing = (...of: Parameters<typeof head>): QuarterKind => ({ ...head(...of), side: true });
/** The bend (`Turn`) or the crossing (`Fork`) of a hall. */
const tower = (age: number, opens: 5 | 6, only: Joint, tall: number, roof: string, on: Readonly<Record<string, TowerHost>>, gives: string, from?: string): QuarterKind => ({ ...hall(age, opens, tall, gives, from), roof, tower: on, only });
/** The podiums of the residence, for what stands on them. */
const PODIUMS = { ring6: { at: 3, flat: 2.14 }, wave6: { at: 3, flat: 2.14 }, prow6: { at: 3, flat: 2.14 } } satisfies Readonly<Record<string, TowerHost>>;
const apart = (age: number, opens: 5 | 6, w: number, d: number, tall: number, gives: string, from?: string): QuarterKind => ({ age, opens, w, d, tall, gives, from });
const thing = (age: number, opens: 5 | 6, tall = 1): QuarterKind => ({ age, opens, w: 1, d: 1, tall, how: "thing", gives: "thing" });

export const CRAFT6_KINDS: Kinds = {
  hall6: hall(6, 6, 6, "hall", undefined, 2),
  // the assembly hangar: two to three times as high as the hall
  hangar6: hall(6, 6, 6.5, "hall", "locoworks, wagonworks", 2),
  gate6: gate(6, 6, 5.5, "hall6", "hall"),
  // metal, rails and current: they take from the halls
  loco6: head(6, 6, 7, 2.5, "hangar6", "work", "locoworks"),
  wagon6: head(6, 6, 5, 3, "hangar6", "work", "wagonworks"),
  dynamo6: head(6, 6, 5, 2.5, "hall6", "work", "dynamoworks"),
  wire6: head(6, 6, 4, 5.5, "hall6", "work", "wiremill"),
  can6: head(6, 6, 4, 5, "hall6", "work", "canworks"),
  magnet6: tower(6, 6, "Turn", 3, "hall6", { hall6: { at: 3, flat: 2.6 } }, "work", "magnetworks"),
  bulb6: tower(6, 6, "Fork", 3.5, "hall6", { hall6: { at: 3, flat: 2.2 } }, "work", "bulbworks"),
  battery6: head(6, 6, 3, 5, "hall6", "work", "batteryworks"),
  // food, ink and crystals at the end of a wing too; tar, silos and steam away from the halls
  mill6: head(6, 6, 4, 6, "hall6", "work", "steammill"),
  cannery6: head(6, 6, 4, 5.5, "hall6", "work", "cannery"),
  sleeper6: apart(6, 6, 4, 3, 5, "work", "sleeperyard"),
  crystal6: wing(6, 6, 3, 3, "hall6", "work", "crystalgrower"),
  ink6: wing(6, 6, 3, 3.5, "hall6", "work", "inkmaker"),
  silos6: apart(6, 6, 4, 3, 5.5, "work", "steammill"),
  cool6: apart(6, 6, 4, 4, 6.5, "work", "powerplant"),
  powerplant: apart(6, 6, 4, 4, 5, "boost"),
  // the yard
  power6: apart(6, 6, 2, 2, 2, "thing", "powerplant, pole"),
  canteen6: apart(6, 6, 2, 2, 2, "seats"),
  signal6: apart(6, 6, 2, 2, 3, "thing", "station"),
  thing6: thing(6, 6, 1.5),
};
export const HOME6_KINDS: Kinds = {
  ring6: hall(6, 6, 6, "beds"),
  wave6: hall(6, 6, 5.5, "beds"),
  prow6: hall(6, 6, 9, "beds"),
  gate6: gate(6, 6, 5, "ring6", "beds"),
  lift6: tower(6, 6, "Turn", 6, "ring6", PODIUMS, "link"),
  winter6: wing(6, 6, 3, 2, "ring6", "garden", "crystalgrower"),
  bistro6: tower(6, 6, "Fork", 2.5, "ring6", PODIUMS, "seats"),
  // apart
  pods6: apart(6, 6, 4, 4, 6.5, "beds", "antenna"),
  spire6: apart(6, 6, 3, 3, 8, "beds", "bulbworks"),
  twin6: apart(6, 6, 4, 3, 9, "beds"),
  hive6: apart(6, 6, 4, 4, 5, "beds"),
  bubble6: apart(6, 6, 3, 3, 1.5, "beds"),
  tram6: head(6, 6, 4, 4, "ring6", "link", "station"),
  // the gardens
  garden6: apart(6, 6, 2, 2, 1.5, "garden"),
  play6: apart(6, 6, 2, 2, 2, "garden"),
  cinema6: apart(6, 6, 2, 2, 1.5, "seats"),
  thing6: thing(6, 6, 1.5),
};
export const RESEARCH5_KINDS: Kinds = {
  // age 5: machines, maps and light
  study5: hall(5, 5, 2.6, "place", "drawingoffice"),
  gate5: gate(5, 5, 6, "study5", "place"),
  calc5: head(5, 5, 4, 3, "study5", "study", "gearworks, toolroom"),
  press5: head(5, 5, 3, 2.5, "study5", "place", "cartographer"),
  plans5: apart(5, 5, 4, 4, 4, "archive", "drawingoffice, cartographer"),
  light5: apart(5, 5, 3, 3, 5, "study", "lighthouse"),
  basin5: head(5, 5, 4, 1.5, "study5", "study", "port"),
  palm5: apart(5, 5, 3, 4, 2.5, "garden", "orchard"),
  read5: apart(5, 5, 2, 2, 1, "garden", "kiosk"),
  thing5: thing(5, 5),
  // the monuments, a free tile all round, and the watch
  lighthouse: apart(5, 5, 5, 5, 6, "study"),
  watchtower: apart(5, 5, 2, 2, 5, "study"),
  antenna: apart(5, 6, 6, 6, 8, "study"),
  // age 6: signals and thinking machines
  lab6: hall(5, 6, 6, "place", "radiolab"),
  wire6: wing(5, 6, 3, 3, "lab6", "place", "telegraph"),
  tape6: tower(5, 6, "Turn", 3.5, "study5", { study5: { at: 4 }, wing: { at: 3 }, script: { at: 3 } }, "archive", "tapeworks"),
  brain6: head(5, 6, 4, 3, "lab6", "archive", "flight computer"),
  radio6: apart(5, 6, 4, 4, 6, "place", "radiolab, antenna"),
  volt6: wing(5, 6, 3, 4, "lab6", "study", "dynamoworks, powerplant"),
  sky6: head(5, 6, 3, 4, "lab6", "study", "crystalgrower"),
  gadget6: thing(5, 6),
};
export const STORE5_KINDS: Kinds = {
  // age 5: crates, food, iron
  dock5: hall(5, 5, 2.4, "room", "sortinghouse"),
  gate5: gate(5, 5, 4, "dock5", "room"),
  sort5: head(5, 5, 5, 3, "dock5", "room", "sortinghouse"),
  cellar5: wing(5, 5, 3, 2, "dock5", "room", "dairy, orchard"),
  iron5: head(5, 5, 4, 2.5, "dock5", "room", "railmill, pipeworks"),
  jar5: wing(5, 5, 3, 2, "dock5", "room", "stoneware"),
  load5: head(5, 5, 4, 3, "dock5", "room", "port"),
  relay5: wing(5, 5, 3, 3, "dock5", "porters", "caravanserai"),
  scale5: apart(5, 5, 2, 2, 1.5, "thing"),
  // the trading post of the storages of ages 2 to 5 (storeKinds.ts)
  trade: apart(5, 5, 4, 3, 4, "trade"),
  thing5: thing(5, 5),
  // age 6: cans, cold, current, rail
  // two tiles wide (slim.ts): the racking and the cold store may share a house
  rack6: slim(5, 6, 4, "deck6", "canworks"),
  cold6: slim(5, 6, 4, "deck6", "coldroom"),
  vault6: tower(5, 6, "Turn", 3.5, "dock5", { dock5: { at: 3 } }, "room", "batteryworks, crystalgrower"),
  silo6: slim(5, 6, 4, "drum6", "steammill"),
  freight6: head(5, 6, 7, 3.5, "bay6", "room", "station, wagonworks"),
  // no order asks for it: the rows of racking the freight platform is drawn against (store5_rack)
  bay6: hall(5, 6, 6.5, "room", undefined, 1),
  robot6: apart(5, 6, 2, 2, 2, "porters", "beltarm"),
  gadget6: thing(5, 6),
  // the reserves of the roads, the water and the rail
  port: apart(5, 5, 4, 4, 2.5, "room"),
  caravanserai: apart(5, 5, 4, 4, 2, "porters"),
  viaduct: apart(5, 6, 5, 5, 3, "porters"),
  station: apart(5, 6, 4, 4, 4, "room"),
  // drawn as in the works (quarters6Graph.ts)
  crane5: apart(5, 5, 2, 2, 2, "thing"),
  silos6: apart(5, 6, 4, 3, 5.5, "room"),
  cool6: apart(5, 6, 4, 4, 6.5, "thing"),
  signal6: apart(5, 6, 2, 2, 3, "thing"),
};
/** Those of a quarter learnt by this age. */
export const openedBy = (kinds: Kinds, age: number): string[] => Object.keys(kinds).filter((k) => kinds[k].opens <= age);

const manners: Family["manners"] = { trees: 0.5, winding: true, everyDoor: true, lean: 26, network: 4 };
/** With the pieces of the ages before, as at age 5: a quarter that goes on keeps what stands in it. */
export const CRAFTS6: Family = familyWith({ ...CRAFT6_KINDS, ...CRAFTS5_KINDS }, { 6: "loop" }, manners);
export const HOMES6: Family = familyWith({ ...HOME6_KINDS, ...HOMES5_KINDS }, { 6: "lagoon" }, { ...manners, trees: 0.7 });
export const LORE5: Family = familyWith({ ...RESEARCH5_KINDS, ...RESEARCH_KINDS }, { 5: "orrery" }, manners);
export const STORES5: Family = familyWith(STORE5_KINDS, { 5: "depot" }, { ...manners, trees: 0.3 });
