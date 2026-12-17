/**
 * Animation Variants engine: colours, the variant model, the part masks and
 * the rendering, on a small synthetic character drawn with the reference
 * colours (the real sheets: generator-annimation/tests).
 *
 *   deno test -A libs
 */
import { assert, assertAlmostEquals, assertEquals, assertNotEquals } from "@std/assert";
import { ASSET_CELL_H, ASSET_CELL_W } from "../../../../../iso-config/Constant.ts";
import { colourDist, hexToLab, hexToRgb, labImage, labToHex, normHex, rgbToHex } from "../color.ts";
import {
  defaultVariant,
  exportName,
  formatVariant,
  normalizeVariant,
  segmentKey,
  slugId,
  uniqueId,
  validateVariant,
} from "../model.ts";
import { cleanSheet } from "../clean.ts";
import { createRng as rng } from "../../../core/rng.ts";
import { sheetPalette } from "../palette.ts";
import { maskSheet, outline, renderSheet } from "../render.ts";
import { tidyCell } from "../tidy.ts";
import { type SheetImage, segmentSheet, sheetGrid } from "../segment.ts";
import type { Variant } from "../types.ts";

// ---------------------------------------------------------------- a synthetic character

type Rect = [x0: number, y0: number, x1: number, y1: number, hex: string];

/**
 * One cell (192 x 224) of a front view: body box from y 100 (top of the
 * hair) to 210 (soles), with the reference colours of each part.
 */
const FIGURE: Rect[] = [
  [76, 100, 116, 120, "#fa936c"], // hair
  [76, 120, 116, 140, "#f6e4c9"], // skin
  [84, 126, 88, 130, "#b04530"], // eye
  [104, 126, 108, 130, "#b04530"], // eye
  [70, 140, 122, 150, "#ef9730"], // jacket
  [76, 150, 116, 170, "#dee2e1"], // shirt
  [64, 150, 72, 170, "#404551"], // glove
  [120, 150, 128, 170, "#404551"], // glove
  [78, 170, 114, 195, "#81858f"], // pants
  [78, 195, 114, 210, "#2a2f39"], // boots
];

/** A stick held across the body and above the head. */
const STICK: Rect = [95, 60, 98, 200, "#b8875a"];

function sheet(rects: Rect[], rows = 1, cols = 1): SheetImage {
  const width = cols * ASSET_CELL_W, height = rows * ASSET_CELL_H;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [x0, y0, x1, y1, hex] of rects) {
        const [R, G, B] = hexToRgb(hex);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const o = ((r * ASSET_CELL_H + y) * width + c * ASSET_CELL_W + x) * 4;
            data[o] = R, data[o + 1] = G, data[o + 2] = B, data[o + 3] = 255;
          }
        }
      }
    }
  }
  return { width, height, data };
}

const at = (img: SheetImage, x: number, y: number) => {
  const o = (y * img.width + x) * 4;
  return [...img.data.subarray(o, o + 4)];
};
const pixel = (data: Uint8ClampedArray, width: number, x: number, y: number) => {
  const o = (y * width + x) * 4;
  return [...data.subarray(o, o + 4)];
};

function masks(img: SheetImage, v: Variant = defaultVariant()) {
  const lab = labImage(img.data);
  const seg = segmentSheet(img, lab, v);
  const partAt = (x: number, y: number) => {
    const l = seg.labels[y * img.width + x];
    return l ? v.parts[l - 1].id : "";
  };
  return { lab, seg, partAt };
}

// ---------------------------------------------------------------- colour

Deno.test("color: hex, OKLab round trip, distance", () => {
  assertEquals(normHex("FA936C"), "#fa936c");
  assertEquals(normHex("#abc"), null);
  assertEquals(rgbToHex(...hexToRgb("#3a6ee8")), "#3a6ee8");
  for (const hex of ["#fa936c", "#20252d", "#f0f4f3", "#000000", "#ffffff"]) assertEquals(labToHex(...hexToLab(hex)), hex);
  const [L, a, b] = hexToLab("#fa936c");
  assertEquals(colourDist(L, a, b, L, a, b), 0);
  // Shading (same hue, darker) is nearer than another hue at the same lightness.
  const dark = hexToLab("#d87251"), other = hexToLab("#d8a051");
  assert(colourDist(L, a, b, ...dark) > 0);
  assert(colourDist(...hexToLab("#d87251"), ...hexToLab("#c06048")) < colourDist(...dark, ...other));
});

