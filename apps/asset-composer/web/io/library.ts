/// <reference lib="dom" />
/** The loaded sheets (decoded PNGs) and the rows (assets) cut from them by their layout. */
import { errorText } from "../../../../libs/web/fsAccess.ts";
import { ROW_H } from "@iso-engine/asset/composer/constants.ts";
import { rowKey } from "@iso-engine/asset/composer/config.ts";
import {
  type Layout,
  layoutGeometry,
  unitCount,
} from "@iso-engine/asset/composer/layout.ts";
import type { LoadedSheet, RowSlice, SheetImage } from "../types.ts";

export interface SheetEntry {
  /** File name, relative to the input path. */
  name: string;
  file: File;
}

async function decodeImage(file: File): Promise<SheetImage> {
  if (typeof createImageBitmap === "function") {
    return await createImageBitmap(file);
  }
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

/** Rows of a default-layout sheet: every full 224px band, or one row if the sheet is shorter. */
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

  /** Replaces the sheets with `entries` (decoded, not cut yet: see cut()). Returns the decode failures. */
  async load(entries: SheetEntry[]): Promise<string[]> {
    this.clear();
    const failures: string[] = [];
    for (const entry of entries) {
      try {
        const image = await decodeImage(entry.file);
        const { width, height } = image;
        this.sheets.set(entry.name, { file: entry.name, image, width, height });
      } catch (error) {
        failures.push(entry.name + ": " + errorText(error));
      }
    }
    return failures;
  }

  /** Cuts every sheet into rows by its layout. Returns all the rows. */
  cut(layoutOf: (file: string) => Layout): RowSlice[] {
    this.rows.clear();
    const rows: RowSlice[] = [];
    for (const sheet of this.sheets.values()) {
      const layout = layoutOf(sheet.file);
      const { width, height } = layoutGeometry(layout);
      for (let index = 0; index < unitCount(sheet.height, layout); index++) {
        const slice = {
          file: sheet.file,
          index,
          layout,
          width,
          height,
          sheetW: sheet.width,
          sheetH: sheet.height,
        };
        this.rows.set(rowKey(sheet.file, index), slice);
        rows.push(slice);
      }
    }
    return rows;
  }
}
