/** Opens the sheets in their turn: a whole town at once stopped the game for a second. */
import { log } from "@iso-engine/core/log.ts";
import { PHONE, type Sheet } from "./sheetFile.ts";

/** Sheets opened at the same time, and their megabytes. */
const AT_ONCE = PHONE ? 1 : 3, AT_ONCE_MB = 170;

export class SheetQueue {
  private waiting: Sheet[] = [];
  private opening = 0;
  private openingMB = 0;

  constructor(private open: (sheet: Sheet) => Promise<void>) {}

  /** The sheets asked for that are not there yet. */
  get left(): number {
    return this.waiting.length + this.opening;
  }

  add(sheet: Sheet): void {
    if (sheet.state !== "known") return;
    sheet.state = "waiting";
    this.waiting.push(sheet);
    this.next();
  }

  /** Not wanted any more, when not opening yet. */
  drop(sheet: Sheet): void {
    if (sheet.state === "waiting") this.waiting.splice(this.waiting.indexOf(sheet), 1), sheet.state = "known";
  }

  private next(): void {
    while (this.waiting.length && (!this.opening || (this.opening < AT_ONCE && this.openingMB + this.waiting[0].mb <= AT_ONCE_MB))) {
      const sheet = this.waiting.shift()!;
      const { mb } = sheet;
      this.opening++;
      this.openingMB += mb;
      sheet.state = "loading";
      this.open(sheet).catch((e) => {
        sheet.state = "failed";
        log.error(`Sheet not loaded: ${sheet.url}`, e);
      }).finally(() => {
        this.opening--;
        this.openingMB -= mb;
        this.next();
      });
    }
  }
}