// ---------------------------------------------------------------- model

Deno.test("model: normalize clamps, makes ids unique, keeps references valid", () => {
  const v = normalizeVariant({
    name: "bad name!",
    parts: [
      { id: "hair", name: "Hair", group: "head", rule: { seeds: ["#FA936C", "nope", "#fa936c"], tol: 999, band: [0.9, 0.1], dirs: ["N", "X"] } },
      { id: "hair", name: "Hair 2", group: "nowhere", rule: { inside: "ghost" }, look: { hue: 500, color: "red", shade: -5 } },
      { name: "Eyes!", group: "head", rule: { inside: "hair" } },
    ],
    groups: [{ id: "head", scaleX: 10, anchor: "middle" }],
    style: { pixelate: 0, filter: "cubic" },
    exportDir: "../x",
  }, "hero");
  assertEquals(v.name, "hero");
  assertEquals(v.parts.map((p) => p.id), ["hair", "hair-2", "eyes"]);
  assertEquals(v.parts[0].rule.seeds, ["#fa936c"]);
  assertEquals(v.parts[0].rule.tol, 60);
  assertEquals(v.parts[0].rule.band, [0.1, 0.9]);
  assertEquals(v.parts[0].rule.dirs, ["N"]);
  assertEquals(v.parts[1].rule.inside, null);
  assertEquals(v.parts[1].look, { hide: false, fill: false, color: null, hue: 180, sat: 0, light: 0, shade: 0 });
  assertEquals(v.parts[2].rule.inside, "hair");
  assertEquals(v.groups.map((g) => g.id), ["head", "nowhere"]);
  assertEquals(v.groups[0].scaleX, 4);
  assertEquals(v.groups[0].anchor, "center");
  assertEquals(v.style.pixelate, 1);
  assertEquals(v.style.filter, "nearest");
  assertEquals(v.exportDir, "perso-variants");
});

Deno.test("model: the default variant is stable through format and normalize", () => {
  const v = defaultVariant("hero");
  const text = formatVariant(v);
  assertEquals(normalizeVariant(JSON.parse(text), "hero"), v);
  assertEquals(formatVariant(normalizeVariant(JSON.parse(text), "hero")), text);
  assert(text.includes('"seeds": ["#'), "seed lists on one line");
  assertEquals(validateVariant("hero", v), []);
  assertEquals(validateVariant("a b", { parts: 3 }).length, 2);
});

Deno.test("model: ids, names, segment key", () => {
  assertEquals(slugId("Eyes & Mouth"), "eyes-mouth");
  assertEquals(slugId("!!!", "part"), "part");
  assertEquals(uniqueId("hair", ["hair", "hair-2"]), "hair-3");
  assertEquals(exportName("hero", "Gemini_Generated_Image_abc_fixed.png"), "hero-Gemini_Generated_Image_abc.png");
  assertEquals(exportName("hero", "walk cycle.png"), "hero-walk-cycle.png");
  const v = defaultVariant();
  const key = segmentKey(v);
  v.parts[0].look.color = "#ff0000";
  v.groups[0].scaleX = 2;
  assertEquals(segmentKey(v), key, "looks and sizes do not change the masks");
  v.parts[0].rule.tol = 20;
  assertNotEquals(segmentKey(v), key);
});

// ---------------------------------------------------------------- masks

