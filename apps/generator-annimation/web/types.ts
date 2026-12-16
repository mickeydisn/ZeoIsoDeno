/** Types of the Animation Variants app: the engine's, then the API state and the view. */
import type { Variant } from "../../../libs/engine/generator/anim/types.ts";

export * from "../../../libs/engine/generator/anim/types.ts";

/** A reference sheet. */
export interface SourceSheet {
  file: string;
  width: number;
  height: number;
}

export interface ServerState {
  refDir: string;
  confDir: string;
  /** Folder the exports go in (each variant names its sub-folder). */
  exportRoot: string;
  sources: SourceSheet[];
  variants: Record<string, Variant>;
  /** Variant files that could not be read (they are left untouched). */
  errors: string[];
}

/** What the sheet canvas shows. */
export type ViewMode = "result" | "original" | "mask";
