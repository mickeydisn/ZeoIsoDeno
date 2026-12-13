/// <reference lib="dom" />
/** The loaded sheets (decoded PNGs) and the rows cut from them. */
import { errorText } from "../../../core/web/fsAccess.ts";
import { ROW_H, ROW_W } from "../constants.ts";
import { rowKey } from "../model/config.ts";
import type { LoadedSheet, RowSlice, SheetImage } from "../types.ts";

export interface SheetEntry {
  /** File name, relative to the input path. */
  name: string;
  file: File;
}

async function decodeImage(file: File): Promise<SheetImage> {
  if (typeof createImageBitmap === "function") return await createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Could not decode " + file.name));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Rows of a sheet: every full 224px band, or one row if the sheet is shorter. */
export function rowCount(sheetH: number): number {
  return sheetH >= ROW_H ? Math.floor(sheetH / ROW_H) : sheetH > 0 ? 1 : 0;
}

export class SheetLibrary {
  readonly rows = new Map<string, RowSlice>();
  readonly sheets = new Map<string, LoadedSheet>();

  get size(): number {
    return this.rows.size;
  }

  row(file: string, index: number): RowSlice | undefined {
    return this.rows.get(rowKey(file, index));
  }

  has(file: string, index: number): boolean {
    return this.rows.has(rowKey(file, index));
  }

  /** Names of the loaded sheets. */
  files(): string[] {
    return [...this.sheets.keys()];
  }

  /** Frees the decoded images. */
  clear(): void {
    for (const sheet of this.sheets.values()) {
      if ("close" in sheet.image) sheet.image.close();
    }
    this.rows.clear();
    this.sheets.clear();
  }

  /** Replaces the library with `entries`. Returns the rows found and the decode failures. */
  async load(entries: SheetEntry[]): Promise<{ rows: RowSlice[]; failures: string[] }> {
    this.clear();
    const rows: RowSlice[] = [];
    const failures: string[] = [];
    for (const entry of entries) {
      try {
        const image = await decodeImage(entry.file);
        const { width, height } = image;
        this.sheets.set(entry.name, { file: entry.name, image, width, height });
        for (let index = 0; index < rowCount(height); index++) {
          const slice = { file: entry.name, index, width: ROW_W, height: ROW_H, sheetW: width, sheetH: height };
          this.rows.set(rowKey(entry.name, index), slice);
          rows.push(slice);
        }
      } catch (error) {
        failures.push(entry.name + ": " + errorText(error));
      }
    }
    return { rows, failures };
  }
}