Deno.test("segment: every part of the synthetic character is found", () => {
  // Five rows: N NE E SE S. The checks are on S, the front view.
  const img = sheet(FIGURE, 5, 1);
  const { seg, partAt: atAll } = masks(img);
  const S = 4 * ASSET_CELL_H;
  const partAt = (x: number, y: number) => atAll(x, S + y);
  assertEquals(sheetGrid(img.width, img.height), { cellW: 192, cellH: 224, cols: 1, rows: 5 });
  assertEquals(seg.cells.map((c) => c.dir), ["N", "NE", "E", "SE", "S"]);
  // The 0.5% cut on each side drops the outer column of the thin gloves.
  assertEquals(seg.cells[4].box, { top: 100, bottom: 210, left: 65, right: 127 });
  assertEquals(partAt(96, 110), "hair");
  assertEquals(partAt(96, 135), "skin");
  assertEquals(partAt(86, 128), "eyes");
  assertEquals(partAt(106, 128), "eyes");
  assertEquals(partAt(96, 145), "jacket");
  assertEquals(partAt(96, 160), "shirt");
  assertEquals(partAt(68, 160), "gloves", "navy at hand height");
  assertEquals(partAt(96, 180), "pants");
  assertEquals(partAt(96, 205), "boots", "the same navy at the feet");
  assertEquals(seg.counts[0], 0, "no opaque pixel left without a part");
});

Deno.test("segment: directions, bands and the inside rule", () => {
  // Row 0 is N: the backpack (light greys, N NE NW) takes the shirt's colour there.
  const img = sheet(FIGURE, 5, 1);
  const { partAt } = masks(img);
  assertEquals(partAt(96, 160), "backpack");
  assertEquals(partAt(96, 4 * ASSET_CELL_H + 160), "shirt", "row 4 is S: no backpack");
  // An eye colour on the shirt is not surrounded by skin: not an eye.
  const odd = sheet([...FIGURE, [92, 158, 96, 162, "#b04530"]]);
  assertNotEquals(masks(odd).partAt(93, 159), "eyes");
  // A stick (not in the body box) keeps the box and is the weapon, above the head too.
  const armed = sheet([...FIGURE, STICK]);
  const m = masks(armed);
  assertEquals(m.seg.cells[0].box?.top, 100);
  assertEquals(m.partAt(96, 70), "weapon");
  assertEquals(m.partAt(96, 160), "weapon");
});

Deno.test("segment: anti-aliased edges go with their part", () => {
  const img = sheet(FIGURE);
  // Half-transparent rim left of the hair, of a colour no part has.
  for (let y = 100; y < 120; y++) {
    const o = (y * img.width + 75) * 4;
    img.data.set([180, 40, 200, 110], o);
  }
  assertEquals(masks(img).partAt(75, 110), "hair");
});

Deno.test("segment: specks join the part around them, small gaps are filled", () => {
  const img = sheet([
    ...FIGURE,
    [92, 158, 94, 160, "#b8875a"], // a 2x2 speck of the stick colour inside the shirt
    [80, 176, 83, 179, "#00ff00"], // a 3x3 colour of no part inside the pants
    [96, 175, 108, 187, "#00ff00"], // 12x12: an unknown object, kept
    [30, 60, 32, 62, "#b4cddd"], // a spark of the effect, in the air
  ]);
  const off = defaultVariant();
  Object.assign(off.style, { speckle: 0, gaps: 0 });
  const raw = masks(img, off);
  assertEquals(raw.partAt(92, 158), "weapon");
  assertEquals(raw.partAt(81, 177), "");
  const m = masks(img);
  // (One row: N, where the light grey is the backpack.)
  assertEquals(m.partAt(92, 158), m.partAt(96, 165), "the part around the speck");
  assertEquals(m.partAt(81, 177), "pants");
  assertEquals(m.partAt(100, 180), "", "a large blob of no part stays");
  assertEquals(m.partAt(30, 60), "effect", "a speck in the air stays");
  assertEquals(m.partAt(86, 128), "eyes", "inside parts are small on purpose");
});

// ---------------------------------------------------------------- denoise

/** 50/50 mix of two hex colours, in sRGB (as a soft edge is). */
function mix(a: string, b: string): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(...A.map((v, i) => Math.round((v + B[i]) / 2)) as [number, number, number]);
}

const OPTS = { crisp: 10, denoise: 5, colours: 0, alphaMin: 24 };

