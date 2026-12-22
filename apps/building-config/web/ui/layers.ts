/// <reference lib="dom" />
/** A card for each layer of the graph: its 2D kit, its 3D kit and their colours. */
import { formatSufix, parseSufix, SUFIX_NEUTRAL, type SufixValues } from "@iso-engine/asset/sufix.ts";
import { canStack } from "@iso-engine/generator/voxelBuilding/relations.ts";
import { coverOf, layerOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { pieceOf } from "@iso-engine/generator/building/assemble/pieces.ts";
import { layerRole } from "@iso-engine/generator/building/assemble/split.ts";
import type { BuildingLayer, BuildingRecipe, KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { badge, button, field, help, link, note, number, type Option, row, section, select, slider, swatches } from "../../../../libs/web/studio/controls.ts";
import { kitColors, kitSets } from "../../../../libs/web/studio/kits.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<BuildingRecipe>;
const ROLE_NAME: Record<KitRole, string> = { house: "House", hut: "Hut", fence: "Fence", corridor: "Corridor", yard: "Yard" };
/** A hut and a house can stand on the same layer. */
const suits = (role: KitRole, other: KitRole) => role === other || (role === "house" && other === "hut");

/** Every kit a layer may wear: the 3D kits, drawn in both games, then the 2D only ones; those made for this layer first. */
function kitOptions(s: S, role: KitRole): Option[] {
  const { kits, kits3d } = s.lib.parts;
  const all = [
    ...Object.keys(kits3d).sort().map((n) => ({ value: `3d:${n}`, label: n, role: kitRole(kits3d[n]), kind: "2D + 3D" })),
    ...Object.keys(kits).filter((n) => !kits[n].from).sort().map((n) => ({ value: `2d:${n}`, label: n, role: kits[n].role, kind: "2D only" })),
  ];
  const mine = all.filter((k) => suits(role, k.role)), others = all.filter((k) => !suits(role, k.role));
  return [
    { value: "", label: "Nothing" },
    ...mine.map((k) => ({ value: k.value, label: k.label, group: k.kind })),
    ...others.map((k) => ({ value: k.value, label: k.label, group: `For other layers, ${k.kind}` })),
  ];
}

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
    help("Each layer of the graph wears one kit. A 2D + 3D kit looks the same in the 2D game and in the 3D game. A building is full 3D when no layer wears a 2D only kit."),
    ...(cards.length ? cards : [note("This graph has no layer to dress.")]));
}

function layerCard(s: S, layer: string, state?: { in2d: boolean; in3d: boolean }): HTMLElement {
  const { kits3d, graphs } = s.lib.parts, l: BuildingLayer = s.conf.layers[layer] ?? {}, role = layerRole(layer);
  const change = (fn: (l: BuildingLayer) => void, key?: string) =>
    s.edit((b) => {
      const next = b.layers[layer] ??= {};
      fn(next);
      if (!Object.keys(next).length) delete b.layers[layer];
    }, key && `${layer}/${key}`);
  const k3 = l.kit3d, solid = kits3d[k3?.kit ?? ""], sets = solid ? kitSets(solid) : [];
  const wear = (v: string) =>
    change((x) => {
      const [kind, name] = [v.slice(0, 2), v.slice(3)], storeys = x.kit3d?.storeys;
      delete x.kit, delete x.kit3d, delete x.tint;
      if (kind === "2d") x.kit = name;
      if (kind === "3d") x.kit3d = { kit: name, ...(storeys && canStack(kits3d[name]) ? { storeys } : {}) };
    });

  return h("div", { class: `st-card${s.part === layer ? " is-active" : ""}`, dataset: { layer } },
    h("header", null,
      h("i", { class: "st-dot", style: { background: graphs[s.conf.graph].layerColor[layer] ?? "#888" } }),
      h("h3", null, `${ROLE_NAME[role]} `, h("span", { class: "hint" }, `layer ${layer}`)),
      k3 ? badge("2D + 3D", "used", "The same kit in both games") : state?.in2d && badge("2D only", "partial", "This layer keeps the building from being full 3D")),
    row(
      field("Kit", select(kitOptions(s, role), k3 ? `3d:${k3.kit}` : l.kit ? `2d:${l.kit}` : "", wear)),
      k3 ? link("Open", stepHref("asset-voxel-building-kit", k3.kit, k3.colors), "Edit the shape and colours of this kit")
        : l.kit && link("Open", stepHref("asset-building-kit", l.kit), "Edit the pictures of this kit")),
    k3 && row(
      sets.length > 1 && field("Colours", select(sets.map((c) => ({ value: c.set, label: c.label })), k3.colors ?? "", (v) => change((x) => v ? x.kit3d!.colors = v : delete x.kit3d!.colors))),
      canStack(solid) && field("Storeys", number(k3.storeys ?? 1, (v) => change((x) => v > 1 ? x.kit3d!.storeys = v : delete x.kit3d!.storeys), { min: 1, max: 8 }), "Levels of the walls, in 2D and in 3D")),
    k3 && swatches(kitColors(solid, k3.colors)),
    !k3 && l.kit && tint(l.tint, (v) => change((x) => v ? x.tint = v : delete x.tint, "tint")));
}

/** The colour change of the 2D pictures. */
function tint(value: string | undefined, onChange: (v: string) => void): HTMLElement {
  const now: SufixValues = parseSufix(value) ?? { ...SUFIX_NEUTRAL };
  const one = (label: string, key: keyof SufixValues, max: number, unit: string) => slider(label, now[key], { min: 0, max, unit }, (v) => (now[key] = v, onChange(formatSufix(now))));
  return h("details", { class: "disclose", open: !!value }, h("summary", null, value ? "2D colours: changed" : "2D colours: the kit's own"),
    one("Hue", "hue", 359, "°"), one("Saturation", "saturation", 250, "%"), one("Brightness", "brightness", 200, "%"), one("Contrast", "contrast", 200, "%"),
    value ? button("Back to the kit's", () => (Object.assign(now, SUFIX_NEUTRAL), onChange(""))) : null);
}
