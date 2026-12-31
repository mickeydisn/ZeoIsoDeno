/** What the iso interface asks of the page, on top of the handlers of gameUi's `Hud`. All optional: what is not given has no button. */
import type { GameState, PathKind, Rules } from "@iso-engine/game/types.ts";
import type { HudHandlers, Say } from "../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import type { IconName } from "../../../../../libs/web/gameUi/kit/icons.ts";
import type { MonoLevel } from "../../../../../libs/engine/game/mono/types.ts";
import type { MonoUse } from "../../../../../libs/web/gameUi/play/tools/monoTool.ts";

export type { Say };

/** What the map shows of the trains: the line, the train and the stations the panel is about. */
export interface TrainsShown {
  line: number | null;
  train: number | null;
  from: number | null;
  to: number | null;
  /** A new line is being made: a click on a station chooses it. */
  picking: boolean;
}

/** One floating setting of the tool in hand. */
import type { GroundTool } from "../../../../../libs/engine/game/work/toolKinds.ts";

export interface HandButton {
  id: string;
  icon: IconName;
  label: string;
  /** The key that does the same, shown in the corner. */
  key?: string;
  on?: boolean;
  /** Why it cannot be used now: the button is grey and says it. */
  off?: string;
  press(): void;
}

/** What the page can do for the shell. */
export interface ShellHost {
  /** The floating settings of a building in hand: turn, in a row, copy, undo... Asked at each drawing. */
  hand?(): HandButton[];
  /** In the path bar: how the line is drawn (draw, erase, straight, bend, bridge, width). */
  ways?(): HandButton[];
  /** In the path and ground bars: copy a path, undo, redo. */
  edits?(): HandButton[];
  /** A bar opens: its tool in hand, the last one used. */
  take?(bar: "path" | "ground" | "mono"): void;
  /** A window covers `win`: when the building `p` is under it, the view slides until it stands beside it. */
  keepInSight?(p: { x: number; y: number }, win: { x: number; w: number }): void;
  /** Empties the hand. */
  drop?(): void;
  /** The kind of path in hand, and another one. */
  pathKind?(): PathKind | "canal" | "ground" | "mono" | null;
  /** The monorail tool: in hand, what it does and at which level; another choice; its drawing buttons. */
  mono?(): { on: boolean; use: MonoUse; level: MonoLevel };
  pickMono?(pick: { use?: MonoUse; level?: MonoLevel }): void;
  monoWays?(): HandButton[];
  /** The monorail depot in hand, to be put on the map; the window of the trains. */
  pickDepot?(): void;
  openTrains?(): void;
  /** The ground tools: the one in hand, the paint, the brush and the widest known. */
  ground?(): { tool: GroundTool | null; coat: number; size: number; max: number };
  pickGround?(tool: GroundTool): void;
  pickCoat?(coat: number): void;
  resizeBrush?(step: 1 | -1): void;
  pickPath?(kind: PathKind | "canal"): void;
  /** The bridges to come are high (boats pass under), and the other way. */
  highBridge?(): boolean;
  raiseBridges?(on: boolean): void;
  /** Camera on a tile. */
  look?(x: number, y: number): void;
  zoom?(step: 1 | -1): void;
  /** The game menu: pause, options, saves. */
  menu?(): void;
  options?(): void;
  /** The beautiful effects: on now, and the switch. */
  effects?: { on(): boolean; toggle(): void };
  /** Keys of this page alone, shown with the others: [key, what it does]. */
  keys?: [string, string][];
  /** Leaves the game for the creative tools. */
  create?(): void;
}

/** What a strip is drawn from. */
export interface StripView {
  s: GameState;
  rules: Rules;
  say: Say;
  on: HudHandlers;
  shell: ShellHost;
  /** The tool in hand: a building, "path" or null. */
  tool: string | null;
  /** The panel of the trains, beside the bar of the trains. */
  trains?: {
    open: boolean;
    openPanel(): void;
    /** A tool of the bar is taken: the panel folds away. */
    fold(): void;
    /** The lines stay drawn on the map with the panel shut. */
    show: boolean;
    toggleShow(): void;
  };
  /** Says something on the screen. */
  message?(text: string): void;
  /** Opens the bag where tools are made. */
  makeTool?(): void;
}
