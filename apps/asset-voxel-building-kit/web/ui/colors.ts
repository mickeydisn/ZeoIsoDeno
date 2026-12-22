/// <reference lib="dom" />
/** The colours of the kit: its own, and named sets over them. The set picked here is the one the picture shows. */
import { BUILDING_ARCHETYPES } from "@iso-engine/asset/voxelBuilding/archetypes.ts";
import { MAX_SCHEMES } from "@iso-engine/asset/voxelBuilding/conf.ts";
import type { KitConf, LookColor } from "@iso-engine/asset/voxelBuilding/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { askName, button, help, section, swatches } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<KitConf>;
/** The set shown ("": the kit's own). */
export const openColors = (s: S): string => s.conf.colors?.[s.part] ? s.part : "";
const list = (c: LookColor | undefined): string[] => c === undefined ? [] : Array.isArray(c) ? c : [c];

/** The parts that take a colour: those of the recipe, and any the kit adds. */
export const roles = (k: KitConf): string[] => [...new Set([...Object.keys(BUILDING_ARCHETYPES.get(k.archetype)?.palette ?? {}), ...Object.keys(k.palette)])];

export function colorsSection(s: S): HTMLElement {
  const { conf } = s, set = openColors(s), over = conf.colors?.[set], base = BUILDING_ARCHETYPES.get(conf.archetype)?.palette ?? {};
  const own = (role: string) => conf.palette[role] ?? base[role] ?? "#9a9a9a";
  const names = Object.keys(conf.colors ?? {});
  const tab = (name: string, label: string) => {
    const colors = Object.values({ ...base, ...conf.palette, ...conf.colors?.[name] }).map((c) => list(c)[0]);
    const b = h("button", { type: "button", attrs: { "aria-pressed": String(name === set) } }, label, swatches(colors.slice(0, 4)));
    b.addEventListener("click", () => s.pick(name));
    return b;
  };
  const users = Object.entries(s.lib.recipes).filter(([, b]) => Object.values(b.layers).some((l) => l.kit3d?.kit === s.current && l.kit3d.colors === set)).map(([n]) => n);
  users.push(...Object.entries(s.lib.parts.kits).filter(([, k]) => k.from?.kit === s.current && k.from.colors === set).map(([n]) => `2D kit ${n}`));

  /** Writes the colours of a role in the open set (undefined: as the kit's own, or as the recipe's). */
  const write = (role: string, colors: string[] | undefined, key?: string) =>
    s.edit((k) => {
      const p: Record<string, LookColor> = set ? k.colors![set] : k.palette;
      if (!colors?.length) delete p[role];
      else p[role] = colors.length === 1 ? colors[0] : colors;
    }, key);

  return section("secColors", "Colours", set || "own", true,
    help("The same shape can be sold in several colours: each set is a name, and only what differs from the kit's own colours."),
    h("div", { class: "k3-sets" }, tab("", "own"), ...names.map((n) => tab(n, n)),
      button("New set", () => s.run(async () => {
        const name = await askName("New set of colours", "", (n) => names.includes(n) || n === "own");
        if (name) s.edit((k) => (k.colors ??= {})[name] = structuredClone(over ?? {})), s.pick(name);
      }))),
    h("div", { class: "st-table" }, ...roles(conf).map((role) => {
      const mine = set ? over?.[role] : conf.palette[role], shown = mine === undefined ? [own(role)] : list(mine);
      const inputs = shown.map((c, i) => {
        const el = h("input", { type: "color", value: c, title: role });
        el.addEventListener("input", () => write(role, shown.with(i, el.value), `color/${set}/${role}/${i}`));
        // the last change of the hand: the menu shows what is set now
        el.addEventListener("change", () => s.render());
        return el;
      });
      return h("div", { class: `k3-field${mine === undefined ? "" : " is-set"}` },
        h("span", { class: "name", title: role }, role),
        h("div", { class: "k3-colors" }, ...inputs,
          set && shown.length < MAX_SCHEMES ? button("+", () => write(role, [...shown, shown.at(-1)!]), { class: "ico", title: "One more colour: each building picks one of them" }) : null,
          shown.length > 1 ? button("−", () => write(role, shown.slice(0, -1)), { class: "ico", title: "One colour less" }) : null),
        button("×", () => write(role, undefined), { class: "ico reset", title: set ? "Back to the kit's own colour" : "Back to the recipe's colour" }));
    })),
    set ? button(`Delete the set "${set}"`, () => s.edit((k) => {
      delete k.colors![set];
      if (!Object.keys(k.colors!).length) delete k.colors;
      k.in2d = k.in2d?.filter((n) => n !== set);
      if (!k.in2d?.length) delete k.in2d;
    }), { class: "danger", disabled: users.length > 0, title: users.length ? `Used by ${users.join(", ")}` : "" }) : null);
}
