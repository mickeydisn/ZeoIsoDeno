/** Sheet Editor app types: the API state. The config types are the engine's. */
import type { DirConfig } from "../../../libs/engine/asset/sheet/types.ts";

export * from "../../../libs/engine/asset/sheet/types.ts";

/** A source PNG of a folder (server state). */
export interface SheetFile {
  name: string;
  width: number;
  height: number;
  /** <name>_fixed.png exists. */
  fixed: boolean;
  /** Only <name>_fixed.png exists: it is read as the source, and copied to <name>.png on save. */
  onlyFixed?: boolean;
}

export interface SourceDir {
  dir: string;
  files: SheetFile[];
  /** The config, with an entry for every file (created or completed on load). */
  config: DirConfig;
  /** Files found on this load that the config did not have. */
  added: string[];
  /** Sheets of the config whose PNG is gone (kept in the config). */
  missing: string[];
  /** The config file could not be read (left as is, not rewritten). */
  error?: string;
}

/** GET /asset-sheet-editor/api/state. */
export interface ServerState {
  root: string;
  confDir: string;
  dirs: SourceDir[];
}
