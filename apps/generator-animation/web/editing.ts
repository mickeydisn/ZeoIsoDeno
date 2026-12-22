/// <reference lib="dom" />
/** Animation Variants: the edits of a variant (fields, buttons, colour seeds, parts). */
import { clampNum, typedNum } from "@iso-engine/core/num.ts";
import {
  defaultGroup,
  defaultGroups,
  defaultLook,
  defaultParts,
  defaultRule,
  defaultStyle,
  DENOISE_KEYS,
  formatVariant,
  resetStyleKeys,
  slugId,
  uniqueId,
} from "@iso-engine/generator/anim/model.ts";
import type { Group, Part, Style } from "./types.ts";
import { ASSET_CONF_NAME, ASSET_DIRS_ANIM } from "@iso-engine/config/paths.ts";
import { downloadText } from "../../../libs/web/dom.ts";
import type { Scope } from "./ui/fields.ts";
import { renderDenoise, renderStyle } from "./ui/inspector.ts";
import { RANGE_OF } from "./prefs.ts";
import {
  edited,
  selectPart,
  showExportPanel,
  showGroupPanel,
  showPartPanel,
} from "./panels.ts";
import { loadJson } from "./variants.ts";
import { downloadPng, exportAll } from "./exportPng.ts";
import { type AnimGenApp } from "./app.ts";

// ------------------------------------------------------------ editing

export function onField(
  app: AnimGenApp,
  el: HTMLInputElement,
  final: boolean,
): void {
  const scope = el.dataset.scope as Scope | undefined;
  const key = el.dataset.key;
  if (!scope || !key) return;
  const p = app.part();
  const num = (current: number) => {
    const range = RANGE_OF[key];
    const n = final
      ? clampNum(el.value, range, current)
      : typedNum(el.value, range, current);
    if (final && el.type === "number") el.value = String(n);
    return n;
  };
  let rebuild: "part" | "group" | "parts" | null = null;

  switch (scope) {
    case "part": {
      if (!p) return;
      if (key === "group") {
        p.group = el.value;
        rebuild = "group";
      }
      break;
    }
    case "look": {
      if (!p) return;
      if (key === "hide" || key === "fill") p.look[key] = el.checked;
      else if (key === "color") {
        p.look.color = el.value;
        if (final) rebuild = "part";
      } else if (
        key === "hue" || key === "sat" || key === "light" || key === "shade"
      ) p.look[key] = num(p.look[key]);
      break;
    }
    case "rule": {
      if (!p) return;
      const r = p.rule;
      if (key === "tol") r.tol = num(r.tol);
      else if (key === "band0") r.band = [num(r.band[0]), r.band[1]];
      else if (key === "band1") r.band = [r.band[0], num(r.band[1])];
      else if (key === "maxArea") r.maxArea = num(r.maxArea);
      else if (key === "inBox") r.inBox = el.checked;
      else if (key === "inside") r.inside = el.value || null;
      else if (key === "dirs") {
        const dir = el.dataset.dir as typeof ASSET_DIRS_ANIM[number];
        const set = new Set(r.dirs);
        if (el.checked) set.add(dir);
        else set.delete(dir);
        r.dirs = set.size === ASSET_DIRS_ANIM.length
          ? []
          : ASSET_DIRS_ANIM.filter((d) => set.has(d));
        if (!r.dirs.length) rebuild = "part";
      }
      break;
    }
    case "group": {
      const g = app.group();
      if (!g) return;
      if (key === "name") {
        g.name = el.value.trim().slice(0, 40) || g.id;
        if (final) rebuild = "part";
      } else if (key === "anchor") g.anchor = el.value as Group["anchor"];
      else if (key === "size") {
        g.scaleX = g.scaleY = num(Math.sqrt(g.scaleX * g.scaleY));
        for (const k of ["scaleX", "scaleY"]) {
          for (
            const input of app.el.groupBody.querySelectorAll<
              HTMLInputElement
            >(`[data-scope="group"][data-key="${k}"]`)
          ) {
            input.value = String(g.scaleX);
          }
        }
      } else if (
        key === "scaleX" || key === "scaleY" || key === "dx" || key === "dy"
      ) g[key] = num(g[key]);
      break;
    }
    case "style": {
      const s = app.v.style;
      if (key === "outlineColor") s.outlineColor = el.value;
      else if (key === "filter") {
        s.filter = el.value === "linear" ? "linear" : "nearest";
      } else if (key in RANGE_OF && key in s) {
        const k = key as Exclude<keyof Style, "outlineColor" | "filter">;
        s[k] = num(s[k]);
        // 1 palette colour would flatten the whole character.
        if (k === "colours" && s.colours === 1) s.colours = final ? 2 : 0;
      }
      break;
    }
    case "variant": {
      if (key === "note") app.v.note = el.value.slice(0, 500);
      else if (key === "exportDir") {
        const ok = ASSET_CONF_NAME.test(el.value);
        el.setCustomValidity(ok ? "" : "letters, digits, _ and - only");
        if (ok) app.v.exportDir = el.value;
        if (final && ok) showExportPanel(app);
      }
      break;
    }
  }
  if (rebuild === "part") showPartPanel(app);
  if (rebuild === "group" || rebuild === "part") showGroupPanel(app);
  edited(app);
}

