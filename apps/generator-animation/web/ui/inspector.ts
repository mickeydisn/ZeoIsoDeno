/// <reference lib="dom" />
/**
 * Right menu, top to bottom: the denoise (source, masks, after the
 * modifier), the style of the whole character, the group of the selected
 * part (size and place), and the part (picker, look, how it is found).
 * Left menu: the variant (note, export). Values are bound with fields.ts; buttons carry
 * data-action, handled by app.ts.
 */
import { ASSET_DIRS_ANIM } from "@iso-engine/config/paths.ts";
import {
  ANCHORS,
  defaultStyle,
  RANGES,
} from "@iso-engine/generator/anim/model.ts";
import type { Group, Part, Style, Variant } from "../types.ts";
import { h } from "../../../../libs/web/dom.ts";
import {
  check,
  colourInput,
  numField,
  selectField,
  slider,
  sub,
  textField,
} from "./fields.ts";
import { partHex } from "./sidebar.ts";

const action = (
  name: string,
  label: string,
  title = "",
  cls = "",
): HTMLButtonElement =>
  h(
    "button",
    { type: "button", class: cls, title, dataset: { action: name } },
    label,
  );

/** The look of a part: hide, colour, hue, saturation, light, shading. */
function lookFields(p: Part): HTMLElement {
  const l = p.look;
  const colourOn = h("input", {
    type: "checkbox",
    checked: !!l.color,
    dataset: { action: "colourOn" },
    attrs: { "aria-label": "New colour" },
  });
  return sub(
    "Look",
    h(
      "div",
      { class: "field-row" },
      check("Hide", "look", "hide", l.hide, "Leave the part out (H)"),
      check(
        "Fill the hole",
        "look",
        "fill",
        l.fill,
        "With Hide: fill what the part covered inside the body with the colours around it",
      ),
    ),
    h(
      "div",
      { class: "colour-row" },
      h(
        "label",
        {
          class: "check",
          title:
            "Replace the main tone (first seed); the shading is kept around it",
        },
        colourOn,
        " New colour",
      ),
      colourInput(
        "look",
        "color",
        l.color ?? p.rule.seeds[0] ?? "#888888",
        "New colour",
      ),
      h("span", { class: "hint mono" }, l.color ?? "kept"),
    ),
    slider(
      "Hue",
      "look",
      "hue",
      l.hue,
      RANGES.hue,
      1,
      0,
      "Rotate the hue, degrees",
    ),
    slider("Saturation", "look", "sat", l.sat, RANGES.pct, 1, 0),
    slider(
      "Light",
      "look",
      "light",
      l.light,
      RANGES.pct,
      1,
      0,
      "Towards white (+) or black (-)",
    ),
    slider(
      "Shading",
      "look",
      "shade",
      l.shade,
      RANGES.shade,
      5,
      100,
      "Contrast of the shading: 0 flat, 100 as is",
    ),
    h(
      "div",
      { class: "btn-row" },
      action(
        "resetLook",
        "Reset look",
        "Back to the reference colours",
        "danger",
      ),
    ),
  );
}

