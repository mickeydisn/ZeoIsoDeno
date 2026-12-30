/**
 * The path tool in hand, as the controller drives it: a stroke starts under the button, follows the mouse, and is laid
 * (left button) or erased (right button) when it is let go. The page gives the tool that computes the trail.
 */
import type { PathTile, Point, Rules } from "@iso-engine/game/types.ts";
import type { LaidLine } from "../../paths/undo.ts";
import type { GameSession } from "../../games/session.ts";
import type { HudView } from "../screen/screen.ts";

export interface RouteHand {
  /** A stroke is being drawn. */
  readonly drawing: boolean;
  /** Shift held: a straight line. */
  straight: boolean;
  /** A trail was drawn over water before the bridge is known (the tutorial speaks of it). */
  onNeedBridge: () => void;
  /** A line was laid and moved earth (a page that grades its land). */
  onLaid: (line: LaidLine) => void;
  /** The button goes down on `tile` (0: lay, 2: erase); the right one during a stroke undoes it. */
  start(button: number, tile: Point | null): void;
  /** By hand, a bend, the other bend. */
  turn(): void;
  /** Gives up the stroke and hides it. */
  cancel(): void;
  /** Takes the kind of this path tile. */
  pick(tile: PathTile): void;
  /** The next kind open at this age. */
  nextKind(rules: Rules, age: number, unlocks?: readonly string[]): void;
  /** Every frame with the tool in hand: the aimed tile or the stroke so far, and its tooltip at (mx, my). */
  update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void;
  /** The button is let go: the stroke is asked of the rules, or its refusal said. */
  end(rules: Rules, s: GameSession, hud: HudView): void;
}

/** The wide streets of a town: a stone path laid 2, 3 or 6 tiles wide in one gesture (given by the page). */
export interface StreetWidths {
  /** The research that opens them. */
  unlock: string;
  /** The tiles of a band `width` wide along the drawn line, the line's own first. */
  widen(line: Point[], width: number): Point[];
  /** The buttons that choose the width, and whether the houses grow by themselves. */
  picker: { readonly width: number; grow: { on: boolean; set: (on: boolean) => void }; show(on: boolean): void };
}

/** Homes and blocks laid along a street (pure calculations, given by the page). */
export interface TownLaying {
  /** The turn that puts the front of these tiles on the path beside them, or null. `corner`: a block with two fronts. */
  facing(cells: Point[], isPath: (x: number, y: number) => boolean, corner?: boolean): number | null;
  /** How far to slide these tiles to stand against a path. */
  snap(cells: Point[], isPath: (x: number, y: number) => boolean): [number, number];
  /** The places a drag adds from the last building to the one under the mouse, side by side. */
  rowPlaces(last: Point, at: Point, w: number, h: number): Point[];
}
