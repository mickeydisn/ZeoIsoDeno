/** What every tab of a building's window reads, and what the player is looking at in it. */
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import type { Say } from "../types.ts";

/** Kept while the window is open, whatever the game redraws. */
export interface Ui {
  tab: string;
  /** In the tab of improvement: level up, add a piece, take one down. */
  mode: "level" | "build" | "down";
  /** The age shown in an inventory; null: all. */
  age: number | null;
  /** The age of the pieces shown in the tab of improvement; null: all. */
  kindAge: number | null;
  /** The item picked among the filters. */
  item: string | null;
  /** The last inhabitant of the village was asked to leave once: the next click does it. */
  sure: string | null;
  /** The names of those who live there are shown. */
  names: boolean;
  /** The blocks of a quarter shown, and how many one gesture orders. */
  filter: "" | "u" | "c" | "b" | "d";
  lot: number;
  /** The folded lines the player unfolded (quarter/foldBlock.ts). */
  open: string[];
}

export const newUi = (): Ui => ({ tab: "", mode: "build", age: null, kindAge: null, item: null, sure: null, names: false, filter: "", lot: 1, open: [] });

export interface Win {
  s: GameState;
  rules: Rules;
  say: Say;
  on: HudHandlers;
  p: Placed;
  def: BuildDef;
  ui: Ui;
  /** The player changed what he looks at. */
  redraw(): void;
  close(): void;
}
