/**
 * The labels Iso game 2 chooses in its code (ways, bridges, canals, carts, boats, effects, outings): the
 * names the page builds them with, and every one it can ask for with these rules. The page draws with these same
 * functions, so what the Asset Manager looks for cannot drift from what is drawn. Pure.
 */
import { BORDER_PARTS, type BorderPart } from "../asset/isoLife/ways/pathBorders.ts";
import { bridgeLook, type BridgePart, bridgePart } from "../asset/isoLife/ways/bridgeLook.ts";
import { BOAT_LOOKS_AGES, boatOf } from "../game/water/boatWays.ts";
import type { Outing } from "../game/towns/outings.ts";
import { PATH_ORDER } from "../game/roads/roads.ts";
import type { Rules, Stack } from "../game/types.ts";
import { VIADUCT_FEET } from "../generator/voxelBuilding/placeable/iso/viaduct.ts";
import { voxLabel } from "./castLabels.ts";

// ---------- roads, rails, belts ----------

/** The tile by its joins (a bit for each side: 1 NE, 2 NW, 4 SW, 8 SE), or painted whole. */
export const wayLabel = (kind: string, joins: number | "fill"): string => `path_${kind}_${joins}`;
/** Where a path meets the court of a growing building (libs/engine/asset/isoLife/ways/pathEnds.ts). */
export const endLabel = (kind: string, part: "spill" | "edge" | "corner"): string => `path_${kind}_${part}`;
/** A quarter of the border of a wide road (libs/engine/asset/isoLife/ways/pathBorders.ts). */
export const borderLabel = (kind: string, part: BorderPart): string => `path_${kind}_border_${part}`;
/** The rim of a wide way up, on the side where the tile is low (0) or high (1) across. */
export const climbRimLabel = (kind: string, high: 0 | 1): string => `path_${kind}_climb_rim${high}`;
/** Stairs down to a path `down` levels lower. */
export const stepLabel = (kind: string, down: number, fill: boolean): string => `path_${kind}_step${down > 1 ? down : ""}${fill ? "_fill" : ""}`;
export const climbLabel = (kind: string, shape: "full" | "half" | "fill"): string => `path_${kind}_climb${shape === "full" ? "" : `_${shape}`}`;
export const rampLabel = (kind: string, half: 0 | 1): string => `path_${kind}_ramp_${half ? "high" : "low"}`;
export const beltLabel = (kind: string, turn: "straight" | "left" | "right"): string => `${kind}_${turn}_0`;
export const CROSSING = "rail_crossing", TUNNEL_IN = "belt_tunnel_in", TUNNEL_OUT = "belt_tunnel_out";
export const armLabel = (power: boolean): string => power ? "arm_power" : "arm_hand";

// ---------- the graded land ----------

export const GROUND_FILL = "ground_fill";
export const groundCut = (cover: "stone" | "dirt" | "sand" | "grass" | "snow"): string => `ground_cut_${cover}`;

// ---------- bridges and canals ----------

export const bridgeLabel = (look: string, part: string, up: number): string => `bridge_${look}_${part}${up ? `_up${up}` : ""}`;
/** Levels a bridge deck can be drawn above the ground under it. */
export const DECK_MOST = 5;
/** A bridge this many tiles long, or a rail bridge this many levels up, is long: stone arches, for the old materials. */
export const LONG = 4, HIGH = 2;
/** The newer families keep their pillars apart, so that a boat goes between them and the deck. */
export const pillarsApart = (look: string, up: number): boolean => up > 0 && !["wood", "stone", "viaduct", "rope"].includes(look);
/** The heights of the viaduct's arches that have a picture. */
const ARCH_LOW = 3, ARCH_HIGH = 9;
export const archLabel = (k: number, up: number): string => `bridge_arches_${k}_up${Math.max(ARCH_LOW, Math.min(ARCH_HIGH, up))}`;
export const ARCH_STOP = "bridge_arches_stop";
export const viaductFoot = (name: string): string => `viaduct_${name}`;
export const canalLabel = (bank: string, part: "edge" | "in" | "out"): string => `canal_${bank}_${part}`;
export const CANAL_REEDS = "canal_reeds", WATER_FOAM = "water_foam";

export const vehicleLabel = (id: string): string => `veh_${id}`;

// ---------- carts, robots, effects, outings ----------

export const CART = "veh_charrette", PLANE = "veh_avion", ROBOT = "veh_robot_porteur";
/** The load of a cart: a link's, then one on the road. */
export const LINK_LOAD = "load_charrette_crate_2", ROAD_LOAD = "load_charrette_crate_1";
export const goodLabel = (item: string): string => `good_${item}`;
/** The puffs of the effects (`fx_<kind>`). */
export type Puff = "star" | "dust" | "leaves";
export const fxLabel = (kind: Puff | "smoke" | "fire"): string => `fx_${kind}`;

/** What shows each kind of outing: no drawing of its own for the wreck, the seam and the stock, a thing that looks like it. */
const OUTING: Record<string, string> = { hunt: "beast_deer_stand", lost: "man_none_f_stand", star: "rock_ore_iron", wreck: "good_crate", storm: "good_crate" };
/** The ores that have a drawing: a seam shows what it gives. */
const SEAM_ORES = /^(stone|coal|iron|copper|clay|oil)/;
export const outingLook = (o: Pick<Outing, "kind" | "reward">): string =>
  o.kind === "seam" ? `rock_ore_${SEAM_ORES.exec(o.reward.id)?.[1] ?? "stone"}` : OUTING[o.kind] ?? "good_crate";
export const OUTING_RUN = "beast_deer_walk";

