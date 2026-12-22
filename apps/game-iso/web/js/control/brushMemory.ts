/**
 * The brush settings, one per tool and remembered (decided for the 2D page: a plateau of 9 tiles does not make
 * the eraser 9 tiles wide). `store` is localStorage in the page, a plain object in the tests.
 */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

const KEY = "game-iso.brush";
type Saved = Record<string, { size?: number; strength?: number }>;

export class BrushMemory {
  private saved: Saved = {};

  constructor(private readonly store: KeyValueStore) {
    try {
      const read = JSON.parse(store.getItem(KEY) ?? "{}");
      if (read && typeof read === "object") this.saved = read;
    } catch { /* a broken value: start empty */ }
  }

  get(toolKey: string, what: "size" | "strength"): number | undefined {
    const v = this.saved[toolKey]?.[what];
    return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  }

  set(toolKey: string, what: "size" | "strength", value: number): void {
    this.saved[toolKey] = { ...this.saved[toolKey], [what]: value };
    this.store.setItem(KEY, JSON.stringify(this.saved));
  }
}
