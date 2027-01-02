/** A drawing of a sheet of the game, moving when the sheet has several frames of it. */
import { applySufix } from "@iso-engine/asset/sufix.ts";
import { h } from "../../../../libs/web/dom.ts";
import type { Pic } from "./thing.ts";

interface SheetConfig {
  src: string;
  imgWidth: number;
  imgHeight: number;
  imgType?: string;
  images: { row?: number; col?: number; label: string; frames?: number }[];
}

let sheets: Record<string, SheetConfig> = {};
export const useSheets = (all: Record<string, unknown>) => void (sheets = all as Record<string, SheetConfig>);
export const hasPic = (p: Pic): boolean => !!sheets[p.sheet]?.images.some((i) => i.label === p.label);
export const labelsOf = (sheet: string): string[] => sheets[sheet]?.images.map((i) => i.label) ?? [];

const loaded = new Map<string, Promise<HTMLImageElement>>();
const load = (src: string) => loaded.get(src) ?? loaded.set(src, new Promise((done, fail) => {
  const img = new Image();
  img.onload = () => done(img), img.onerror = fail, img.src = `/img/asset-opti/${src}`;
})).get(src)!;

/** The row facing south-east, in the sheets drawn in eight directions. */
const FACING = 3;

export function sprite(p: Pic | undefined, size: number): HTMLElement {
  const canvas = h("canvas", { class: "sprite", width: size, height: size, style: { width: `${size}px`, height: `${size}px` } });
  const cfg = p && sheets[p.sheet], image = cfg?.images.find((i) => i.label === p!.label);
  if (!cfg || !image) return canvas;
  const { imgWidth: w, imgHeight: hh } = cfg, frames = image.frames ?? 1, y = ((image.row ?? 0) + (cfg.imgType === "anim" ? FACING : 0)) * hh;
  void load(cfg.src).then((img) => {
    // the frames side by side, in the colours of the land; then the empty margin round the drawing is left out, the same for every frame
    const strip = document.createElement("canvas");
    strip.width = w * frames, strip.height = hh;
    const a = strip.getContext("2d", { willReadFrequently: true })!;
    for (let f = 0; f < frames; f++) a.drawImage(img, ((image.col ?? 0) + f) * w, y, w, hh, f * w, 0, w, hh);
    const tinted = a.getImageData(0, 0, strip.width, hh);
    if (applySufix(tinted.data, p!.filter)) a.putImageData(tinted, 0, 0);
    // one picture of them all, for the margin
    const all = document.createElement("canvas");
    all.width = w, all.height = hh;
    const o = all.getContext("2d")!;
    for (let f = 0; f < frames; f++) o.drawImage(strip, f * w, 0, w, hh, 0, 0, w, hh);
    const data = o.getImageData(0, 0, w, hh).data;
    let x0 = w, y0 = hh, x1 = 0, y1 = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 20) continue;
      const px = (i >> 2) % w, py = Math.floor((i >> 2) / w);
      x0 = Math.min(x0, px), x1 = Math.max(x1, px + 1), y0 = Math.min(y0, py), y1 = Math.max(y1, py + 1);
    }
    if (x1 <= x0) return;
    const k = Math.min(1, size / (x1 - x0), size / (y1 - y0)), dw = (x1 - x0) * k, dh = (y1 - y0) * k, ctx = canvas.getContext("2d")!;
    const draw = (f: number) => (ctx.clearRect(0, 0, size, size), ctx.drawImage(strip, f * w + x0, y0, x1 - x0, y1 - y0, (size - dw) / 2, size - dh, dw, dh));
    draw(0);
    if (frames < 2) return;
    let f = 0, seen = false;
    const timer = setInterval(() => {
      if (canvas.isConnected) seen = true, draw(f = (f + 1) % frames);
      else if (seen) clearInterval(timer);
    }, 150);
  }, () => {});
  return canvas;
}
