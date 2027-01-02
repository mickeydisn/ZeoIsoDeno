/// <reference lib="dom" />
/** Map Generator: the values typed in the inspector (read, checked, put in the config). */
import { byId, setStatusLine } from "../../../libs/web/dom.ts";
import { checkColorExpr } from "@iso-engine/generator/map/conf.ts";
import {
  dirtyFiles,
  getIn,
  parseNumber,
  type Path,
  setIn,
} from "@iso-engine/generator/map/viewer/model.ts";
import { type MapConf, type MapFileKey, sortedPoints } from "./types.ts";
import { refreshMarks } from "./ui/inspector.ts";
import { filterAssetTree } from "./ui/itemsTab.ts";
import { isItemMod } from "@iso-engine/generator/map/plants/items.ts";
import {
  groupItems,
  groupValue,
  type ItemField,
  setGroupField,
} from "./ui/itemGroups.ts";
import { ReliefGraphEditor } from "./ui/reliefGraph.ts";
import { setReliefPoints, updateReliefGraph } from "./relief.ts";
import { type MapApp } from "./app.ts";

// ---------- edits ----------

/** A typed value, or an error to show next to the control. */
export function readValue(
  app: MapApp,
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  conf: MapConf,
): { value?: unknown; error?: string } {
  const kind = el.dataset.kind;
  switch (kind) {
    case "num":
    case "int":
    case "inv": {
      const d = parseNumber(el.value);
      // "inv": the input is the denominator d of 1 / d (0 stays 0).
      const v = kind === "inv" && d !== null ? (d === 0 ? 0 : 1 / d) : d;
      if (v === null) return { error: "not a number" };
      if (kind === "int" && !Number.isInteger(v)) {
        return { error: "a whole number" };
      }
      const min = el.dataset.min !== undefined
        ? Number(el.dataset.min)
        : -Infinity;
      const max = el.dataset.max !== undefined
        ? Number(el.dataset.max)
        : Infinity;
      if (v < min || v > max) return { error: `between ${min} and ${max}` };
      return { value: v };
    }
    case "expr": {
      const err = checkColorExpr(el.value);
      return err ? { error: err } : { value: el.value.trim() };
    }
    case "ids": {
      const ids = el.value.split(/[\s,]+/).filter(Boolean);
      const known = new Set(conf.biomes.biomes.map((b) => b.id));
      const bad = ids.filter((id) => !known.has(id));
      return bad.length
        ? { error: `unknown biome id: ${bad.join(", ")}` }
        : { value: ids };
    }
    case "big":
      return {
        value: (el as HTMLInputElement).checked
          ? { period: 400, a: 0.1, t: 0 }
          : null,
      };
    case "bool":
      return { value: (el as HTMLInputElement).checked };
    case "select":
      return { value: el.value };
    default: {
      const path = JSON.parse(el.dataset.path!) as Path;
      if (path.join(".") === "world.seed" && !el.value.trim()) {
        return { error: "the seed cannot be empty" };
      }
      if (path[path.length - 1] === "key" && !el.value.trim()) {
        return { error: "the item key cannot be empty" };
      }
      return { value: el.value };
    }
  }
}