/** How the part is found: seeds, tolerance, band, directions, inside. */
function ruleFields(v: Variant, p: Part, picking: boolean): HTMLElement {
  const r = p.rule;
  const seeds = h(
    "div",
    { class: "seeds" },
    ...r.seeds.map((hex, i) =>
      h(
        "span",
        {
          class: "seed",
          title: i
            ? `${hex}: click to make it the main tone`
            : `${hex}: main tone (a new colour replaces it, the shading is kept around it)`,
          dataset: { action: "mainSeed", index: String(i) },
        },
        h("span", { class: "swatch", style: { background: hex } }),
        hex,
        h("button", {
          type: "button",
          title: "Remove",
          dataset: { action: "removeSeed", index: String(i) },
          attrs: { "aria-label": `Remove ${hex}` },
        }, "×"),
      )
    ),
  );
  if (!r.seeds.length) {
    seeds.append(
      h("span", { class: "hint" }, "No colour: the part finds nothing."),
    );
  }
  const others: [string, string][] = [
    ["", "— none —"],
    ...v.parts.filter((q) => q.id !== p.id).map((
      q,
    ): [string, string] => [q.id, q.name]),
  ];
  return sub(
    "Find",
    seeds,
    h(
      "div",
      { class: "btn-row" },
      h("button", {
        type: "button",
        class: picking ? "primary" : "",
        dataset: { action: "pick" },
        title:
          "Click the sheet to add colours (P). Shift+click works at any time.",
        attrs: { "aria-pressed": String(picking) },
      }, picking ? "Picking…" : "Pick on sheet"),
    ),
    slider(
      "Tolerance",
      "rule",
      "tol",
      r.tol,
      RANGES.tol,
      0.5,
      12,
      "Largest colour distance to a seed (OKLab x100)",
    ),
    h(
      "div",
      { class: "field-row" },
      numField(
        "Band top",
        "rule",
        "band0",
        r.band[0],
        RANGES.band,
        0.01,
        "0: top of the head; negative: above it",
      ),
      numField(
        "Band bottom",
        "rule",
        "band1",
        r.band[1],
        RANGES.band,
        0.01,
        "1: the soles; more: under them",
      ),
    ),
    h(
      "p",
      { class: "hint" },
      "The first colour is the main tone: click another one to make it first.",
    ),
    h(
      "p",
      { class: "hint" },
      "Band: where the part lies in the body box of each cell (show it with Bands).",
    ),
    h(
      "div",
      {
        class: "dirs",
        title: "Directions (rows) the part is looked for in; none checked: all",
      },
      ...ASSET_DIRS_ANIM.map((d) =>
        h(
          "label",
          { class: "check" },
          h("input", {
            type: "checkbox",
            checked: r.dirs.includes(d),
            dataset: { scope: "rule", key: "dirs", dir: d },
          }),
          ` ${d}`,
        )
      ),
    ),
    h(
      "div",
      { class: "field-row" },
      selectField(
        "Inside",
        "rule",
        "inside",
        r.inside ?? "",
        others,
        "Keep only small blobs surrounded by this part (the eyes in the skin)",
      ),
      numField("Max blob px", "rule", "maxArea", r.maxArea, RANGES.maxArea, 1),
    ),
    check(
      "Counts for the body box",
      "rule",
      "inBox",
      r.inBox,
      "Off for parts that reach far out (weapon, effect)",
    ),
  );
}

export interface PartPickHandlers {
  select(i: number): void;
  toggleHide(i: number): void;
}

/** The part picker: its colour in the Parts view, a list of the parts (back to front, share of the body), hide toggle. */
export function renderPartPick(
  el: HTMLElement,
  v: Variant,
  counts: number[] | null,
  selected: number,
  on: PartPickHandlers,
): void {
  const p = v.parts[selected];
  if (!p) {
    el.replaceChildren(h("p", { class: "hint" }, "No part: add one."));
    return;
  }
  const total = counts ? counts.reduce((a, b) => a + b, 0) : 0;
  const options = v.parts.map((q, i) => {
    const n = counts?.[i + 1] ?? 0;
    const share = total ? (n / total) * 100 : 0;
    const pct = counts ? ` · ${share.toFixed(share < 1 && n ? 1 : 0)}%` : "";
    return h(
      "option",
      { value: String(i), selected: i === selected },
      `${i + 1}. ${q.name}${pct}${q.look.hide ? " (hidden)" : ""}`,
    );
  });
  const select = h("select", {
    attrs: { "aria-label": "Part" },
    title: `${p.name} (${p.id}), group ${p.group}`,
  }, ...options);
  select.addEventListener("change", () => on.select(Number(select.value)));
  const changed = p.look.color || p.look.hue || p.look.sat || p.look.light ||
    p.look.shade !== 100;
  const eye = h("button", {
    type: "button",
    class: "eye-btn",
    title: p.look.hide ? "Hidden: show it (H)" : "Hide it (H)",
    attrs: {
      "aria-pressed": String(p.look.hide),
      "aria-label": `Hide ${p.name}`,
    },
  }, p.look.hide ? "◌" : "●");
  eye.addEventListener("click", () => on.toggleHide(selected));
  el.replaceChildren(
    h("span", {
      class: changed ? "swatch tinted" : "swatch",
      style: { background: partHex(selected) },
      title: "Its colour in the Parts view (outlined: its look is changed)",
    }),
    select,
    eye,
  );
}

/** The selected part: its look, then how it is found. */
export function renderPart(
  el: HTMLElement,
  v: Variant,
  index: number,
  picking: boolean,
): void {
  const p = v.parts[index];
  if (!p) {
    el.replaceChildren();
    return;
  }
  el.replaceChildren(lookFields(p), ruleFields(v, p, picking));
}