Deno.test("clean: a blend seam takes a side, a dark line and the alpha stay", () => {
  const seam = mix("#ef9730", "#dee2e1");
  const img = sheet([
    ...FIGURE,
    [76, 150, 116, 151, seam], // soft edge between the jacket and the shirt
    [76, 190, 116, 191, "#20252d"], // a dark line across the pants
  ]);
  img.data[(130 * img.width + 70) * 4 + 3] = 120; // a half-transparent pixel
  const lab = labImage(img.data);
  assert(cleanSheet(img, lab, { ...OPTS, crisp: 0, denoise: 0 }).img === img, "every step off: the same sheet");
  const { img: out, lab: outLab } = cleanSheet(img, lab, OPTS);
  const jacket = at(sheet(FIGURE), 96, 145), shirt = at(sheet(FIGURE), 96, 160);
  const got = at(out, 96, 150);
  assert(JSON.stringify(got) === JSON.stringify(jacket) || JSON.stringify(got) === JSON.stringify(shirt), `seam pixel ${got}`);
  assertEquals(at(out, 96, 190), [...hexToRgb("#20252d"), 255], "a line of its own colour stays");
  for (let p = 3; p < img.data.length; p += 4) assertEquals(out.data[p], img.data[p]);
  // And the seam is no longer a part of its own.
  const v = defaultVariant();
  const seg = segmentSheet(out, outLab, v);
  assert(["jacket", "shirt"].includes(v.parts[seg.labels[150 * img.width + 96] - 1]?.id ?? ""));
});

Deno.test("clean: grain inside a face is smoothed, its edges kept; palette snap", () => {
  const img = sheet(FIGURE);
  const random = rng(3);
  for (let y = 150; y < 170; y++) {
    for (let x = 76; x < 116; x++) {
      const o = (y * img.width + x) * 4;
      for (let c = 0; c < 3; c++) img.data[o + c] += Math.round((random() - 0.5) * 12);
    }
  }
  const spread = (im: SheetImage) => {
    let sum = 0, sum2 = 0, n = 0;
    for (let y = 152; y < 168; y++) {
      for (let x = 78; x < 114; x++) {
        const g = im.data[(y * im.width + x) * 4 + 1];
        sum += g, sum2 += g * g, n++;
      }
    }
    return Math.sqrt(sum2 / n - (sum / n) ** 2);
  };
  const { img: out } = cleanSheet(img, labImage(img.data), OPTS);
  assert(spread(out) < spread(img) * 0.6, `${spread(out)} vs ${spread(img)}`);
  // The jacket just above the shirt keeps its colour.
  assertEquals(at(out, 96, 149), at(img, 96, 149));
  // Palette: 6 colours for the whole figure.
  const { img: few } = cleanSheet(img, labImage(img.data), { ...OPTS, colours: 6 });
  const seen = new Set<string>();
  for (let p = 0; p < few.data.length; p += 4) if (few.data[p + 3] >= 250) seen.add(few.data.slice(p, p + 3).join());
  assert(seen.size <= 6, `${seen.size} colours`);
});

// ---------------------------------------------------------------- render

Deno.test("render: the unchanged variant gives back the sheet", () => {
  const img = sheet([...FIGURE, STICK], 2, 2);
  const { lab, seg } = masks(img);
  const out = renderSheet(img, lab, seg, defaultVariant());
  assertEquals(out, img.data);
});

Deno.test("render: a new colour replaces the main tone and keeps the shading", () => {
  const img = sheet([...FIGURE, [76, 100, 116, 104, "#d87251"]]); // a darker band of hair
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  v.parts.find((p) => p.id === "hair")!.look.color = "#3060e0";
  const out = renderSheet(img, lab, seg, v);
  assertEquals(rgbToHex(...pixel(out, img.width, 96, 110).slice(0, 3) as [number, number, number]), "#3060e0");
  const dark = hexToLab(rgbToHex(...pixel(out, img.width, 96, 102).slice(0, 3) as [number, number, number]));
  assert(dark[0] < hexToLab("#3060e0")[0], "the shaded band stays darker");
  assert(dark[2] < -0.05, "and blue");
  assertEquals(pixel(out, img.width, 96, 160), at(img, 96, 160), "other parts unchanged");
});

