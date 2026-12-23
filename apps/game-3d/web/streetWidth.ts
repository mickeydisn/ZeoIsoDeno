/// <reference lib="dom" />
/**
 * A street in one gesture: with the stone path in hand (town of pale stone opened), one click chooses the width,
 * and the drag lays roadway and pavements at once. The pavements, lamps and trees draw themselves (streetSheet.ts).
 */
import { STREET_UNLOCK, widen, WIDTHS } from "@iso-engine/game/streetWidth.ts";

export { STREET_UNLOCK, widen, WIDTHS };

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
