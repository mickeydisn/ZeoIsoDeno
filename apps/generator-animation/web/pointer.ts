/// <reference lib="dom" />
/** Animation Variants: the pointer on the sheet (what a pixel belongs to, picking colours). */
import { colourDist, hexToLab } from "@iso-engine/generator/anim/color.ts";
import { type PointerInfo } from "./ui/stage.ts";
import { cleaned } from "./sheets.ts";
import { edited, selectPart, showPartPanel } from "./panels.ts";
import { addSeed } from "./editing.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ sheet pointer

export function pixelInfo(app: AnimGenApp, x: number, y: number) {
  const sheet = app.sheet;
  if (!sheet?.seg) return null;
  // What the parts are found in: the denoised pixels.
  const { img, lab } = cleaned(app, sheet);
  const p = y * img.width + x;
  const d = img.data;
  const hex = `#${
    [0, 1, 2].map((c) => d[p * 4 + c].toString(16).padStart(2, "0")).join("")
  }`;
  const cell = sheet.seg.cells.find((c) =>
    x >= c.x && x < c.x + sheet.seg!.cellW && y >= c.y &&
    y < c.y + sheet.seg!.cellH
  );
  return {
    p,
    hex,
    alpha: d[p * 4 + 3],
    label: sheet.seg.labels[p],
    cell,
    lab: [lab[p * 3], lab[p * 3 + 1], lab[p * 3 + 2]],
  };
}

/** colourDist of a pixel's OKLab to a seed: the measure the masks use. */
export function distTo(app: AnimGenApp, lab: number[], hex: string): number {
  const l = hexToLab(hex);
  return colourDist(lab[0], lab[1], lab[2], l[0], l[1], l[2]);
}

export function onHover(app: AnimGenApp, at: PointerInfo | null): void {
  if (!at) {
    app.el.stageHint.textContent = app.timing
      ? `${app.sheet?.seg?.cells.length ?? 0} cells · ${app.timing}`
      : "";
    return;
  }
  const info = pixelInfo(app, at.x, at.y);
  if (!info) return;
  const part = info.label ? app.v.parts[info.label - 1] : null;
  const sel = app.part();
  let near = "";
  if (sel && info.alpha && sel.rule.seeds.length) {
    const d = Math.min(
      ...sel.rule.seeds.map((s) => distTo(app, info.lab, s)),
    );
    near = ` · ${sel.name} ${d.toFixed(1)} / ${sel.rule.tol}`;
  }
  let rel = "";
  if (info.cell?.box) {
    const b = info.cell.box;
    rel = ` · band ${
      ((at.y - info.cell.y + 0.5 - b.top) / Math.max(1, b.bottom - b.top))
        .toFixed(2)
    }`;
  }
  const where = info.cell ? `${info.cell.dir} f${info.cell.col}` : "";
  app.el.stageHint.textContent = info.alpha
    ? `${at.x},${at.y} ${where} · ${info.hex} α${info.alpha} · ${
      part ? part.name : "no part"
    }${rel}${near}`
    : `${at.x},${at.y} ${where} · empty`;
}

export function onSheetClick(app: AnimGenApp, at: PointerInfo): void {
  const info = pixelInfo(app, at.x, at.y);
  if (!info || !info.alpha) return;
  const p = app.part();
  if (at.alt && p) {
    // Remove the seed closest to app colour.
    if (!p.rule.seeds.length) return;
    let best = 0, bestD = Infinity;
    p.rule.seeds.forEach((s, i) => {
      const d = distTo(app, info.lab, s);
      if (d < bestD) bestD = d, best = i;
    });
    const [gone] = p.rule.seeds.splice(best, 1);
    showPartPanel(app);
    edited(app);
    return app.status(`${gone} removed from ${p.name}.`);
  }
  if (at.shift || app.picking) return addSeed(app, info.hex);
  if (info.label) selectPart(app, info.label - 1);
}
