/**
 * Which family a bridge is drawn with (BRIDGES.md): by the kind of way it carries, then by the age of the game for the
 * newer ones. Read from the save alone: a game opens with the same bridges every time. Only a picture: no cost. Pure.
 */
import type { BridgeLook } from "./bridges.ts";

export type Look = BridgeLook | "wood" | "stone" | "viaduct";
export interface Carried {
  kind: string;
  rail: boolean;
  age: number;
  /** Over a dry hollow, not water. */
  hollow: boolean;
  /** Several tiles side by side. */
  wide: boolean;
  /** A long bridge, or a rail high up: what stone arches are for. */
  long: boolean;
}

export function bridgeLook({ kind, rail, age, hollow, wide, long }: Carried): Look {
  // the old materials cross a long way on stone arches
  const old = (look: Look): Look => long ? "viaduct" : look;
  if (rail) {
    if (kind === "erail") return age >= 9 ? "concrete" : "steel";
    return age >= 8 ? "steel" : age >= 6 ? "lattice" : old("wood");
  }
  if (kind === "asphalt") return "concrete";
  if (kind === "flagstone") return old(age >= 5 ? "hump" : "stone");
  if (kind === "stone") return old("stone");
  if (kind === "gravel") return age >= 4 ? "covered" : old("wood");
  // ropes hang over a hollow, one tile wide
  if (hollow && !wide) return "rope";
  return kind === "earth" ? "log" : old("wood");
}

export type BridgePart = "rail" | "mid" | "end" | "deck" | "side";
/** The piece a tile wears: by rail there is one, the arches and the ropes have one for the whole way. */
export const bridgePart = (look: Look, rail: boolean, part: BridgePart): BridgePart =>
  rail ? "rail" : look === "viaduct" || (look === "rope" && part !== "end") ? "mid" : part;
