/**
 * Main colours of a sheet: k-means in OKLab (colourDist weights) on a sample
 * of its opaque pixels, seeded so the same sheet always gives the same
 * palette. Each colour says which part holds most of its pixels, so a
 * colour that no part (or the wrong one) takes is easy to spot and to add
 * as a seed.
 * Pure (no DOM).
 */
import { kmeansLab } from "./clean.ts";
import { labToHex } from "./color.ts";
import type { SheetImage } from "./segment.ts";

export interface PaletteColour {
  hex: string;
  /** Share of the opaque pixels, 0..1. */
  share: number;
  /** Label (0: no part, i + 1: parts[i]) of most of its pixels. */
  label: number;
  /** The sampled pixels of the colour (indices in the sheet), for relabelPalette. */
  pixels: Int32Array;
}

/** Sets each colour's label from new part masks (the clusters stay the same). */
export function relabelPalette(palette: PaletteColour[], labels: Uint8Array): void {
  for (const c of palette) {
    const votes = new Map<number, number>();
    for (const p of c.pixels) votes.set(labels[p], (votes.get(labels[p]) ?? 0) + 1);
    let top = -1;
    for (const [l, n] of votes) if (n > top) top = n, c.label = l;
  }
}

export function sheetPalette(
  img: SheetImage,
  lab: Float32Array,
  labels: Uint8Array | null,
  k = 20,
  alphaMin = 200,
  sampleSize = 24000,
): PaletteColour[] {
  const opaque: number[] = [];
  for (let p = 0; p < img.width * img.height; p++) if (img.data[p * 4 + 3] >= alphaMin) opaque.push(p);
  if (!opaque.length) return [];
  const { centres, k: found, sample, assign } = kmeansLab(lab, opaque, k, 7, sampleSize);
  const members: number[][] = Array.from({ length: found }, () => []);
  for (let i = 0; i < sample.length; i++) members[assign[i]].push(sample[i]);
  const out: PaletteColour[] = [];
  for (let j = 0; j < found; j++) {
    if (!members[j].length) continue;
    out.push({
      hex: labToHex(centres[j * 3], centres[j * 3 + 1], centres[j * 3 + 2]),
      share: members[j].length / sample.length,
      label: 0,
      pixels: Int32Array.from(members[j]),
    });
  }
  if (labels) relabelPalette(out, labels);
  return out.sort((a, b) => b.share - a.share);
}