// ---------- every one of them ----------

const SIDE_NAMES = ["NE", "NW", "SW", "SE"];
/** What a tile of these joins is: "turn NE-NW". */
export function shapeName(joins: number): string {
  const on = SIDE_NAMES.filter((_, i) => joins & (1 << i)), off = SIDE_NAMES.filter((_, i) => !(joins & (1 << i)));
  if (on.length === 2) return `${joins === 5 || joins === 10 ? "straight" : "turn"} ${on.join("-")}`;
  return ["alone", `end ${on[0]}`, "", `T, not ${off[0]}`, "cross"][on.length];
}

/** Label and who asks, for everything above that these rules can lead to. */
export function drawnLabels(rules: Rules): [label: string, from: string][] {
  const out: [string, string][] = [], add = (label: string, from: string) => out.push([label, `${from} (game code)`]);
  const lastAge = Math.max(1, ...(rules.ages ?? []).map((a) => a.id));

  for (const kind of PATH_ORDER) {
    const def: { age?: number } = rules.settings.pathKinds[kind] ?? {};
    const rail = kind === "rail", belt = kind === "belt" || kind === "strap";
    if (belt) {
      for (const turn of ["straight", "left", "right"] as const) add(beltLabel(kind, turn), `${kind}, ${turn}`);
      for (const down of [1, 2]) add(stepLabel(kind, down, false), `${kind}, stairs ${down} down`);
      continue;
    }
    for (let joins = 0; joins < 16; joins++) add(wayLabel(kind, joins), `${kind}, ${shapeName(joins)}`);
    if (rail) {
      for (const half of [0, 1] as const) add(rampLabel(kind, half), `${kind}, ramp ${half ? "high" : "low"} half`);
    } else {
      add(wayLabel(kind, "fill"), `${kind}, wide street`);
      for (const part of BORDER_PARTS) add(borderLabel(kind, part), `${kind}, border of a wide street (${part})`);
      for (const high of [0, 1] as const) add(climbRimLabel(kind, high), `${kind}, border of a wide way up`);
      for (const part of ["spill", "edge", "corner"] as const) add(endLabel(kind, part), `${kind}, at a court (${part})`);
      for (const shape of ["full", "half", "fill"] as const) add(climbLabel(kind, shape), `${kind}, way up (${shape})`);
      for (const down of [1, 2]) for (const fill of [false, true]) add(stepLabel(kind, down, fill), `${kind}, stairs ${down} down${fill ? ", wide street" : ""}`);
    }
    // bridges: every look the age, the ground and the length of the way can give it
    for (let age = def.age ?? 1; age <= lastAge; age++) {
      for (const hollow of [false, true]) {
        for (const wide of [false, true]) {
          for (let up = 0; up <= DECK_MOST; up++) {
            for (const spanned of [false, true]) {
              const long = !wide && (spanned || (rail && up >= HIGH));
              const look = bridgeLook({ kind, rail, age, hollow, wide, long });
              const laid: BridgePart[] = wide ? ["deck", "side"] : ["mid", "end"];
              for (const part of new Set(laid.map((p) => bridgePart(look, rail, p)))) add(bridgeLabel(look, part, up), `${kind} bridge, ${look} ${part}, ${up} up`);
              if (pillarsApart(look, up)) add(bridgeLabel(look, "foot", up), `${kind} bridge, ${look} pillars, ${up} up`);
            }
          }
        }
      }
    }
  }
  add(CROSSING, "level crossing");
  add(TUNNEL_IN, "belt going under");
  add(TUNNEL_OUT, "belt coming up");
  for (const power of [false, true]) add(armLabel(power), `arm, ${power ? "powered" : "by hand"}`);
  add(GROUND_FILL, "graded land, bank");
  for (const cover of ["stone", "dirt", "sand", "grass", "snow"] as const) add(groundCut(cover), `graded land, cut in ${cover}`);
  for (const part of ["edge", "in", "out"] as const) add(canalLabel("stone", part), `canal bank, ${part}`);
  add(CANAL_REEDS, "water banks, reeds");
  add(WATER_FOAM, "water banks, foam");
  if (rules.settings.viaduct) {
    for (let k = 0; k < 5; k++) for (let up = ARCH_LOW; up <= ARCH_HIGH; up++) add(archLabel(k, up), `viaduct, span ${k + 1}, ${up} up`);
    add(ARCH_STOP, "viaduct, end stop");
    for (const name of Object.keys(VIADUCT_FEET)) add(viaductFoot(name), `viaduct, at its foot: ${name}`);
  }

  for (const item of rules.items) {
    if (item.tool) continue;
    for (const age of BOAT_LOOKS_AGES) add(vehicleLabel(boatOf(age, item.id)), `boat of a water link carrying ${item.id}`);
  }

  add(CART, "carts");
  add(PLANE, "plane link");
  add(ROBOT, "porter robot");
  add(LINK_LOAD, "cart of a link, load");
  add(ROAD_LOAD, "cart on the road, load");
  for (const kind of ["star", "dust", "leaves", "smoke", "fire"] as const) add(fxLabel(kind), `effect ${kind}`);
  for (const kind of Object.keys(OUTING)) {
    const look = outingLook({ kind: kind as Outing["kind"], reward: { id: "", n: 1 } });
    add(look, `outing "${kind}"`), add(voxLabel(look), `outing "${kind}"`);
  }
  for (const item of rules.items) add(outingLook({ kind: "seam", reward: { id: item.id, n: 1 } }), `outing "seam" of ${item.id}`);
  add(OUTING_RUN, "outing, the deer running");
  return out;
}
