/// <reference lib="dom" />
/** A card for each layer of the graph: its 2D kit, its 3D kit and their colours. */
import { formatSufix, parseSufix, SUFIX_NEUTRAL, type SufixValues } from "@iso-engine/asset/sufix.ts";
import { MAX_VARIANTS } from "@iso-engine/asset/voxelBuilding/conf.ts";
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import { coverOf, layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { pieceOf } from "@iso-engine/generator/building/assemble/pieces.ts";
import { layerRole } from "@iso-engine/generator/building/assemble/split.ts";
import type { BuildingLayer, BuildingRecipe, KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { badge, button, field, help, link, note, number, type Option, row, section, select, slider, swatches } from "../../../../libs/web/studio/controls.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<BuildingRecipe>;
const ROLE_NAME: Record<KitRole, string> = { house: "House", hut: "Hut", fence: "Fence", corridor: "Corridor", yard: "Yard" };
/** Ground kits differ from walls: a hut and a house can stand on the same layer. */
const suits = (role: KitRole, other: KitRole) => role === other || (role === "house" && other === "hut");

/** The kits, those made for this layer first. */
function kitOptions(names: string[], roleOf: (n: string) => KitRole, role: KitRole, none: string): Option[] {
  const group = (n: string) => suits(role, roleOf(n)) ? `${ROLE_NAME[roleOf(n)]} kits` : "Other kits";
  return [{ value: "", label: none }, ...names.sort().sort((a, b) => Number(suits(role, roleOf(b))) - Number(suits(role, roleOf(a)))).map((n) => ({ value: n, label: n, group: group(n) }))];
}

export const kitColors = (kit: KitConf | undefined, colors?: string): string[] =>
  Object.values({ ...kit?.palette, ...kit?.colors?.[colors ?? ""] }).map((c) => Array.isArray(c) ? c[0] : c);

/** The layers a kit can draw: at least one tile is a piece. */
export function drawnLayers(s: S): string[] {
  const g = s.lib.parts.graphs[s.conf.graph];
  if (!g) return [];
  const tiles = [...g.startTileOptions, ...g.listFaceKey];
  return [...new Set(tiles.filter((t) => pieceOf(t.face)).map(layerOf))];
}

export function layersSection(s: S): HTMLElement {
  const { layers, missing3d, full3d } = coverOf(s.conf, s.lib.parts);
  const state = new Map(layers.map((l) => [l.layer, l]));
  const cards = drawnLayers(s).map((layer) => layerCard(s, layer, state.get(layer)));
  return section("secLayers", "Layers", full3d ? "full 3D" : missing3d.length ? `no 3D: ${missing3d.join(", ")}` : "", true,
    help("Each layer of the graph wears a 2D kit (for the 2D game) and a 3D kit (for the 3D game). A building is full 3D when every layer drawn in 2D has a 3D kit too."),
    ...(cards.length ? cards : [note("This graph has no layer to dress.")]));
}

function layerCard(s: S, layer: string, state?: { in2d: boolean; in3d: boolean }): HTMLElement {
  const { kits, kits3d, graphs } = s.lib.parts, l: BuildingLayer = s.conf.layers[layer] ?? {}, role = layerRole(layer);
  const change = (fn: (l: BuildingLayer) => void, key?: string) =>
    s.edit((b) => {
      const next = b.layers[layer] ??= {};
      fn(next);
      if (!next.kit3d) delete next.kit3d;
      if (!next.kit) delete next.kit;
      if (!Object.keys(next).length) delete b.layers[layer];
    }, key && `${layer}/${key}`);
  const from = kits[l.kit ?? ""]?.from, k3 = l.kit3d, kit3 = kits3d[k3?.kit ?? ""];
  const twin = Object.keys(kits).find((n) => k3 && kits[n].from?.kit === k3.kit && (kits[n].from?.colors ?? "") === (k3.colors ?? ""));
  const colorsOf = (n: string) => Object.keys(kits3d[n]?.colors ?? {});

  return h("div", { class: `st-card${s.part === layer ? " is-active" : ""}`, dataset: { layer } },
    h("header", null,
      h("i", { class: "st-dot", style: { background: graphs[s.conf.graph].layerColor[layer] ?? "#888" } }),
      h("h3", null, `${ROLE_NAME[role]} `, h("span", { class: "hint" }, `layer ${layer}`)),
      state?.in2d && badge("2D", "used"),
      state?.in3d ? badge("3D", "used") : state?.in2d && badge("no 3D", "partial", "This layer keeps the building from being full 3D")),

    row(
      field("2D kit", select(kitOptions(Object.keys(kits), (n) => kits[n].role, role, "Not drawn in 2D"), l.kit ?? "", (v) =>
        change((x) => {
          x.kit = v || undefined;
          const same = kits[v]?.from;
          // a kit that exists in 3D brings its 3D side along
          if (same && !x.kit3d) x.kit3d = { ...same };
        }))),
      l.kit && link("Open", stepHref("asset-building-kit", l.kit), "Edit the pictures of this kit")),
    row(
      field("3D kit", select(kitOptions(Object.keys(kits3d), (n) => kitRole(kits3d[n]), role, "Not drawn in 3D"), k3?.kit ?? "", (v) =>
        change((x) => {
          x.kit3d = v ? { ...x.kit3d, kit: v, colors: colorsOf(v)[0] } : undefined;
          if (x.kit3d && !x.kit3d.colors) delete x.kit3d.colors;
        }))),
      k3 && link("Open", stepHref("asset-voxel-building-kit", k3.kit, k3.colors), "Edit the shape and colours of this kit")),
    k3 && kit3 && row(
      field("3D colours", select([{ value: "", label: "The kit's own" }, ...colorsOf(k3.kit)], k3.colors ?? "", (v) => change((x) => v ? x.kit3d!.colors = v : delete x.kit3d!.colors))),
      swatches(kitColors(kit3, k3.colors))),
    !k3 && from && button(`Use its 3D kit: ${from.kit}`, () => change((x) => x.kit3d = { ...from })),
    twin && !(from?.kit === k3?.kit && (from?.colors ?? "") === (k3?.colors ?? "")) && button(`Use its 2D pictures: ${twin}`, () => change((x) => x.kit = twin)),

    l.kit && tint(l.tint, (v) => change((x) => v ? x.tint = v : delete x.tint, "tint")),
    k3 && h("details", { class: "disclose" }, h("summary", null, "3D details"),
      row(
        field("Height", select([{ value: "auto", label: "From the 2D" }, ...["0.5", "0.75", "1", "1.5", "2", "3", "4", "5", "6"], ...(typeof k3.storeys === "number" && !["0.5", "0.75", "1", "1.5", "2", "3", "4", "5", "6"].includes(String(k3.storeys)) ? [String(k3.storeys)] : [])], String(k3.storeys ?? "auto"), (v) =>
          change((x) => x.kit3d!.storeys = v === "auto" ? "auto" : Number(v))), "Levels of a wall"),
        field("Variants", number(k3.variants ?? 1, (v) => change((x) => x.kit3d!.variants = v), { min: 1, max: MAX_VARIANTS }), "Different looks of each piece")),
      (k3.overrides || k3.palette) && note("This layer has its own shape or colours over the kit's. ", button("Follow the kit", () => change((x) => (delete x.kit3d!.overrides, delete x.kit3d!.palette))))));
}

/** The colour change of the 2D pictures. */
function tint(value: string | undefined, onChange: (v: string) => void): HTMLElement {
  const now: SufixValues = parseSufix(value) ?? { ...SUFIX_NEUTRAL };
  const one = (label: string, key: keyof SufixValues, max: number, unit: string) => slider(label, now[key], { min: 0, max, unit }, (v) => (now[key] = v, onChange(formatSufix(now))));
  return h("details", { class: "disclose", open: !!value }, h("summary", null, value ? "2D colours: changed" : "2D colours: the kit's own"),
    one("Hue", "hue", 359, "°"), one("Saturation", "saturation", 250, "%"), one("Brightness", "brightness", 200, "%"), one("Contrast", "contrast", 200, "%"),
    value ? button("Back to the kit's", () => (Object.assign(now, SUFIX_NEUTRAL), onChange(""))) : null);
}