/** The group of the selected part (`part`): which one, its size and place. */
export function renderGroup(
  el: HTMLElement,
  v: Variant,
  part: Part | undefined,
  g: Group | undefined,
): void {
  if (!part || !g) {
    el.replaceChildren(h("p", { class: "hint" }, "No part selected."));
    return;
  }
  const members =
    v.parts.filter((p) => p.group === g.id).map((p) => p.name).join(", ") ||
    "no part";
  el.replaceChildren(
    h(
      "div",
      { class: "field-row" },
      selectField(
        `Group of ${part.name}`,
        "part",
        "group",
        g.id,
        v.groups.map((x) => [x.id, x.name]),
        "Parts of a group move and scale together",
      ),
      textField("Name", "group", "name", g.name, { maxlength: "40" }),
    ),
    h("p", { class: "hint" }, `Parts: ${members}.`),
    slider(
      "Width",
      "group",
      "scaleX",
      g.scaleX,
      RANGES.scale,
      0.01,
      1,
      "Scale across, around the centre of the group's box in each cell",
    ),
    slider(
      "Height",
      "group",
      "scaleY",
      g.scaleY,
      RANGES.scale,
      0.01,
      1,
      "Scale up/down, around the anchor",
    ),
    slider(
      "Size",
      "group",
      "size",
      Math.round(Math.sqrt(g.scaleX * g.scaleY) * 100) / 100,
      RANGES.scale,
      0.01,
      1,
      "Width and height together",
    ),
    h(
      "div",
      { class: "field-row" },
      numField("Shift X", "group", "dx", g.dx, RANGES.shift, 1),
      numField("Shift Y", "group", "dy", g.dy, RANGES.shift, 1),
      selectField(
        "Anchor",
        "group",
        "anchor",
        g.anchor,
        ANCHORS.map((a) => [a, a]),
        "Point of the box kept in place when scaling",
      ),
    ),
    h(
      "div",
      { class: "btn-row" },
      action(
        "addGroup",
        "+ Group",
        "A new group, with the selected part in it",
      ),
      action("resetGroup", "Reset", "Size 1, no shift"),
      action(
        "removeGroup",
        "Remove",
        "Remove this group: its parts go to another one",
        "danger",
      ),
    ),
  );
}

export function renderStyle(el: HTMLElement, s: Style): void {
  el.replaceChildren(
    sub(
      "Size",
      slider(
        "Scale",
        "style",
        "scale",
        s.scale,
        RANGES.scale,
        0.01,
        1,
        "Around the feet",
      ),
      slider(
        "Width",
        "style",
        "scaleX",
        s.scaleX,
        RANGES.scale,
        0.01,
        1,
        "Thinner / wider, on top of Scale",
      ),
      slider(
        "Height",
        "style",
        "scaleY",
        s.scaleY,
        RANGES.scale,
        0.01,
        1,
        "Shorter / taller, on top of Scale",
      ),
      h(
        "div",
        { class: "field-row" },
        numField("Shift X", "style", "dx", s.dx, RANGES.shift, 1),
        numField("Shift Y", "style", "dy", s.dy, RANGES.shift, 1),
      ),
      selectField("Resampling", "style", "filter", s.filter, [[
        "nearest",
        "Nearest (crisp)",
      ], ["linear", "Linear (smooth)"]]),
    ),
    sub(
      "Colours",
      slider("Hue", "style", "hue", s.hue, RANGES.hue, 1, 0),
      slider("Saturation", "style", "sat", s.sat, RANGES.pct, 1, 0),
      slider("Light", "style", "light", s.light, RANGES.pct, 1, 0),
    ),
    sub(
      "Pixel look",
      h(
        "div",
        { class: "field-row" },
        numField(
          "Outline px",
          "style",
          "outline",
          s.outline,
          RANGES.outline,
          1,
        ),
        h(
          "label",
          { class: "field" },
          "Outline colour",
          colourInput(
            "style",
            "outlineColor",
            s.outlineColor,
            "Outline colour",
          ),
        ),
      ),
      slider(
        "Pixelate",
        "style",
        "pixelate",
        s.pixelate,
        RANGES.pixelate,
        1,
        1,
        "Block size: chunkier pixels",
      ),
      slider(
        "Posterize",
        "style",
        "posterize",
        s.posterize,
        RANGES.posterize,
        1,
        0,
        "Levels per channel (0: off)",
      ),
    ),
    h(
      "div",
      { class: "btn-row" },
      action(
        "resetStyle",
        "Reset style",
        "Size, colours and pixel look (not the denoise)",
        "danger",
      ),
    ),
  );
}

