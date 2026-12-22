/// <reference lib="dom" />
/** The 2D version of the kit, one for each set of colours; then what the kit is. */
import { BUILDING_ARCHETYPES, buildingArchetypeIds } from "@iso-engine/asset/voxelBuilding/archetypes.ts";
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import { kit2dName, OWN_COLORS } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, field, help, link, note, section, select, text } from "../../../../libs/web/studio/controls.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<KitConf>;

export function flatSection(s: S): HTMLElement {
  const { kits } = s.lib.parts, sets = [OWN_COLORS, ...Object.keys(s.conf.colors ?? {})];
  const made = sets.filter((c) => kits[kit2dName(s.current, c)]).length;
  return section("secFlat", "2D version", made ? `${made} made` : "", true,
    help("Draws every piece of the kit in the 2D game's view and makes a 2D kit of them. It is drawn again each time this kit is saved."),
    h("div", { class: "st-table" }, ...sets.map((c) => {
      const name = kit2dName(s.current, c), there = !!kits[name];
      const twin = there ? name : Object.keys(kits).find((n) => kits[n].from?.kit === s.current && (kits[n].from?.colors ?? OWN_COLORS) === c);
      return h("div", { class: "st-line" }, h("span", { class: "name", title: twin ?? "" }, c, twin && !there ? h("span", { class: "hint" }, ` drawn by hand: ${twin}`) : null),
        twin ? link("Open", stepHref("asset-building-kit", twin), twin) : h("span"),
        button(there ? "Draw again" : "Make 2D", () => s.run(async () => {
          await s.save();
          s.say(`Drawing ${s.current} (${c}) in 2D…`);
          s.say(`2D kit ${await s.makeKit2d(s.current, c)} ready.`);
        })));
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
