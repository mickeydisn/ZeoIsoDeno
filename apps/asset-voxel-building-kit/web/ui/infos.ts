/// <reference lib="dom" />
/** The right menu, read only: who uses the kit, its colours, its sizes (3D) or the open piece (2D). */
import { BUILDING_ARCHETYPES } from "@iso-engine/generator/voxelBuilding/archetypes.ts";
import { getParam, kitFields } from "@iso-engine/generator/voxelBuilding/model/fields.ts";
import type { KitConf, ParamValue } from "@iso-engine/generator/voxelBuilding/types.ts";
import { stackPiece } from "@iso-engine/generator/building/assemble/assemble.ts";
import { pieceInfo } from "@iso-engine/generator/building/assemble/pieces.ts";
import type { BuildingKit } from "@iso-engine/generator/building/assemble/types.ts";
import { drawStackThumb } from "../../../../libs/web/asset/assetStack.ts";
import { h } from "../../../../libs/web/dom.ts";
import { note, section, swatches } from "../../../../libs/web/ui/controls.ts";
import { kitSets } from "../../../../libs/web/studio/kits.ts";
import { stepHref } from "../../../../libs/web/studio/steps.ts";
import type { Ctx } from "./ctx.ts";
import { openPiece } from "./stage2d.ts";

const show = (v: ParamValue): string => Array.isArray(v) ? `${v[0]} à ${v[1]}` : v === true ? "oui" : v === false ? "non" : String(v);
const line = (name: string, value: Node | string, set = false) => h("div", { class: `kit-line${set ? " is-set" : ""}` }, h("span", null, name), h("span", null, value));

export const usedBy = (users: string[]): HTMLElement =>
  section("secUsers", "Utilisé par", String(users.length), true,
    users.length ? h("p", { class: "hint st-note" }, ...users.flatMap((n, i) => [i ? ", " : "", h("a", { href: stepHref("building-config", n) }, n)])) : note("Aucun bâtiment."));

export function colorsInfo(kit: KitConf, open: string, pick: (set: string) => void): HTMLElement {
  const sets = kitSets(kit), shown = sets.find((s) => s.set === open) ?? sets[0];
  const colors = { ...BUILDING_ARCHETYPES.get(kit.archetype)?.palette, ...kit.palette, ...kit.colors?.[shown.set] };
  return section("secColors", "Couleurs", shown.set || "d'origine", true,
    h("div", { class: "kit-sets" }, ...sets.map((s) => {
      const b = h("button", { type: "button", attrs: { "aria-pressed": String(s.set === shown.set) } }, s.set || "d'origine", swatches(s.colors.slice(0, 4)));
      b.addEventListener("click", () => pick(s.set));
      return b;
    })),
    ...Object.entries(colors).map(([role, c]) => line(role, swatches(Array.isArray(c) ? c : [c]))));
}

/** Every parameter of the recipe; in bold, those the kit changes. */
export function sizesInfo(kit: KitConf): HTMLElement {
  return section("secSizes", "Formes et tailles", BUILDING_ARCHETYPES.get(kit.archetype)?.label ?? kit.archetype, false,
    ...kitFields(kit.archetype).flatMap((g) => [
      h("h3", null, g.key || "général"),
      ...g.fields.map((f) => {
        const v = getParam(kit.params, f.path);
        return line(f.path[f.path.length - 1], show(v ?? f.def), v !== undefined);
      }),
    ]));
}

export function pieceInfos(s: Ctx<BuildingKit>): HTMLElement {
  const info = pieceInfo(openPiece(s))!, piece = s.conf.pieces[info.id];
  const variants = (piece?.variants ?? []).map((v) => {
    const assets = s.conf.levels ? stackPiece({ variants: [v] }, 1).variants[0].assets : v.assets;
    return h("div", { class: "kit-turns" }, ...[0, 1, 2, 3].map((r) => {
      const el = h("canvas", { width: 120, height: 120 }), draw = () => drawStackThumb(el, s.images, assets, r);
      const again = () => el.isConnected ? draw() : document.removeEventListener("kit-images", again);
      document.addEventListener("kit-images", again);
      draw();
      return el;
    }));
  });
  return section("secPiece", info.label, piece ? `${variants.length} variante${variants.length > 1 ? "s" : ""}` : "pas dessinée", true, ...variants);
}
