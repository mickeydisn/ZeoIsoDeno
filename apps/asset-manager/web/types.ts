/** Asset Manager app types: the API state. The model types are the engine's. */
import type { SheetInfo, TypeAssetGroupConfig } from "../../lib/engine/asset/manager/types.ts";

export * from "../../lib/engine/asset/manager/types.ts";

/** GET /asset-manager/api/state */
export interface ServerState {
  imageDir: string;
  confDir: string;
  version: number;
  images: SheetInfo[];
  configs: { name: string; config: TypeAssetGroupConfig }[];
}
