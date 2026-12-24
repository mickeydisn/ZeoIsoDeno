/** What a rail network keeps in the state (see docs: trains.md). */
import type { Stack } from "./types.ts";

export interface Station {
  id: number;
  name: string;
  /** The rail tile where the head of a train stops. */
  x: number;
  y: number;
}

/** When a train leaves a stop: full of cargo, emptied, or after some seconds. */
export interface Stop {
  station: number;
  until: "full" | "empty" | "time";
  seconds?: number;
}

export interface Train {
  id: number;
  wagons: number;
  /** Tiles of one slot, where the rules of the game say another length than 2 (`settings.carTiles`). */
  car?: number;
  /** An electric locomotive: no coal, it takes its current from the line. */
  electric?: true;
  /** Rail tiles from behind the tail to the end of the current way. */
  tiles: string[];
  /** Where the head is, in tiles along `tiles`. */
  at: number;
  /** The index up to which the track is reserved for this train. */
  clear: number;
  speed: number;
  /** One stack per wagon at most. */
  cargo: Stack[];
  coal: number;
  stops: Stop[];
  /** The stop it goes to, or waits at. */
  stop: number;
  waiting: boolean;
  /** Seconds at the stop or before trying again; below zero: resting aside. */
  waited: number;
  /** The tile where it goes to let the others pass. */
  aside?: string;
  /** Seconds it could not leave. */
  stuck?: number;
  /** Pieces that can be moved now (loading speed). */
  acc: number;
  /** The player drives: 1 forward, 0 brake; absent: the schedule. */
  gas?: number;
  /** Why it does not move. */
  why?: "no_path" | "blocked" | "deadlock" | "no_fuel" | "no_current" | "no_schedule" | "no_goods" | "stores_full";
}

export interface Rail {
  stations: Station[];
  trains: Train[];
}

export type RailOp =
  | { op: "station"; x: number; y: number; name?: string }
  | { op: "removeStation"; id: number }
  | { op: "train"; station: number; wagons: number; electric?: boolean }
  | { op: "removeTrain"; id: number }
  | { op: "schedule"; id: number; stops: Stop[] }
  | { op: "drive"; id: number; gas: number | null };
