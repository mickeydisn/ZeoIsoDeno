/// <reference lib="dom" />
/**
 * A street in one gesture: with the stone path in hand (town of pale stone opened), one click chooses the width,
 * and the drag lays roadway and pavements at once. The pavements, lamps and trees draw themselves (streetSheet.ts).
 */
import type { Point } from "@iso-engine/game/types.ts";

export const WIDTHS = [["Sentier", 1], ["Ruelle", 2], ["Rue", 3], ["Boulevard", 6]] as const;
export const STREET_UNLOCK = "ville_pierre";

/** The tiles of a band `width` wide along the drawn line (each tile once, the line's own first). Pure. */
export function widen(line: Point[], width: number): Point[] {
  const seen = new Set<string>(), out: Point[] = [];
  const low = -Math.floor((width - 1) / 2), add = (x: number, y: number) => {
    if (!seen.has(`${x},${y}`)) seen.add(`${x},${y}`), out.push({ x, y });
  };
  for (const t of line) add(t.x, t.y);
  for (const t of line) for (let dy = 0; dy < width; dy++) for (let dx = 0; dx < width; dx++) add(t.x + low + dx, t.y + low + dy);
  return out;
}

/** The row of buttons above the bar; `choose` is told the width clicked. */
export class WidthPicker {
  private box: HTMLDivElement | null = null;
  width = 1;
  /** The switch of the houses that grow by themselves: told the new value. */
  grow = { on: true, set: (_on: boolean) => {} };

  show(on: boolean): void {
    if (!on) return void (this.box?.remove(), this.box = null);
    if (this.box) return;
    const box = this.box = document.createElement("div");
    box.className = "street-widths";
    box.style.cssText = "position:fixed;left:50%;bottom:92px;transform:translateX(-50%);display:flex;gap:6px;z-index:30";
    for (const [name, width] of WIDTHS) {
      const b = document.createElement("button");
      b.textContent = name;
      b.dataset.width = String(width);
      b.onclick = () => (this.width = width, this.paint());
      box.append(b);
    }
    const g = document.createElement("button");
    g.className = "grow";
    g.onclick = () => (this.grow.on = !this.grow.on, this.grow.set(this.grow.on), this.paint());
    box.append(g);
    document.body.append(box);
    this.paint();
  }

  private paint(): void {
    for (const b of this.box?.querySelectorAll("button") ?? []) {
      if (b.className === "grow") b.textContent = this.grow.on ? "Maisons : elles grandissent" : "Maisons : sans changement";
      b.style.cssText = `padding:8px 14px;border-radius:6px;cursor:pointer;color:#f2ead8;border:2px solid ${+b.dataset.width! === this.width ? "#ffd36b" : "#555"};background:#2b2b2bee;font:600 15px system-ui`;
    }
  }
}
