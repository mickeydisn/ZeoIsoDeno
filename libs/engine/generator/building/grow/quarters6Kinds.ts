/**
 * What the four quarters of the electric city may grow (voxelBuilding/kits/quarters.ts): the works and the homes of age
 * 6, and the two that open at age 5 and go on through age 6, the research and the storage. Each piece is made from its
 * single building of the rules (`from`); `opens` is the age it is learnt at. A hall goes on only with its own kind;
 * what works with a hall leans on it by one passage (`joint`); the others are reached by a way. Laid out by research.ts. Pure.
 */
import { CRAFTS5_KINDS } from "./crafts5Kinds.ts";
import { HOMES5_KINDS } from "./homes5Kinds.ts";
import { type Family, familyWith, RESEARCH_KINDS, type SiteKind } from "./researchKinds.ts";

export interface QuarterKind extends SiteKind {
  /** The age it is learnt at: the quarters of research and storage hold pieces of two ages. */
  opens: 5 | 6;
  /** The single buildings it is made from. */
  from?: string;
}
type Kinds = Readonly<Record<string, QuarterKind>>;
const hall = (age: number, opens: 5 | 6, tall: number, gives: string, from?: string, plain?: 1 | 2): QuarterKind => ({ age, opens, w: 3, d: 3, tall, how: "hall", ...(plain ? { plain } : {}), gives, from });
/** The way through halls of the kind `roof`. */
const gate = (age: number, opens: 5 | 6, tall: number, roof: string, gives: string): QuarterKind => ({ ...hall(age, opens, tall, gives), roof, between: true });
/** The end of a wing of a hall of the kind `roof`, `d` rows long. */
const head = (age: number, opens: 5 | 6, d: number, tall: number, roof: string, gives: string, from?: string): QuarterKind => ({ age, opens, w: 3, d, tall, how: "hall", roof, head: d, gives, from });
const lean = (age: number, opens: 5 | 6, w: number, d: number, tall: number, joint: number, gives: string, from?: string): QuarterKind => ({ age, opens, w, d, tall, how: "lean", joint, gives, from });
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
  magnet6: lean(6, 6, 3, 3, 3, 0, "work", "magnetworks"),
  bulb6: lean(6, 6, 3, 3, 3.5, 0, "work", "bulbworks"),
  battery6: head(6, 6, 3, 5, "hall6", "work", "batteryworks"),
  // food, acids, tar, ink and crystals: away from the halls
  mill6: apart(6, 6, 4, 4, 6, "work", "steammill"),
  cannery6: apart(6, 6, 4, 3, 6, "work", "cannery"),
  sleeper6: apart(6, 6, 4, 3, 5, "work", "sleeperyard"),
  crystal6: apart(6, 6, 3, 3, 3, "work", "crystalgrower"),
  ink6: apart(6, 6, 3, 3, 3, "work", "inkmaker"),
  silos6: apart(6, 6, 4, 3, 5.5, "work", "steammill"),
  cool6: apart(6, 6, 4, 4, 6.5, "work", "powerplant"),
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
  // against a house, by its passage
  lift6: lean(6, 6, 2, 2, 6, 0, "link"),
  winter6: lean(6, 6, 3, 3, 2, 0, "garden", "crystalgrower"),
  bistro6: lean(6, 6, 3, 2, 2.5, 0, "seats"),
  // apart
  pods6: apart(6, 6, 4, 4, 6.5, "beds", "antenna"),
  spire6: apart(6, 6, 3, 3, 8, "beds", "bulbworks"),
  twin6: apart(6, 6, 4, 3, 7, "beds"),
  hive6: apart(6, 6, 4, 4, 4, "beds"),
  bubble6: apart(6, 6, 3, 3, 1.5, "beds"),
  tram6: apart(6, 6, 4, 3, 3, "link", "station"),
  // the gardens
  garden6: apart(6, 6, 2, 2, 1.5, "garden"),
  play6: apart(6, 6, 2, 2, 2, "garden"),
  cinema6: apart(6, 6, 2, 2, 1.5, "seats"),
  thing6: thing(6, 6, 1.5),
};
export const RESEARCH5_KINDS: Kinds = {
  // age 5: machines, maps and light
  study5: hall(5, 5, 2.6, "place", "drawingoffice"),
  gate5: gate(5, 5, 3, "study5", "place"),
  calc5: head(5, 5, 4, 3, "study5", "study", "gearworks, toolroom"),
  press5: head(5, 5, 3, 2.5, "study5", "place", "cartographer"),
  plans5: apart(5, 5, 4, 4, 4, "archive", "drawingoffice, cartographer"),
  light5: apart(5, 5, 3, 3, 5, "study", "lighthouse"),
  basin5: head(5, 5, 4, 1.5, "study5", "study", "port"),
  palm5: apart(5, 5, 3, 4, 2.5, "garden", "orchard"),
  read5: apart(5, 5, 2, 2, 1, "garden", "kiosk"),
  thing5: thing(5, 5),
  // age 6: signals and thinking machines
  lab6: hall(5, 6, 7, "place", "radiolab"),
  wire6: lean(5, 6, 4, 3, 3, 0.5, "place", "telegraph"),
  tape6: lean(5, 6, 3, 3, 3.5, 0, "archive", "tapeworks"),
  brain6: head(5, 6, 4, 3, "lab6", "archive", "flight computer"),
  radio6: apart(5, 6, 4, 4, 4.5, "place", "radiolab, antenna"),
  volt6: apart(5, 6, 3, 3, 4, "study", "dynamoworks, powerplant"),
  sky6: apart(5, 6, 4, 4, 5.5, "study", "crystalgrower"),
  gadget6: thing(5, 6),
};
export const STORE5_KINDS: Kinds = {
  // age 5: crates, food, iron
  dock5: hall(5, 5, 2.4, "room", "sortinghouse"),
  gate5: gate(5, 5, 3, "dock5", "room"),
  sort5: head(5, 5, 5, 3, "dock5", "room", "sortinghouse"),
  cellar5: lean(5, 5, 3, 3, 2, 0, "room", "dairy, orchard"),
  iron5: head(5, 5, 4, 2.5, "dock5", "room", "railmill, pipeworks"),
  jar5: lean(5, 5, 3, 3, 2, 0, "room", "stoneware"),
  load5: apart(5, 5, 4, 3, 2.5, "room", "port"),
  relay5: apart(5, 5, 3, 3, 2, "porters", "caravanserai"),
  scale5: apart(5, 5, 2, 2, 1.5, "thing"),
  thing5: thing(5, 5),
  // age 6: cans, cold, current, rail
  rack6: hall(5, 6, 6.5, "room", "canworks", 1),
  cold6: lean(5, 6, 4, 4, 4, 0.5, "room", "coldroom"),
  vault6: lean(5, 6, 3, 3, 3.5, 0, "room", "batteryworks, crystalgrower"),
  silo6: lean(5, 6, 4, 3, 4.5, 0.5, "room", "steammill"),
  freight6: head(5, 6, 7, 3.5, "rack6", "room", "station, wagonworks"),
  robot6: apart(5, 6, 2, 2, 2, "porters", "beltarm"),
  gadget6: thing(5, 6),
};
/** Those of a quarter learnt by this age. */
export const openedBy = (kinds: Kinds, age: number): string[] => Object.keys(kinds).filter((k) => kinds[k].opens <= age);

const manners: Family["manners"] = { trees: 0.5, winding: true, everyDoor: true, lean: 26, network: 4 };
/** With the pieces of the ages before, as at age 5: a quarter that goes on keeps what stands in it. The storages of ages 1 to 4 are laid out otherwise (dense.ts). */
export const CRAFTS6: Family = familyWith({ ...CRAFT6_KINDS, ...CRAFTS5_KINDS }, { 6: "loop" }, manners);
export const HOMES6: Family = familyWith({ ...HOME6_KINDS, ...HOMES5_KINDS }, { 6: "lagoon" }, { ...manners, trees: 0.7 });
export const LORE5: Family = familyWith({ ...RESEARCH5_KINDS, ...RESEARCH_KINDS }, { 5: "orrery" }, manners);
export const STORES5: Family = familyWith(STORE5_KINDS, { 5: "depot" }, { ...manners, trees: 0.3 });
