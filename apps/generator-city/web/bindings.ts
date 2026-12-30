/// <reference lib="dom" />
/** City Config Editor: the listeners of the menus, the inspector and the keys. */
import { byId, downloadText, isTyping, setStatusLine } from "../../../libs/web/dom.ts";
import { mountUndo } from "../../../libs/web/undoButtons.ts";
import { type CitySectionKey } from "@iso-engine/generator/city/fields.ts";
import { formatCityConf } from "@iso-engine/generator/city/conf.ts";
import { typedNum } from "@iso-engine/core/num.ts";
import {
  defaultValue,
  fieldNumber,
  fieldOf,
  getField,
  hexToRgb,
  isDirty,
  resetSection,
  setField,
} from "@iso-engine/generator/city/model.ts";
import { DEFAULT_TERRAIN, TERRAIN_RANGES, type TerrainParams } from "@iso-engine/generator/city/sim/terrain.ts";
import { editDistricts } from "./ui/districts.ts";
import { pathOf, refreshRow } from "./ui/inspector.ts";
import { type CityApp } from "./app.ts";

export function bindConfigSection(app: CityApp): void {
  byId("btnSave").addEventListener("click", () => void app.files.save());
  byId("btnSaveAll").addEventListener("click", () => void app.files.saveAll());
  byId("btnRevert").addEventListener("click", () => app.files.revert());
  byId("btnReload").addEventListener("click", () => void app.files.reload());
}

export function bindSidebar(app: CityApp): void {
  app.listRoot.addEventListener("change", () => {
    if (app.listRoot.value) app.open(app.listRoot.value);
  });
  byId("btnNew").addEventListener("click", () => void app.files.newConfig());
  byId("btnDuplicate").addEventListener("click", () => void app.files.duplicate());
  byId("btnRename").addEventListener("click", () => void app.files.rename());
  byId("btnDelete").addEventListener("click", () => void app.files.remove());

  app.mapConfRoot.addEventListener("input", (ev) => {
    const el = ev.target as HTMLInputElement;
    const key = el.dataset.t as keyof TerrainParams | undefined;
    if (!key) return;
    if (key === "map") return app.setTerrain({ map: el.value }, true);
    const value = typedNum(el.value, {
      min: TERRAIN_RANGES[key].min,
      max: TERRAIN_RANGES[key].max,
    }, app.prefs.terrain[key]);
    const out = document.getElementById(`t-${key}-v`);
    if (out) out.textContent = String(value);
    app.setTerrain({ [key]: value }, false);
  });
  app.mapConfRoot.addEventListener("click", (ev) => {
    const act = (ev.target as Element).closest<HTMLElement>("[data-act]")
      ?.dataset.act;
    if (act === "goto-city") app.gotoCity();
    else if (act === "city-here") app.moveCity(app.map.centre);
    else if (act === "reset-area") {
      app.setTerrain({
        size: DEFAULT_TERRAIN.size,
        buildSize: DEFAULT_TERRAIN.buildSize,
      });
    }
  });

  byId("btnVariations").addEventListener(
    "click",
    () => void app.variations(),
  );
  byId("variations").addEventListener("click", (ev) => {
    const v = (ev.target as Element).closest<HTMLElement>("[data-x]");
    if (!v) return;
    app.setTerrain({ x: +v.dataset.x!, y: +v.dataset.y! });
    app.gotoCity();
  });
}

export function bindStage(app: CityApp): void {
  app.replay.speedSel.addEventListener("change", () => {
    app.prefs.speed = app.replay.speedSel.value;
    app.savePrefs();
  });
}

