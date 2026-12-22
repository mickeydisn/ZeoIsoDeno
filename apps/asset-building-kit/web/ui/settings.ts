/// <reference lib="dom" />
/** The right menu: the picked piece (its variants, the pictures stacked in each), then what the kit is. */
import { formatSufix, parseSufix, SUFIX_NEUTRAL, type SufixValues } from "@iso-engine/asset/sufix.ts";
import { pieceInfo } from "@iso-engine/generator/building/assemble/pieces.ts";
import { type BuildingKit, KIT_ROLES, type KitPiece, type KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import type { TileAsset } from "@iso-engine/generator/building/types.ts";
import { AssetPicker } from "../../../../libs/web/assetPicker.ts";
import { drawStackThumb } from "../../../../libs/web/assetStack.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, check, field, help, link, note, number, row, section, segmented, select, slider, text } from "../../../../libs/web/studio/controls.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { openPiece } from "./stage.ts";

type S = Studio<BuildingKit>;
/** The picture of a piece at its first turn: the side the drawing looks at. */
const DIRS = ["NE", "NW", "SW", "SE"];
let picker: AssetPicker | null = null;

/** A canvas drawn now and each time a picture arrives, as long as it is in the page. */
function thumb(s: S, w: number, hgt: number, assets: () => TileAsset[], r = 0): HTMLCanvasElement {
  const el = h("canvas", { width: w, height: hgt }), draw = () => drawStackThumb(el, s.images, assets(), r);
  const again = () => el.isConnected ? draw() : document.removeEventListener("kit-images", again);
  document.addEventListener("kit-images", again);
  draw();
  return el;
}

function pickAsset(s: S, at: HTMLElement, current: string | undefined, onPick: (label: string) => void): void {
  picker ??= new AssetPicker(s.images, s.labels);
  const used = [...new Set(Object.values(s.conf.pieces).flatMap((p) => p.variants.flatMap((v) => v.assets.map((a) => a.key))))];
  picker.open(at, { current, used, onPick: (label) => (picker!.close(), onPick(label)) });
}

export function pieceSection(s: S): HTMLElement {
  const id = openPiece(s), info = pieceInfo(id)!, piece = s.conf.pieces[id];
  const change = (fn: (p: KitPiece) => void, key?: string) =>
    s.edit((k) => {
      const p = k.pieces[id] ??= { variants: [] };
      fn(p);
      if (!p.variants.length && !p.rgb && !p.rgbT) delete k.pieces[id];
    }, key && `${id}/${key}`);
  const add = (label: string) => {
    const b = button(label, () => pickAsset(s, b, undefined, (key) => change((p) => p.variants.push({ weight: 1, assets: [{ key, keyR: 0, h: 0 }] }))), { class: piece ? "" : "primary" });
    b.dataset.pickerOpen = "";
    return b;
  };
  const total = piece?.variants.reduce((n, v) => n + v.weight, 0) ?? 0;
  return section("secPiece", info.label, piece ? `${piece.variants.length} variant${piece.variants.length > 1 ? "s" : ""}` : "not drawn", true,
    note(`${info.what}.`),
    help("The generator turns each piece to fit: draw it once, its four turns below follow. With several variants, each tile picks one; a bigger weight comes up more often."),
    piece && h("div", { class: "kit-turns" }, ...[0, 1, 2, 3].map((r) => h("figure", null, thumb(s, 160, 160, () => s.conf.pieces[id]?.variants[0]?.assets ?? [], r), h("figcaption", null, r ? `turned ${r * 90}°` : "as drawn")))),
    ...(piece?.variants ?? []).map((v, i) => {
      const one = piece!.variants.length === 1;
      const more = button("Add a picture on top", () => pickAsset(s, more, undefined, (key) => change((p) => {
        const list = p.variants[i].assets;
        list.push({ key, keyR: 0, h: (list.at(-1)?.h ?? -1) + 1 });
      })));
      more.dataset.pickerOpen = "";
      return h("div", { class: "st-card" },
        h("header", null, h("h3", null, v.name || `Variant ${i + 1}`),
          !one && h("span", { class: "hint" }, `${Math.round(100 * v.weight / (total || 1))} %`),
          !one && number(v.weight, (n) => change((p) => p.variants[i].weight = n), { min: 0, title: "Weight: how often it is picked" }),
          button("✕", () => change((p) => p.variants.splice(i, 1)), { class: "ico", title: "Remove this variant" })),
        ...v.assets.map((a, j) => assetRow(s, a, (fn, key) => change((p) => fn(p.variants[i].assets[j]), key && `${i}/${j}/${key}`), () => change((p) => p.variants[i].assets.splice(j, 1)))),
        more);
    }),
    add(piece?.variants.length ? "Add a variant" : "Draw this piece: choose a picture"),
    piece && piece.variants.length > 1 ? check("The same variant for the whole building", piece.pick === "building", (on) => change((p) => on ? p.pick = "building" : delete p.pick)) : null,
    piece && h("details", { class: "disclose" }, h("summary", null, "Ground colour"),
      check("Colour the ground under this piece", !!piece.rgbT, (on) => change((p) => on ? p.rgbT = p.rgb ?? [150, 130, 100] : (delete p.rgbT, delete p.rgb))),
      piece.rgbT ? ground(piece.rgbT, (rgb) => change((p) => p.rgbT = rgb, "ground")) : null));
}

function ground(rgb: [number, number, number], onInput: (rgb: [number, number, number]) => void): HTMLElement {
  const el = h("input", { type: "color", value: `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}` });
  el.addEventListener("input", () => onInput([1, 3, 5].map((i) => parseInt(el.value.slice(i, i + 2), 16)) as [number, number, number]));
  return field("Colour", el);
}

/** One picture of a stack: which, which way it looks, how high; its colours and its shift are folded. */
function assetRow(s: S, a: TileAsset, change: (fn: (a: TileAsset) => void, key?: string) => void, remove: () => void): HTMLElement {
  const pick = button(a.key || "choose", () => pickAsset(s, pick, a.key, (key) => change((x) => x.key = key)), { class: "pick", title: "Choose another picture" });
  pick.dataset.pickerOpen = "";
  const now: SufixValues = parseSufix(a.sufix) ?? { ...SUFIX_NEUTRAL };
  const color = (label: string, key: keyof SufixValues, max: number, unit: string) =>
    slider(label, now[key], { min: 0, max, unit }, (v) => {
      now[key] = v;
      const t = formatSufix(now);
      change((x) => t ? x.sufix = t : delete x.sufix, "sufix");
    });
  const shift = (label: string, k: "x" | "y") =>
    field(label, number(a.off?.[k] ?? 0, (v) => change((x) => {
      const off = { x: 0, y: 0, ...x.off, [k]: v };
      off.x || off.y ? x.off = off : delete x.off;
    }), { min: -1, max: 1, step: 0.05 }), "In tiles");
  return h("div", { class: "kit-asset" },
    h("div", { class: "st-row" }, thumb(s, 72, 84, () => [{ ...a, h: 0, off: undefined }]), pick, button("✕", remove, { class: "ico", title: "Remove this picture" })),
    row(segmented(DIRS.map((d, i) => ({ value: String(i), label: d })), String(a.keyR ?? 0), (v) => change((x) => x.keyR = Number(v)), "Direction"),
      field("Height", number(a.h ?? 0, (v) => change((x) => x.h = v), { step: 0.5, min: -5, max: 40 }), "In levels")),
    h("details", { class: "disclose" }, h("summary", null, a.sufix || a.off ? "Colours and shift: changed" : "Colours and shift"),
      color("Hue", "hue", 359, "°"), color("Saturation", "saturation", 250, "%"), color("Brightness", "brightness", 200, "%"), color("Contrast", "contrast", 200, "%"),
      row(shift("Shift x", "x"), shift("Shift y", "y"))));
}

export function kitSection(s: S): HTMLElement {
  const { conf } = s, { kits3d } = s.lib.parts;
  const users = Object.entries(s.lib.recipes).filter(([, b]) => Object.values(b.layers).some((l) => l.kit === s.current)).map(([n]) => n);
  const colors = Object.keys(kits3d[conf.from?.kit ?? ""]?.colors ?? {});
  return section("secKit", "Kit", conf.from ? `3D: ${conf.from.kit}` : "2D only", true,
    row(
      field("For", select([...KIT_ROLES], conf.role, (v) => s.edit((k) => k.role = v as KitRole)), "Which layers it suits"),
      field("Description", text(conf.description, (v) => s.edit((k) => k.description = v, "description")))),
    row(
      field("Same kit in 3D", select([{ value: "", label: "None: 2D only" }, ...Object.keys(kits3d).sort()], conf.from?.kit ?? "", (v) =>
        s.edit((k) => {
          const first = Object.keys(kits3d[v]?.colors ?? {})[0];
          if (v) k.from = { kit: v, ...(first ? { colors: first } : {}) };
          else delete k.from;
        }))),
      conf.from && link("Open", stepHref("asset-voxel-building-kit", conf.from.kit, conf.from.colors))),
    conf.from && colors.length ? field("In these colours", select([{ value: "", label: "The kit's own" }, ...colors], conf.from.colors ?? "", (v) => s.edit((k) => v ? k.from!.colors = v : delete k.from!.colors))) : null,
    help("A building that takes this kit gets the 3D one with it."),
    users.length ? h("p", { class: "hint st-note" }, "Used by ", ...users.flatMap((n, i) => [i ? ", " : "", h("a", { href: stepHref("building-config", n) }, n)])) : note("No building uses it."));
}