/** Denoise of the source colours, clean-up of the part masks, and of the result after the modifier. */
export function renderDenoise(el: HTMLElement, s: Style): void {
  const d = defaultStyle();
  el.replaceChildren(
    sub(
      "Source colours",
      slider(
        "Crisp edges",
        "style",
        "crisp",
        s.crisp,
        RANGES.crisp,
        1,
        d.crisp,
        "A pixel blending the two colours beside it takes the closer one. Least contrast of the two sides (0: off; lower: more edges)",
      ),
      slider(
        "Smooth faces",
        "style",
        "denoise",
        s.denoise,
        RANGES.denoise,
        1,
        d.denoise,
        "Averages close colours inside a face, edges kept (0: off; higher: flatter)",
      ),
      slider(
        "Palette",
        "style",
        "colours",
        s.colours,
        RANGES.colours,
        1,
        d.colours,
        "Every pixel takes the closest of this many main colours (0: off)",
      ),
    ),
    sub(
      "Part masks",
      slider(
        "Majority",
        "style",
        "smooth",
        s.smooth,
        RANGES.smooth,
        1,
        d.smooth,
        "Passes of the filter that gives stray pixels the part around them",
      ),
      slider(
        "Specks under",
        "style",
        "speckle",
        s.speckle,
        RANGES.speckle,
        1,
        d.speckle,
        "Smaller blobs of a part, inside other parts, join the closest one (0: off)",
      ),
      slider(
        "Fill gaps up to",
        "style",
        "gaps",
        s.gaps,
        RANGES.gaps,
        1,
        d.gaps,
        "Pixels of no part, in blobs up to this size, take the closest part beside them (0: off)",
      ),
      slider(
        "Min alpha",
        "style",
        "alphaMin",
        s.alphaMin,
        RANGES.alphaMin,
        1,
        d.alphaMin,
        "Fainter pixels belong to no part",
      ),
    ),
    sub(
      "After the modifier",
      slider(
        "Bridge cracks",
        "style",
        "bridge",
        s.bridge,
        RANGES.bridge,
        1,
        d.bridge,
        "Transparent cracks up to this width (px), where the reference had the body, take the colour of their closer side (0: off)",
      ),
      slider(
        "Crumbs up to",
        "style",
        "islands",
        s.islands,
        RANGES.islands,
        1,
        d.islands,
        "Blobs up to this size (px) the modifier made: detached ones are removed, ones of a stray colour take the colour around them (0: off)",
      ),
      slider(
        "Stray colour",
        "style",
        "stray",
        s.stray,
        RANGES.stray,
        1,
        d.stray,
        "How unlike the colour around it a crumb must be to be recoloured (0: off). Contrasts the reference had (eyes) stay",
      ),
      h(
        "p",
        { class: "hint" },
        "Only where the modifier changed the sheet, before the pixel look (outline).",
      ),
    ),
    h(
      "p",
      { class: "hint" },
      "Hold Space to compare with the original sheet. The Parts view shows pixels of no part hatched in red.",
    ),
    h(
      "div",
      { class: "btn-row" },
      action(
        "resetDenoise",
        "Default denoise",
        "Put back the default values of this section",
      ),
    ),
  );
}

export interface ExportInfo {
  exportRoot: string;
  confDir: string;
  sources: number;
  written: string[];
}

export function renderExport(
  el: HTMLElement,
  v: Variant,
  info: ExportInfo,
): void {
  const note = h("textarea", {
    value: v.note,
    dataset: { scope: "variant", key: "note" },
    attrs: { placeholder: "Note", maxlength: "500" },
  });
  const written = info.written.length
    ? h(
      "ol",
      { class: "written" },
      ...info.written.map((w) => h("li", null, w)),
    )
    : "";
  el.replaceChildren(
    h("label", { class: "field" }, "Note", note),
    textField("Export folder", "variant", "exportDir", v.exportDir, {
      pattern: "[A-Za-z0-9_-]+",
      maxlength: "64",
    }),
    h(
      "p",
      { class: "hint mono" },
      `${info.exportRoot}/${v.exportDir}/${v.name}-<animation>.png`,
    ),
    h(
      "div",
      { class: "btn-row" },
      action(
        "exportAll",
        `Export all (${info.sources})`,
        "Render the variant of every animation and write the PNGs",
        "primary",
      ),
      action(
        "download",
        "Download PNG",
        "The variant of this animation, as a file",
      ),
    ),
    written,
    sub(
      "Settings file",
      h("p", { class: "hint mono" }, `${info.confDir}/${v.name}.json`),
      h(
        "div",
        { class: "btn-row" },
        action("downloadJson", "Download JSON"),
        action(
          "loadJson",
          "Load JSON…",
          "Replace the edited variant with a file (saved on Save)",
        ),
        action(
          "resetParts",
          "Default parts",
          "Put back the default detection (the looks are lost)",
          "danger",
        ),
      ),
    ),
  );
}