/** An input of an Items tab row: sets the field on the row's entries (its 4 directions). */
export function editItemRow(app: MapApp, el: HTMLInputElement): void {
  const c = app.current!;
  const items = c.conf.items.items;
  const g = groupItems(items, app.prefs.itemFilter).find((r) =>
    r.start === Number(el.dataset.g)
  );
  if (!g) return;
  const f = el.dataset.f as ItemField;
  let value: string | number, error: string | undefined;
  if (el.dataset.kind === "text") {
    value = el.value.trim();
    if (f === "asset" && !value) error = "the asset name cannot be empty";
    else if (/[#\s]/.test(value)) error = "no # and no space";
  } else {({ value, error } = readValue(app, el, c.conf) as {
      value: number;
      error?: string;
    });}
  el.classList.toggle("is-bad", !!error);
  if (error) {
    el.title = error;
    setStatusLine(app.status, error, "error");
    return;
  }
  if (f === "mod" && !isItemMod(value as number)) {
    return setStatusLine(app.status, "mod: a power of 2, 1 to 256", "error");
  }
  if (groupValue(items, g, f) === value) return;
  let next = setGroupField(items, g, f, value);
  // A smaller mod: eq stays under it.
  if (f === "mod" && g.eq >= (value as number)) {
    next = setGroupField(next, g, "eq", g.eq % (value as number));
  }
  c.conf = setIn(c.conf, ["items", "items"], next);
  if (f === "filter") {
    app.inspectorRoot.querySelectorAll<HTMLCanvasElement>(
      `.it-tile.is-sel canvas, canvas.it-big`,
    ).forEach((cv) => cv.dataset.filter = String(value));
    app.thumbs.paint(app.inspectorRoot);
  }
  refreshMarks(app.inspectorRoot, c.conf, dirtyFiles(c));
  app.afterEdit();
}

export function bindInputs(app: MapApp): void {
  const root = app.inspectorRoot;
  byId<HTMLInputElement>("followToggle").addEventListener("change", (ev) => {
    app.prefs.follow = (ev.target as HTMLInputElement).checked;
    app.savePrefs();
  });

  root.addEventListener("input", (ev) => {
    const el = ev.target as
      | HTMLInputElement
      | HTMLSelectElement
      | HTMLTextAreaElement;
    const c = app.current;
    if (!c) return;
    if (el.id === "assetSearch") {
      app.assetQuery = el.value;
      return filterAssetTree(app.inspectorRoot, el.value);
    }
    if (el.id === "itemFilter") {
      app.prefs.itemFilter = el.value;
      app.prefs.itemSel = -1;
      app.assetPick = false;
      app.savePrefs();
      return app.renderInspector();
    }
    if (el.id === "biomeSel") {
      app.prefs.biome = el.value;
      app.savePrefs();
      return app.renderInspector();
    }
    if (el.id === "reliefLand") {
      app.prefs.reliefLand = (el as HTMLInputElement).checked;
      app.savePrefs();
      return updateReliefGraph(app);
    }
    if (el.id === "jsonFile") {
      app.prefs.jsonFile = el.value as MapFileKey;
      app.savePrefs();
      return app.updateJson();
    }
    if (el.classList.contains("gv")) {
      return editItemRow(app, el as HTMLInputElement);
    }
    if (!el.classList.contains("fv")) return;
    const { value, error } = readValue(app, el, c.conf);
    el.classList.toggle("is-bad", !!error);
    if (error) {
      el.title = error;
      setStatusLine(app.status, error, "error");
      return;
    }
    const path = JSON.parse(el.dataset.path!) as Path;
    if (JSON.stringify(getIn(c.conf, path)) === JSON.stringify(value)) return;
    c.conf = setIn(c.conf, path, value);
    // Selects and the big noise change what the tab shows (colours, rows): render it again.
    if (el.dataset.kind === "select" || el.dataset.kind === "big") {
      app.renderInspector();
    } else {
      refreshMarks(root, c.conf, dirtyFiles(c));
      if (path[0] === "relief" || path[0] === "world") {
        updateReliefGraph(app);
      }
    }
    app.afterEdit();
  });
  // An item field left: the warnings, the eq choices and the graph follow.
  root.addEventListener("change", (ev) => {
    if ((ev.target as HTMLElement).classList.contains("gv")) {
      app.renderInspector();
    }
  });
  // A point's byte typed out of order: sorted once the field is left.
  root.addEventListener("change", (ev) => {
    const el = ev.target as HTMLElement;
    const c = app.current;
    if (!c || !el.dataset?.path) return;
    const path = JSON.parse(el.dataset.path) as Path;
    if (path[0] !== "relief" || path[1] !== "types" || path[4] !== "byte") {
      return;
    }
    const t = path[2] as string, pts = c.conf.relief.types[t];
    const sorted = sortedPoints(pts);
    if (sorted.every((p, i) => p === pts[i])) return;
    app.reliefPoint = sorted.indexOf(pts[path[3] as number]);
    c.conf = setIn(c.conf, ["relief", "types", t], sorted);
    app.renderInspector();
    app.afterEdit();
  });
  app.reliefEditor = new ReliefGraphEditor(root, {
    conf: () => app.current?.conf ?? null,
    type: () => app.reliefType,
    selectPoint: (i) => {
      app.reliefPoint = i;
      root.querySelectorAll<HTMLElement>("table.points tr[data-pt]").forEach((
        tr,
      ) => tr.classList.toggle("is-sel", Number(tr.dataset.pt) === i));
    },
    setPoints: (t, pts, live) => setReliefPoints(app, t, pts, live),
    redraw: (range) => updateReliefGraph(app, range),
  });
}
