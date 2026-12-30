/**
 * Where the 2D sheet of one building stands on disk. The panel of Voxel Building and bakeSheets.ts both ask it, so
 * they never disagree: the same picture (age and dress of the rules), every row, and the whole config. Pure.
 */
import { exportState, type ExportState } from "../../../asset/isoExport.ts";
import type { Dress } from "./levels/faces.ts";
import { isoSheet } from "./iso/sheet.ts";

/** What the rules say of a model (ruleModels): its first age, and the dress of its levels. */
export interface SheetWish {
  age: number;
  dress?: Dress;
}

export const wantedSheet = (id: string, wish?: SheetWish): ReturnType<typeof isoSheet> => isoSheet(id, wish && `4xBldAge${wish.age}`, wish?.dress);

/** The same JSON whatever the order of its keys. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);

/** `configText`: the Asset Manager config on disk; `png`: the sheet on disk (null when missing). */
export async function sheetState({ image, config }: ReturnType<typeof isoSheet>, configText: string | null, png: Uint8Array | null): Promise<ExportState> {
  // the whole sheet is compared: its rows are all the pictures of the model
  const state = await exportState({ config, label: config.images[0].label, row: 0, picture: image }, configText, png);
  // any other change of the config (a new key, another mgroup) makes it stale too
  return state === "exported" && stable(JSON.parse(configText!)) !== stable(JSON.parse(JSON.stringify(config))) ? "changed" : state;
}
