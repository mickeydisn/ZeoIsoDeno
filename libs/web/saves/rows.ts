/** The lines of the saves panel: each file with what this browser holds of it, and the browser games not on file. */
import { contentHash, type SaveGame, type SaveMeta } from "../../engine/saves/format.ts";
import { type BrowserSave, compare, type Where } from "./flow.ts";
import type { Link } from "./links.ts";

export interface Row {
  game: SaveGame;
  file?: SaveMeta;
  browser?: BrowserSave;
  /** With both: how they compare. */
  where?: Where;
}

/** A browser game goes with its auto file, and with a named save that holds just the same. */
export function rowsOf(files: SaveMeta[], browser: BrowserSave[], linked: Record<string, Link>): Row[] {
  const rows: Row[] = files.map((file) => ({ game: file.game, file }));
  const alone: Row[] = [];
  for (const save of browser) {
    const hash = contentHash(save.content), link = linked[save.key];
    let found = false;
    for (const row of rows) {
      const file = row.file!;
      const auto = !!link && !link.off && file.id === link.id;
      const same = file.game === save.game && file.hash === hash && file.land.id === save.land.id && !!file.land.free === !!save.land.free;
      if (!auto && !same) continue;
      Object.assign(row, { browser: save, where: compare(save.content, file, link) });
      found = true;
    }
    if (!found) alone.push({ game: save.game, browser: save });
  }
  return [...alone, ...rows.sort((a, b) => b.file!.updated.localeCompare(a.file!.updated))];
}
