/**
 * The outposts: the trading places of the other peoples of the map, one compact quarter each, all made on one mould
 * (outpostGraph.ts). Here: the blocks of two tiles by two of each people (drawn in voxelBuilding/kits/outposts.ts, with
 * its houses, turret, ground and fence). A new people: its id here, an entry in `OUTPOSTS`, then its blocks and its
 * style in the drawing file. Pure.
 */
export type OutpostPeople = "reed_fishers" | "forest_folk" | "high_miners" | "coast_salters" | "dune_nomads" | "foundry_hills" | "relay_station" | "hidden_lab";

export interface OutpostKinds {
  age: number;
  /** What the outpost brings. */
  brings: readonly string[];
  /** The fire in the middle of the courtyard. */
  court: string;
  /** Blocks that butt against a house: their joint side is +x. */
  addOns: readonly [string, string, string];
  outdoor: readonly [string, string];
  /** An open corner of the courtyard's kind, on its own lot. */
  yard: string;
  /** Its turret is the great landmark: always there when it finds a place. */
  tower?: boolean;
}

export const OUTPOSTS: Readonly<Record<OutpostPeople, OutpostKinds>> = {
  reed_fishers: {
    age: 2,
    brings: ["clay", "wood", "flax"],
    court: "reedFire",
    addOns: ["reedClay", "reedSheaves", "reedWood"],
    outdoor: ["reedPit", "reedJetty"],
    yard: "reedWalk",
  },
  forest_folk: {
    age: 2,
    brings: ["wood", "resin"],
    court: "forestFire",
    addOns: ["forestLogs", "forestResin", "forestSaw"],
    outdoor: ["forestCut", "forestTaps"],
    yard: "forestYard",
  },
  high_miners: {
    age: 3,
    brings: ["stone", "wood", "copper_ore"],
    court: "mineFire",
    addOns: ["mineTimber", "mineMason", "mineCopper"],
    outdoor: ["mineAdit", "mineHeap"],
    yard: "mineRails",
  },
  coast_salters: {
    age: 4,
    brings: ["salt", "wood"],
    court: "saltFire",
    addOns: ["saltStore", "saltDrift", "saltBoil"],
    outdoor: ["saltPans", "saltBeach"],
    yard: "saltWalk",
  },
  dune_nomads: {
    age: 4,
    brings: ["sand", "stone"],
    court: "duneFire",
    addOns: ["duneLoads", "duneSacks", "duneBricks"],
    outdoor: ["duneQuarry", "dunePit"],
    yard: "duneWell",
  },
  foundry_hills: {
    age: 5,
    brings: ["steel", "pipe"],
    court: "fdyFire",
    addOns: ["fdyOre", "fdyCast", "fdyBoiler"],
    outdoor: ["fdyHead", "fdyCool"],
    yard: "fdyRails",
    tower: true,
  },
  relay_station: {
    age: 6,
    brings: ["wire", "crystal"],
    court: "rlyFire",
    addOns: ["rlyBattery", "rlyWorkshop", "rlyPump"],
    outdoor: ["rlyDishes", "rlyPines"],
    yard: "rlyPath",
    tower: true,
  },
  hidden_lab: {
    age: 7,
    brings: ["alloy", "chip"],
    court: "labCore",
    addOns: ["labTanks", "labPod", "labServers"],
    outdoor: ["labSolar", "labDish"],
    yard: "labWalk",
    tower: true,
  },
};
