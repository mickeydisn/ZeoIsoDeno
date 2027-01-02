/// <reference lib="dom" />
/** Map Generator: the buttons of the inspector (reset, add, delete, pick). */
import { downloadText, setStatusLine } from "../../../libs/web/dom.ts";
import {
  defaultMapConf,
  formatMapFile,
  NOISE_INFO,
} from "@iso-engine/generator/map/conf.ts";
import { type Path, resetAt, setIn } from "@iso-engine/generator/map/viewer/model.ts";
import {
  type CurvePoint,
  type InspectorTab,
  type MapConf,
  type MapFileKey,
  type NoiseKey,
  sortedPoints,
} from "./types.ts";
import { biomeIndex } from "./ui/biomesTab.ts";
import { type LvlZone } from "@iso-engine/generator/map/plants/items.ts";
import { groupItems, newItemGroup, setGroupField } from "./ui/itemGroups.ts";
import { setReliefType } from "./relief.ts";
import { type MapApp } from "./app.ts";

export function bindActions(app: MapApp): void {
  const root = app.inspectorRoot;
  root.addEventListener("click", (ev) => {
    // Opening a noise layer's section shows that layer (on a click: rendering fires toggle too).
    const summary = (ev.target as Element).closest("summary");
    const sec = summary?.parentElement as HTMLDetailsElement | undefined;
    if (
      summary && sec && !sec.open && app.prefs.follow &&
      sec.dataset.open?.startsWith("noise-")
    ) {
      app.setLayer(NOISE_INFO[sec.dataset.open.slice(6) as NoiseKey].field);
    }
    const tabBtn = (ev.target as Element).closest<HTMLElement>("[data-tab]");
    if (tabBtn && root.contains(tabBtn)) {
      return app.setTab(tabBtn.dataset.tab as InspectorTab);
    }
    const btn = (ev.target as Element).closest<HTMLElement>("[data-act]");
    const c = app.current;
    if (!btn || !c) return;
    const conf = c.conf;
    const i = Number(btn.dataset.i);
    let next: MapConf | null = null;
    switch (btn.dataset.act) {
      case "reset":
        next = resetAt(conf, JSON.parse(btn.dataset.path!) as Path);
        break;
      case "reset-file": {
        const file = btn.dataset.file as MapFileKey;
        const d = defaultMapConf();
        next = { ...conf, [file]: d[file] };
        if (file === "world") next.world.description = conf.world.description;
        break;
      }
      case "oct-add": {
        const k = btn.dataset.layer as NoiseKey;
        const octs = conf.noise.layers[k].octaves;
        const last = octs[octs.length - 1];
        next = setIn(conf, ["noise", "layers", k, "octaves", octs.length], {
          a: last ? last.a / 2 : 1,
          f: last ? last.f * 2 : 0.1,
          t: 0,
        });
        break;
      }
      case "oct-del": {
        const k = btn.dataset.layer as NoiseKey;
        const octs = conf.noise.layers[k].octaves.filter((_, j) => j !== i);
        next = setIn(conf, ["noise", "layers", k, "octaves"], octs);
        break;
      }
      case "type-sel":
        setReliefType(app, btn.dataset.type!);
        if (btn.dataset.goto) app.setTab(btn.dataset.goto as InspectorTab);
        return;
      case "type-add": {
        const from = app.reliefType;
        const name = prompt(
          `Name of the new relief type (a copy of ${from}):`,
          "Custom",
        )?.trim();
        if (!name) return;
        if (!/^[A-Za-z0-9_-]{1,32}$/.test(name) || conf.relief.types[name]) {
          return setStatusLine(
            app.status,
            `"${name}": letters, digits, _ and -, not an existing type`,
            "error",
          );
        }
        next = setIn(
          conf,
          ["relief", "types", name],
          conf.relief.types[from],
        );
        app.prefs.reliefType = name;
        app.reliefPoint = -1;
        break;
      }
      case "type-del": {
        const types = { ...conf.relief.types };
        delete types[btn.dataset.type!];
        next = setIn(conf, ["relief", "types"], types);
        app.reliefPoint = -1;
        break;
      }
      case "pt-add": {
        // In the middle of the longest line inside 0..255.
        const t = app.reliefType;
        const pts = sortedPoints(conf.relief.types[t]).filter((p) =>
          p.byte >= 0 && p.byte <= 255
        );
        let best = -1, gap = 0;
        for (let k = 0; k + 1 < pts.length; k++) {
          if (pts[k + 1].byte - pts[k].byte > gap) {
            gap = pts[k + 1].byte - pts[k].byte, best = k;
          }
        }
        if (best < 0 || gap < 2) {
          return setStatusLine(
            app.status,
            "No room for a new point: drag one or double-click the graph",
            "error",
          );
        }
        const a = pts[best], b = pts[best + 1];
        const add: CurvePoint = {
          byte: Math.round((a.byte + b.byte) / 2),
          lvl: Math.round((a.lvl + b.lvl) / 2),
          pin: false,
        };
        const all = sortedPoints([...conf.relief.types[t], add]);
        app.reliefPoint = all.indexOf(add);
        next = setIn(conf, ["relief", "types", t], all);
        break;
      }
      case "pt-del": {
        const t = app.reliefType;
        next = setIn(
          conf,
          ["relief", "types", t],
          conf.relief.types[t].filter((_, j) => j !== i),
        );
        app.reliefPoint = -1;
        break;
      }
      case "biome-add": {
        const id = prompt(
          "Id of the new biome (letters, digits, _ and -):",
          "new",
        )?.trim();
        if (!id) return;
        if (
          !/^[A-Za-z0-9_-]{1,32}$/.test(id) ||
          conf.biomes.biomes.some((b) => b.id === id)
        ) {
          return setStatusLine(
            app.status,
            `"${id}": letters, digits, _ and -, not an existing id`,
            "error",
          );
        }
        next = setIn(conf, ["biomes", "biomes", conf.biomes.biomes.length], {
          id,
          name: id,
          lvlType: Object.keys(conf.relief.types)[0],
          rgb: ["128", "160 - lvl / 4", "96"],
        });
        app.prefs.biome = id;
        app.savePrefs();
        break;
      }
      case "biome-del": {
        const list = conf.biomes.biomes;
        app.prefs.biome = (list[i + 1] ?? list[i - 1])?.id ?? "";
        app.savePrefs();
        next = setIn(
          conf,
          ["biomes", "biomes"],
          list.filter((_, j) => j !== i),
        );
        break;
      }
      case "biome-step": {
        const list = conf.biomes.biomes;
        const b =
          list[biomeIndex(conf, app.prefs.biome) + Number(btn.dataset.d)];
        if (!b) return;
        app.prefs.biome = b.id;
        app.savePrefs();
        return app.renderInspector();
      }
      case "biome-items":
        app.prefs.itemFilter = btn.dataset.id!;
        return app.setTab("items");
      case "item-add": {
        if (!app.prefs.itemFilter) return;
        // A free eq for the new item, and the asset of the selected one (an existing asset).
        const asset =
          groupItems(conf.items.items, app.prefs.itemFilter).find((g) =>
            g.start === app.prefs.itemSel
          )?.asset ??
            app.assets.keys().next().value ?? "new_item";
        const used = new Set(
          groupItems(conf.items.items, app.prefs.itemFilter).filter((g) =>
            g.size === 4 && g.mod === 32
          ).map((g) => g.eq),
        );
        const eq = Array.from({ length: 32 }, (_, e) =>
          e).find((e) => !used.has(e)) ?? 0;
        const group = newItemGroup(app.prefs.itemFilter, asset).map((
          it,
          d,
        ) => ({ ...it, flore: { ...it.flore, eq: eq * 4 + d } }));
        app.prefs.itemSel = conf.items.items.length;
        app.savePrefs();
        next = setIn(conf, ["items", "items"], [
          ...conf.items.items,
          ...group,
        ]);
        break;
      }
      case "item-sel": {
        const g = Number(btn.dataset.g);
        app.prefs.itemSel = app.prefs.itemSel === g ? -1 : g;
        app.assetPick = false;
        app.savePrefs();
        return app.renderInspector();
      }
      case "item-zone":
        app.prefs.itemZone = btn.dataset.zone as LvlZone;
        app.savePrefs();
        return app.renderInspector();
      case "asset-pick-toggle":
        app.assetPick = !app.assetPick;
        return app.renderInspector();
      case "asset-pick": {
        const g = groupItems(conf.items.items, app.prefs.itemFilter).find((
          r,
        ) =>
          r.start === app.prefs.itemSel
        );
        if (!g) return;
        next = setIn(
          conf,
          ["items", "items"],
          setGroupField(conf.items.items, g, "asset", btn.dataset.asset!),
        );
        app.assetPick = false;
        break;
      }
      case "item-del": {
        app.prefs.itemSel = -1;
        const n = Number(btn.dataset.n) || 1;
        next = setIn(
          conf,
          ["items", "items"],
          conf.items.items.filter((_, j) => j < i || j >= i + n),
        );
        break;
      }
      case "copy-json":
        void navigator.clipboard.writeText(
          formatMapFile(app.prefs.jsonFile, conf),
        ).then(
          () => setStatusLine(app.status, `${app.prefs.jsonFile}.json copied`),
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
          `${app.prefs.current}-${app.prefs.jsonFile}.json`,
          formatMapFile(app.prefs.jsonFile, conf),
          "application/json",
        );
        return;
      default:
        return;
    }
    if (!next) return;
    c.conf = next;
    app.renderInspector();
    app.afterEdit();
  });
}