Deno.test("render: hue, light and flat shading", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  const jacket = v.parts.find((p) => p.id === "jacket")!;
  jacket.look.light = 100;
  assertEquals(pixel(renderSheet(img, lab, seg, v), img.width, 96, 145).slice(0, 3), [255, 255, 255]);
  jacket.look.light = 0;
  jacket.look.hue = 180;
  const turned = pixel(renderSheet(img, lab, seg, v), img.width, 96, 145);
  assert(turned[2] > turned[0], "orange turned to blue");
});

Deno.test("render: a group scales around its anchor", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  const head = v.groups.find((g) => g.id === "head")!;
  head.scaleX = head.scaleY = 2; // anchor: bottom of the head (y 140)
  const out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 62)[3], 255, "the hair now starts at 140 - 2 * 40 = 60");
  assertEquals(pixel(out, img.width, 96, 58)[3], 0);
  assertEquals(pixel(out, img.width, 60, 80)[3], 255, "and is twice as wide (56..136)");
  assertEquals(pixel(out, img.width, 96, 180), at(img, 96, 180), "legs unchanged");
});

Deno.test("render: the whole character scales around its feet", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  v.style.scale = 0.5;
  const out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 209)[3], 255, "feet stay on the ground");
  assertEquals(pixel(out, img.width, 96, 156)[3], 255, "top of the hair: 210 - 110 / 2 = 155");
  assertEquals(pixel(out, img.width, 96, 153)[3], 0);
});

Deno.test("render: a hidden part, its hole filled inside the body only", () => {
  const img = sheet([...FIGURE, STICK]);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  const weapon = v.parts.find((p) => p.id === "weapon")!;
  weapon.look.hide = true;
  let out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 160)[3], 0, "a hole without fill");
  weapon.look.fill = true;
  out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 160), at(img, 90, 160), "filled with the shirt around it");
  assertEquals(pixel(out, img.width, 96, 70)[3], 0, "outside the body: nothing behind");
});

Deno.test("render: outline, pixelate, posterize", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  v.style.outline = 1;
  v.style.outlineColor = "#102030";
  let out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 75, 110), [0x10, 0x20, 0x30, 255]);
  assertEquals(pixel(out, img.width, 74, 110)[3], 0);
  v.style.outline = 0;
  v.style.pixelate = 4;
  v.style.posterize = 2;
  out = renderSheet(img, lab, seg, v);
  for (const c of pixel(out, img.width, 96, 110).slice(0, 3)) assert(c === 0 || c === 255);
  // outline() alone, on a 3 x 3 cell with one opaque pixel.
  const cell = new Uint8ClampedArray(9 * 4);
  cell.set([9, 9, 9, 255], 4 * 4);
  outline(cell, 3, 3, 1, [1, 2, 3]);
  assertEquals([...cell.subarray(4, 8)], [1, 2, 3, 255]);
  assertEquals(cell[3], 0, "corners: 4-neighbours only");
});

// ---------------------------------------------------------------- tidy (after the modifier)

/** A w x h RGBA cell filled with `hex`, then the rects drawn (hex null: transparent). */
function cell(w: number, h: number, hex: string | null, rects: [number, number, number, number, string | null][] = []): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  const paint = (x0: number, y0: number, x1: number, y1: number, c: string | null) => {
    const rgba = c ? [...hexToRgb(c), 255] : [0, 0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set(rgba, (y * w + x) * 4);
  };
  paint(0, 0, w, h, hex);
  for (const r of rects) paint(...r);
  return data;
}
const TIDY = { bridge: 2, islands: 4, stray: 10 };

Deno.test("tidy: an unchanged cell stays as it is", () => {
  const ref = cell(12, 12, null, [[2, 2, 10, 10, "#ef9730"], [5, 5, 6, 6, "#b04530"], [0, 0, 1, 1, "#ffffff"]]);
  const out = ref.slice();
  assertEquals(tidyCell(out, ref, 12, 12, TIDY), 0);
  assertEquals(out, ref);
});

