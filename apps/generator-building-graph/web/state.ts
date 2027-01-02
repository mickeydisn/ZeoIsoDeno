import type {
  BuildingConfig,
  Point,
} from "@iso-engine/generator/building/types.ts";
import type { GenerationSuccess } from "@iso-engine/generator/building/generate/generator.ts";
import type { Bounds } from "./ui/gridView.ts";
import { createDefaultConfig } from "@iso-engine/generator/building/config/defaultConfig.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";

/** State of the page shared by all panels. */
export interface EditorState {
  cfg: BuildingConfig;
  /** Cell keys ("x,y") forced to X X X X. */
  blocked: Set<string>;
  start: Point;
  /** Last generation, or null when it failed. */
  result: GenerationSuccess | null;
  /** Canvas bounds of the last result, kept fixed while replaying. */
  bounds: Bounds | null;
  /** Grid coordinates of the canvas' top-left cell, set by the last draw. */
  origin: Point | null;
}

/** Regenerate / redraw hooks the panels call. */
export interface EditorContext {
  state: EditorState;
  /** Regenerate the layout from the graph shown. */
  regenerate(): void;
  /** Redraw the last layout (display options or replay step changed). */
  redraw(): void;
}

export function createInitialState(): EditorState {
  return {
    cfg: normalizeConfig(createDefaultConfig()),
    blocked: new Set(),
    start: { x: 0, y: 0 },
    result: null,
    bounds: null,
    origin: null,
  };
}
