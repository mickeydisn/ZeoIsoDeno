/** A window of the later systems (map, journal, town, launch, travel): each is one module giving a `WindowDef`. Types only. */
import type { SceneLand } from "../play/world/scene.ts";
import type { Action, GameState, PathKind, Rules, WorldView } from "@iso-engine/game/types.ts";

/** What a window may ask of the page. */
export interface WindowHost {
  rules: Rules;
  state: GameState;
  view?: WorldView;
  /** The land as it is drawn, from a page whose map is turned like its view. */
  land?: SceneLand;
  /** Does the action; gives the text of a refusal, or "". */
  act(a: Action): string;
  /** The next click on the ground calls `place` with the tile (right click gives up). */
  arm(label: string, place: (x: number, y: number) => void): void;
  /** Takes the path tool in hand, on this kind of path. */
  tool(kind: PathKind): void;
  /** Lays the ghost site of one building. */
  ghost(build: string, x: number, y: number): void;
  /** Camera on a tile. */
  look(x: number, y: number): void;
  /** Takes this building in hand, to be laid. */
  build?(id: string): void;
}

export interface WindowDef {
  id: string;
  label: string;
  /** The action of the settings whose key opens it. */
  action?: string;
  /** False while the game has not opened this system: no button. */
  visible(host: WindowHost): boolean;
  /** Its body keeps its own elements and may be drawn again while a field of it has the focus. */
  live?: boolean;
  /** Drawn again when this changes. */
  stamp(host: WindowHost): unknown;
  body(host: WindowHost, again: () => void): (HTMLElement | null)[];
}
