/// <reference lib="dom" />
/** How the building grows: its steps, in order, and the sizes the game may ask for. */
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import type { GrowBias, GrowPhase, Phase } from "@iso-engine/generator/building/types.ts";
import { h } from "../../../../libs/web/dom.ts";
import { button, field, help, note, number, row, section, select } from "../../../../libs/web/studio/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";

type S = Studio<BuildingRecipe>;
const BIAS: { value: GrowBias; label: string }[] = [
  { value: "radial", label: "around the start" },
  { value: "reach", label: "towards the layer" },
  { value: "contain", label: "stay inside" },
  { value: "focus", label: "towards, then stay" },
];

export function growthSection(s: S): HTMLElement {
  const { phases } = s.conf.growth, base = s.lib.parts.graphs[s.conf.graph];
  const total = phases.reduce((n, p) => n + (p.kind === "grow" ? p.count : 0), 0);
  const own = !!base && JSON.stringify(phases) !== JSON.stringify(base.phases);
  const layers = Object.keys(base?.layerColor ?? {}).filter((l) => l !== "X");
  return section("secGrowth", "Growth", `${phases.length} phases · ${total} steps`, true,
    help("The building grows one tile at a time. A Grow phase adds tiles of one layer; Close shuts what is still open so no wall is left unfinished. They run from top to bottom."),
    ...phases.map((p, i) => phaseCard(s, p, i, layers)),
    h("div", { class: "btn-row" },
      button("Add a Grow phase", () => s.edit((b) => {
        const at = b.growth.phases.findIndex((p) => p.kind === "close");
        const p: GrowPhase = { kind: "grow", count: 10, target: layers[0] ?? "", bias: "radial", targetFirst: true };
        b.growth.phases.splice(at < 0 ? b.growth.phases.length : at, 0, p);
      })),
      button("Back to the graph's", () => s.edit((b) => b.growth.phases = structuredClone(base.phases)), { disabled: !own, title: "The phases saved in the graph" })));
}

function phaseCard(s: S, p: Phase, i: number, layers: string[]): HTMLElement {
  const all = s.conf.growth.phases;
  const change = (fn: (p: Phase) => void) => s.edit((b) => fn(b.growth.phases[i]));
  const move = (to: number) => s.edit((b) => b.growth.phases.splice(to, 0, ...b.growth.phases.splice(i, 1)));
  return h("div", { class: "st-card" },
    h("header", null,
      h("h3", null, `${i + 1}. ${p.kind === "grow" ? "Grow" : "Close"}`),
      button("↑", () => move(i - 1), { class: "ico", title: "Earlier", disabled: !i }),
      button("↓", () => move(i + 1), { class: "ico", title: "Later", disabled: i === all.length - 1 }),
      button("✕", () => s.edit((b) => b.growth.phases.splice(i, 1)), { class: "ico", title: "Remove this phase", disabled: all.length < 2 })),
    p.kind === "grow"
      ? row(
        field("Layer", select([{ value: "", label: "any" }, ...layers], p.target, (v) => change((x) => (x as GrowPhase).target = v))),
        field("Steps", number(p.count, (v) => change((x) => (x as GrowPhase).count = v), { min: 0, max: 5000 })),
        field("Where", select(BIAS, p.bias, (v) => change((x) => (x as GrowPhase).bias = v as GrowBias))))
      : row(
        field("At most", number(p.maxSteps, (v) => change((x) => x.kind === "close" && (x.maxSteps = v)), { min: 0, max: 20000 }), "Steps before it gives up"),
        field("May spread by", number(p.margin ?? 2, (v) => change((x) => x.kind === "close" && (x.margin = v)), { min: 0, max: 20 }), "Rings of new tiles around the building")));
}

export function sizesSection(s: S): HTMLElement {
  const sizes = s.conf.growth.sizes ?? [];
  return section("secSizes", "Sizes", sizes.length ? sizes.map((z) => z.name).join(", ") : "one size", false,
    help("The sizes a city or the player can ask for: the grow steps in all, shared between the Grow phases."),
    h("div", { class: "st-table" }, ...sizes.map((z, i) => {
      const name = h("input", { type: "text", value: z.name, title: "Name of the size" });
      name.addEventListener("change", () => name.value.trim() ? s.edit((b) => b.growth.sizes![i].name = name.value.trim()) : name.value = z.name);
      return h("div", { class: "st-line" }, name,
        number(z.grow, (v) => s.edit((b) => b.growth.sizes![i].grow = v), { min: 1, max: 5000, title: "Grow steps" }),
        button("✕", () => s.edit((b) => (b.growth.sizes!.splice(i, 1), b.growth.sizes!.length || delete b.growth.sizes)), { class: "ico", title: "Remove this size" }));
    })),
    sizes.length ? null : note("The phases give its only size."),
    button("Add a size", () => s.edit((b) => {
      const list = b.growth.sizes ??= [], last = list.at(-1)?.grow ?? 20;
      let n = list.length + 1;
      while (list.some((z) => z.name === `size-${n}`)) n++;
      list.push({ name: `size-${n}`, grow: Math.round(last * 1.5) });
    })));
}