export function onAction(app: AnimGenApp, name: string, el: HTMLElement): void {
  const p = app.part();
  switch (name) {
    case "colourOn": {
      if (!p) return;
      const on = (el as HTMLInputElement).checked;
      const input = app.el.partBody.querySelector<HTMLInputElement>(
        '[data-scope="look"][data-key="color"]',
      );
      p.look.color = on ? (input?.value ?? p.rule.seeds[0] ?? "#888888") : null;
      showPartPanel(app);
      break;
    }
    case "resetLook":
      if (!p) return;
      p.look = defaultLook();
      showPartPanel(app);
      break;
    case "removeSeed":
      if (!p) return;
      p.rule.seeds.splice(Number(el.dataset.index), 1);
      showPartPanel(app);
      break;
    case "mainSeed": {
      if (!p) return;
      const i = Number(el.dataset.index);
      if (i > 0) p.rule.seeds.unshift(...p.rule.seeds.splice(i, 1));
      showPartPanel(app);
      break;
    }
    case "pick":
      setPicking(app, !app.picking);
      return;
    case "addGroup": {
      const name = prompt("Name of the new group", "Group")?.trim();
      if (!name) return;
      const id = uniqueId(
        slugId(name, "group"),
        app.v.groups.map((g) => g.id),
      );
      app.v.groups.push(defaultGroup(id, name.slice(0, 40)));
      if (p) p.group = id;
      showPartPanel(app);
      showGroupPanel(app);
      break;
    }
    case "resetGroup": {
      const g = app.group();
      if (!g) return;
      Object.assign(g, { scaleX: 1, scaleY: 1, dx: 0, dy: 0 });
      showGroupPanel(app);
      break;
    }
    case "removeGroup": {
      const g = app.group();
      if (!g) return;
      const to = app.v.groups.find((x) => x !== g);
      if (!to) {
        return app.status("The last group cannot be removed.", "error");
      }
      const users = app.v.parts.filter((q) => q.group === g.id);
      if (
        users.length &&
        !confirm(
          `Remove the group ${g.name}? ${
            users.map((q) => q.name).join(", ")
          } go to ${to.name}.`,
        )
      ) return;
      for (const q of users) q.group = to.id;
      app.v.groups = app.v.groups.filter((x) => x !== g);
      showPartPanel(app);
      showGroupPanel(app);
      break;
    }
    case "resetStyle":
      app.v.style = resetStyleKeys(
        app.v.style,
        (Object.keys(defaultStyle()) as (keyof Style)[]).filter((k) =>
          !(DENOISE_KEYS as readonly string[]).includes(k)
        ),
      );
      renderStyle(app.el.styleBody, app.v.style);
      break;
    case "resetDenoise":
      app.v.style = resetStyleKeys(app.v.style, DENOISE_KEYS);
      renderDenoise(app.el.denoiseBody, app.v.style);
      break;
    case "resetParts":
      if (
        !confirm(
          "Put back the default parts and groups? The looks and sizes of app variant are lost.",
        )
      ) return;
      app.v.parts = defaultParts();
      app.v.groups = defaultGroups();
      selectPart(app, 0);
      break;
    case "exportAll":
      void exportAll(app);
      return;
    case "download":
      void downloadPng(app);
      return;
    case "downloadJson":
      downloadText(
        `${app.v.name}.json`,
        formatVariant(app.v),
        "application/json",
      );
      return;
    case "loadJson":
      app.el.jsonFile.click();
      return;
    default:
      return;
  }
  edited(app);
}

export function setPicking(app: AnimGenApp, on: boolean): void {
  app.picking = on;
  app.el.pickMode.checked = on;
  app.stage.setPicking(on);
  showPartPanel(app);
}

export function addSeed(app: AnimGenApp, hex: string): void {
  const p = app.part();
  if (!p) return app.status("Select a part first.", "error");
  if (p.rule.seeds.includes(hex)) {
    return app.status(`${hex} is already a colour of ${p.name}.`);
  }
  p.rule.seeds.push(hex);
  showPartPanel(app);
  edited(app);
  app.status(`${hex} added to ${p.name}.`);
}

export function addPart(app: AnimGenApp): void {
  const name = prompt("Name of the new part", "Part")?.trim();
  if (!name) return;
  const id = uniqueId(slugId(name), app.v.parts.map((p) => p.id));
  const group = app.part()?.group ?? app.v.groups[0]?.id ?? "body";
  if (!app.v.groups.some((g) => g.id === group)) {
    app.v.groups.push(defaultGroup(group));
  }
  app.v.parts.splice(app.selected + 1, 0, {
    id,
    name: name.slice(0, 40),
    group,
    rule: defaultRule(),
    look: defaultLook(),
  });
  selectPart(app, app.selected + 1);
  setPicking(app, true);
  edited(app);
  app.status(
    `${name}: click its colours on the sheet (or the palette), then set its band.`,
  );
}

export function renamePart(app: AnimGenApp): void {
  const p = app.part();
  if (!p) return;
  const name = prompt("Name of the part", p.name)?.trim();
  if (!name || name === p.name) return;
  p.name = name.slice(0, 40);
  showPartPanel(app);
  showGroupPanel(app);
  edited(app);
}

export function movePart(app: AnimGenApp, step: number): void {
  const i = app.selected, j = i + step;
  if (j < 0 || j >= app.v.parts.length) return;
  [app.v.parts[i], app.v.parts[j]] = [app.v.parts[j], app.v.parts[i]];
  selectPart(app, j);
  edited(app);
}

export function removePart(app: AnimGenApp): void {
  const p = app.part();
  if (!p || !confirm(`Remove the part ${p.name}?`)) return;
  app.v.parts.splice(app.selected, 1);
  for (const q of app.v.parts) {
    if (q.rule.inside === p.id) q.rule.inside = null;
  }
  selectPart(app, app.selected);
  edited(app);
}