export function bindInspector(app: CityApp): void {
  const root = app.inspectorRoot;
  root.addEventListener("input", (ev) => {
    const c = app.current;
    const el = ev.target as HTMLInputElement;
    if (!c) return;
    if (el.id === "f-description") {
      c.conf = { ...c.conf, description: el.value };
      return app.afterEdit();
    }
    if (el.classList.contains("ds-name") || el.classList.contains("ds-list")) {
      const next = editDistricts(c.conf, el.classList.contains("ds-name") ? "ds-name" : "ds-list", +el.dataset.i!, el.value);
      return next ? app.setConf(next) : undefined;
    }
    if (el.classList.contains("bl-name")) {
      const name = el.value.trim();
      if (!name) return;
      const list = [...c.conf.mainBuilding.buildList];
      list[+el.dataset.i!] = name;
      c.conf = setField(
        c.conf,
        { section: "mainBuilding", key: "buildList" },
        list,
      );
      refreshRow(root, c.conf, { section: "mainBuilding", key: "buildList" });
      return app.afterEdit();
    }
    if (!el.classList.contains("fv")) return;
    const path = pathOf(el);
    const field = fieldOf(path);
    if (!field) return;
    let value: unknown;
    if (field.kind === "bool") value = el.checked;
    else if (field.kind === "color") {
      value = hexToRgb(el.value) ?? getField(c.conf, path);
    } else {
      const cur = getField(c.conf, path) as number;
      value = typedNum(el.value, {
        min: field.min ?? -Infinity,
        max: field.max ?? Infinity,
        integer: field.kind === "int",
      }, cur);
    }
    c.conf = setField(c.conf, path, value);
    refreshRow(root, c.conf, path);
    app.afterEdit();
  });

  // On commit: show the clamped number, and the warnings of the type list.
  root.addEventListener("change", (ev) => {
    const c = app.current;
    const el = ev.target as HTMLInputElement;
    if (!c) return;
    if (el.classList.contains("bl-name") || el.classList.contains("ds-list")) return app.renderInspector();
    if (el.classList.contains("fv") && el.type === "number") {
      const path = pathOf(el);
      const field = fieldOf(path)!;
      const value = fieldNumber(
        field,
        el.value,
        getField(c.conf, path) as number,
      );
      el.value = String(value);
      if (value !== getField(c.conf, path)) {
        c.conf = setField(c.conf, path, value);
        refreshRow(root, c.conf, path);
        app.afterEdit();
      }
    }
  });

  root.addEventListener("click", (ev) => {
    const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
    const c = app.current;
    if (!btn || !c) return;
    const act = btn.dataset.act;
    const listPath = {
      section: "mainBuilding" as CitySectionKey,
      key: "buildList",
    };
    const list = [...c.conf.mainBuilding.buildList];
    const i = Number(btn.dataset.i);
    const districts = editDistricts(c.conf, act!, i);
    if (districts) c.conf = districts;
    switch (districts ? "districts" : act) {
      case "districts":
        break;
      case "reset-field": {
        const path = pathOf(btn);
        c.conf = setField(c.conf, path, defaultValue(path));
        break;
      }
      case "reset-section":
        c.conf = resetSection(c.conf, btn.dataset.section as CitySectionKey);
        break;
      case "bl-add":
        list.push(
          app.knownTypes.find((k) => !list.includes(k.id))?.id ??
            list[list.length - 1],
        );
        c.conf = setField(c.conf, listPath, list);
        break;
      case "bl-del":
        if (list.length < 2) return;
        list.splice(i, 1);
        c.conf = setField(c.conf, listPath, list);
        break;
      case "bl-up":
        if (i < 1) return;
        [list[i - 1], list[i]] = [list[i], list[i - 1]];
        c.conf = setField(c.conf, listPath, list);
        break;
      case "copy-json":
        void navigator.clipboard.writeText(formatCityConf(c.conf)).then(
          () => setStatusLine(app.status, "JSON copied"),
          () =>
            setStatusLine(
              app.status,
              "Could not copy: no clipboard access",
              "error",
            ),
        );
        return;
      case "download-json":
        downloadText(
          `${app.prefs.current}.json`,
          formatCityConf(c.conf),
          "application/json",
        );
        return;
      default:
        return;
    }
    app.renderInspector();
    app.afterEdit();
  });
}

export function bindUndo(app: CityApp): void {
  const step = (way: "undo" | "redo") => {
    const c = app.current;
    if (!c || !app.histories.stepInto(app.prefs.current, c, way)) return;
    app.renderInspector();
    app.afterEdit();
  };
  app.refreshUndo = mountUndo({
    before: byId("btnRevert"),
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: () => app.histories.can(app.prefs.current, "undo"),
    canRedo: () => app.histories.can(app.prefs.current, "redo"),
    seal: () => app.histories.seal(app.prefs.current),
  });
}

export function bindKeys(app: CityApp): void {
  document.addEventListener("keydown", (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
      ev.preventDefault();
      if (app.current && isDirty(app.current)) void app.files.save();
      return;
    }
    if (isTyping() || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const names = [...app.configs.keys()];
    const at = names.indexOf(app.prefs.current);
    switch (ev.key) {
      case "ArrowUp":
      case "ArrowDown": {
        const next = names[at + (ev.key === "ArrowUp" ? -1 : 1)];
        if (next) app.open(next);
        break;
      }
      case "ArrowLeft":
        app.replay.go(app.replay.step - 1);
        break;
      case "ArrowRight":
        app.replay.go(app.replay.step + 1);
        break;
      case "Home":
        app.replay.go(0);
        break;
      case "End":
        app.replay.go(Infinity);
        break;
      case " ":
        app.replay.toggle();
        break;
      default:
        return;
    }
    ev.preventDefault();
  });
}
