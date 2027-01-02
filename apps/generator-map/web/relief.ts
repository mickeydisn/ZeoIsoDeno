/// <reference lib="dom" />
/** Map Generator: the relief graph of the Relief tab (shown type, its marker, its points). */
import { setIn } from "@iso-engine/generator/map/viewer/model.ts";
import { type CurvePoint } from "./types.ts";
import { reliefGraphSvg, type ReliefGraphView } from "./ui/reliefGraph.ts";
import { sampleAt } from "./tile.ts";
import { type MapApp } from "./app.ts";

export function reliefView(app: MapApp): Omit<ReliefGraphView, "conf"> {
  const s = sampleAt(app, app.prefs.pinned);
  let marker: ReliefGraphView["marker"] = null;
  if (s) {
    const r = s.block.region, bi = r.biome[s.i];
    const type = s.block.conf.biomes.biomes[bi]?.lvlType;
    if (type) {
      marker = {
        byte: r.fields.fLvl[s.i],
        raw: r.fields.rLvl[s.i] * 255,
        type,
      };
    }
  }
  return {
    type: app.reliefType,
    point: app.reliefPoint,
    hist: app.hist,
    marker,
    land: app.prefs.reliefLand,
  };
}

/** Only the graph (keeps the rest of the tab, its focus and scroll). */
export function updateReliefGraph(app: MapApp, range?: [number, number]): void {
  const box = app.prefs.tab === "relief"
    ? document.getElementById("reliefGraph")
    : null;
  if (box && app.current) {
    box.innerHTML = reliefGraphSvg({
      conf: app.current.conf,
      ...reliefView(app),
      range: range ?? app.reliefEditor?.range,
    });
  }
}

export function setReliefType(app: MapApp, type: string): void {
  if (type === app.reliefType) return;
  app.prefs.reliefType = type;
  app.reliefPoint = -1;
  app.renderInspector();
  app.savePrefs();
}

export function setReliefPoints(
  app: MapApp,
  type: string,
  points: CurvePoint[],
  live: boolean,
): void {
  const c = app.current;
  if (!c) return;
  c.conf = setIn(c.conf, ["relief", "types", type], points);
  if (!live) app.renderInspector();
  // A drag is one undo step: its moves are coalesced until the release.
  app.afterEdit(false, live ? "relief-drag" : undefined);
  if (!live) app.histories.seal(app.prefs.current);
}
