/** What the window of the trains is looking at, and what its views are made from. */
import { findWay, lineOf, platformsOf } from "../../../../../../libs/engine/game/mono/way.ts";
import type { Mono, MonoStation } from "../../../../../../libs/engine/game/mono/types.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { MonoHost } from "./shared.ts";

export interface PanelUi {
  view: "depot" | "line" | "new" | "station" | "train";
  tab: "lines" | "depots";
  /** The lines of the list opened or shut by the player; not said: open when a train is stuck. */
  folds: Record<number, boolean>;
  sub: "stops" | "trains";
  line: number | null;
  train: number | null;
  station: number | null;
  /** The depot it was opened from: a new train is built there if it can. */
  depot: number | null;
  /** A new line: its ends, what it loads at its start, how. */
  from: number | null;
  to: number | null;
  take: string[] | "all";
  /** The wagons of the next train. */
  wagons: number;
  /** The stations offered for one more stop. */
  adding: boolean;
  /** The place of a stop being filled ("<stop>:<place>"). */
  slot: string | null;
}

export const newPanelUi = (): PanelUi => ({ view: "depot", tab: "lines", folds: {}, sub: "stops", line: null, train: null, station: null, depot: null, from: null, to: null, take: [], wagons: 2, adding: false, slot: null });

export interface Panel extends MonoHost {
  s: GameState;
  rules: Rules;
  ui: PanelUi;
  /** The player changed what he looks at. */
  set(next: Partial<PanelUi>): void;
}

export interface Page {
  tabs?: HTMLElement;
  body: (HTMLElement | null)[];
  foot?: HTMLElement[];
}

/** The stations a line may stop at. */
export const stopsList = (m: Mono): MonoStation[] => m.stations.filter((x) => x.kind !== "depot" && x.with === undefined);
export const stationAt = (m: Mono, id: number | null | undefined): MonoStation | undefined => m.stations.find((x) => x.id === id);

/** A depot with a way to one of these stations: `prefer` first. */
export function depotFor(m: Mono, stations: number[], prefer: number | null = null): MonoStation | undefined {
  const depots = m.stations.filter((x) => x.kind === "depot").sort((a, b) => Number(b.id === prefer) - Number(a.id === prefer));
  return depots.find((d) => {
    const line = lineOf(d);
    return stations.some((id) => platformsOf(m, id).some((st) => findWay(m, line[2], line[1], st, new Set<string>())));
  });
}