Deno.test("tidy: cracks where the body was are bridged, from the closer side", () => {
  const ref = cell(12, 8, "#808080");
  const out = cell(12, 8, "#808080", [[0, 0, 5, 8, "#ff0000"], [5, 0, 7, 8, null], [7, 0, 12, 8, "#0000ff"]]);
  tidyCell(out, ref, 12, 8, TIDY);
  assertEquals(pixel(out, 12, 5, 3), [255, 0, 0, 255]);
  assertEquals(pixel(out, 12, 6, 3), [0, 0, 255, 255]);
  // 3 px across: wider than bridge, kept.
  const wide = cell(12, 8, "#808080", [[4, 0, 7, 8, null]]);
  tidyCell(wide, ref, 12, 8, TIDY);
  assertEquals(pixel(wide, 12, 5, 3)[3], 0);
  // Where the reference was empty too (between the legs): kept.
  const legs = cell(12, 8, null, [[0, 0, 5, 8, "#808080"], [7, 0, 12, 8, "#808080"]]);
  const moved = cell(12, 8, null, [[0, 0, 5, 8, "#ff0000"], [7, 0, 12, 8, "#ff0000"]]);
  tidyCell(moved, legs, 12, 8, TIDY);
  assertEquals(pixel(moved, 12, 5, 3)[3], 0);
});

Deno.test("tidy: crumbs the modifier made go, the reference's own stay", () => {
  const ref = cell(16, 16, null, [[2, 2, 10, 10, "#ef9730"], [14, 14, 15, 15, "#ffffff"]]);
  // A 2 px crumb cut off the body, and the spark of the reference recoloured.
  const out = cell(16, 16, null, [[2, 2, 10, 10, "#3060d0"], [12, 4, 13, 6, "#3060d0"], [14, 14, 15, 15, "#ffff00"]]);
  tidyCell(out, ref, 16, 16, TIDY);
  assertEquals(pixel(out, 16, 12, 4)[3], 0, "crumb removed");
  assertEquals(pixel(out, 16, 14, 14), [255, 255, 0, 255], "spark kept");
});

Deno.test("tidy: a crumb of another colour takes the colour around it, an eye stays", () => {
  // Reference: a jacket with a seam pixel close to it, and an eye that stands out.
  const ref = cell(16, 16, "#ef9730", [[4, 4, 6, 5, "#e8902d"], [11, 11, 12, 12, "#20252d"]]);
  // Recoloured: the seam pixels got the look of another part.
  const out = cell(16, 16, "#3060d0", [[4, 4, 6, 5, "#30c050"], [11, 11, 12, 12, "#20252d"]]);
  tidyCell(out, ref, 16, 16, TIDY);
  assertEquals(pixel(out, 16, 4, 4), [0x30, 0x60, 0xd0, 255]);
  assertEquals(pixel(out, 16, 5, 4), [0x30, 0x60, 0xd0, 255]);
  assertEquals(pixel(out, 16, 11, 11), [0x20, 0x25, 0x2d, 255], "the eye stays");
});

Deno.test("render: legs moved down, the crack under the shirt is closed", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const v = defaultVariant();
  v.groups.find((g) => g.id === "legs")!.dy = 2;
  let out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 170), at(img, 96, 169), "the closer side: the shirt");
  assertEquals(pixel(out, img.width, 96, 171), at(img, 96, 172), "then the pants");
  v.style.bridge = 0;
  out = renderSheet(img, lab, seg, v);
  assertEquals(pixel(out, img.width, 96, 170)[3], 0, "bridge off: the crack stays");
});

Deno.test("masks view and palette", () => {
  const img = sheet(FIGURE);
  const { lab, seg } = masks(img);
  const view = maskSheet(img, lab, seg, 7);
  assertEquals(view[(110 * img.width + 96) * 4 + 3], 255, "hair (part 7) in full");
  assertEquals(view[(180 * img.width + 96) * 4 + 3], Math.round(255 * 0.35), "other parts dimmed");
  const palette = sheetPalette(img, lab, seg.labels, 12, 200, 4000);
  assertEquals(palette, sheetPalette(img, lab, seg.labels, 12, 200, 4000), "same sheet, same palette");
  const hair = palette.find((c) => c.label === 8)!;
  const [L, a, b] = hexToLab(hair.hex);
  assert(colourDist(L, a, b, ...hexToLab("#fa936c")) < 1, `hair cluster ${hair.hex}`);
  assertAlmostEquals(palette.reduce((s, c) => s + c.share, 0), 1, 1e-9);
});
