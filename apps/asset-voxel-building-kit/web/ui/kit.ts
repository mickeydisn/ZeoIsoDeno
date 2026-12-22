/// <reference lib="dom" />
/** The 2D version of the kit, in each of its colours; then what the kit is. */
import { BUILDING_ARCHETYPES, buildingArchetypeIds } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import type { KitConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import { colorSets, kit2dName } from "@iso-engine/generator/voxelBuilding/relations.ts";
import { h } from "../../../../libs/web/dom.ts";
import { field, help, link, note, section, select, text } from "../../../../libs/web/studio/controls.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<KitConf>;

export function flatSection(s: S): HTMLElement {
  const { kits } = s.lib.parts;
  return section("secFlat", "2D version", "made by itself", false,
    help("Each time the kit is saved, it is drawn for the 2D game, once in each of its colours. The 2D game and the 3D game then show the same kit."),
    h("div", { class: "st-table" }, ...colorSets(s.conf).map((c) => {
      const name = kit2dName(s.current, c);
      return h("div", { class: "st-line" }, h("span", { class: "name", title: name }, c), h("span"),
        kits[name] ? link("See it in 2D", stepHref("asset-building-kit", name), name) : h("span", { class: "hint" }, "save the kit to draw it"));
    })));
}

export function kitSection(s: S, users: string[]): HTMLElement {
  const { conf } = s, now = BUILDING_ARCHETYPES.get(conf.archetype);
  return section("secKit", "Kit", conf.archetype, false,
    field("Recipe", select(buildingArchetypeIds().map((id) => ({ value: id, label: BUILDING_ARCHETYPES.get(id)?.label ?? id })), conf.archetype, (v) =>
      s.edit((k) => (k.archetype = v, k.params = {})))),
    help("The recipe is the program that builds the shape. Changing it starts the shape again from its defaults."),
    field("Description", text(conf.description, (v) => s.edit((k) => k.description = v, "description"))),
    users.length ? h("p", { class: "hint st-note" }, "Used by ", ...users.flatMap((n, i) => [i ? ", " : "", h("a", { href: stepHref("building-config", n) }, n)])) : note(`No building uses it.${now ? "" : " Unknown recipe."}`));
}
