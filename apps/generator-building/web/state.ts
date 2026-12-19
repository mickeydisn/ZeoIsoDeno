import type {
  BuildingConfig,
  Point,
} from "@iso-engine/generator/building/types.ts";
import type { GenerationSuccess } from "@iso-engine/generator/building/generate/generator.ts";
import type { LinkRef } from "@iso-engine/generator/building/config/mutations.ts";
import type { Bounds } from "./ui/gridView.ts";
import { createDefaultConfig } from "@iso-engine/generator/building/config/defaultConfig.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";

/** Mutable editor state shared by all panels. */
export interface EditorState {
  cfg: BuildingConfig;
  /** Name of the file the config was opened from / saved to ("" = none, set by the Files panel). */
  file: string;
  /** Config before the last import ("Undo import"), cleared when a file is opened. */
  undo: { json: string; label: string } | null;
  /** Cell keys ("x,y") forced to X X X X. */
  blocked: Set<string>;
  start: Point;
  /** Last generation, or null when it failed. */
  result: GenerationSuccess | null;
  /** Canvas bounds of the last result, kept fixed while replaying. */
  bounds: Bounds | null;
  /** `data-open` keys of the open <details> in the left column. */
  openSections: Set<string>;
  /** Link selected in the layer graph. */
  selectedLink: LinkRef | null;
  /** Grid coordinates of the canvas' top-left cell, set by the last draw. */
  origin: Point | null;
}

/** Re-render / regenerate hooks the panels call after editing the state. */
export interface EditorContext {
  state: EditorState;
  /** Rebuild every panel, then regenerate. Use after structural edits. */
  rerender(): void;
  /** Rebuild the layer graph and the link list only (no regeneration). */
  rerenderGraph(): void;
  /** Keep panels as they are (input focus stays), refresh JSON and regenerate. */
  sync(): void;
  /** Regenerate the layout from the current config. */
  regenerate(): void;
  /** Redraw the last layout (display options or replay step changed). */
  redraw(): void;
}

export function createInitialState(): EditorState {
  return {
    cfg: normalizeConfig(createDefaultConfig()),
    file: "",
    undo: null,
    blocked: new Set(),
    start: { x: 0, y: 0 },
    result: null,
    bounds: null,
    // Every rendered section starts closed (side menu rule: Generate is open).
    openSections: new Set(),
    selectedLink: null,
    origin: null,
  };
}
