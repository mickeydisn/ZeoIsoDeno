/**
 * Page controller: owns the state, wires the panels together and runs the
 * show -> generate -> draw cycle. Nothing is written.
 */
import {
  createInitialState,
  type EditorContext,
  type EditorState,
} from "./state.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { generateLayout } from "@iso-engine/generator/building/generate/generator.ts";
import { cellKey } from "@iso-engine/generator/building/generate/faces.ts";
import { byId } from "../../../libs/web/dom.ts";
import { drawGrid } from "./ui/gridCanvas.ts";
import { GeneratorPanel } from "./ui/generatorPanel.ts";
import { ReplayPanel } from "./ui/replayPanel.ts";
import { boundsOf, finalView, replayView } from "./ui/gridView.ts";
import { renderConfigPanel } from "./ui/panels/configPanel.ts";
import { bindLayerGraph, renderLayerGraph } from "./ui/graph/layerGraphPanel.ts";
import { FilesPanel } from "./ui/panels/filesPanel.ts";
import { CheckPanel } from "./ui/panels/checkPanel.ts";

export class EditorApp implements EditorContext {
  readonly state: EditorState = createInitialState();

  private readonly configRoot = byId("cfgbox");
  private readonly graphRoot = byId("graphbox");
  private readonly generator = new GeneratorPanel();
  private readonly replay = new ReplayPanel();
  private readonly files = new FilesPanel(byId("filebox"), (cfg) => this.show(cfg));
  private readonly checks = new CheckPanel(byId("checkbox"), () => ({
    isBlocked: (x, y) => this.state.blocked.has(cellKey(x, y)),
    start: this.state.start,
    startTile: this.generator.startTile,
  }));

  start(): void {
    bindLayerGraph(this.graphRoot);
    this.generator.bind(this);
    this.replay.bind(this);
    this.checks.bind(this);
    this.show(this.state.cfg);
    // Then default.json from iso-config/generator-building-graph/ replaces the built-in config.
    void this.files.start();
  }

  private show(cfg: BuildingConfig): void {
    normalizeConfig(cfg);
    this.state.cfg = cfg;
    this.configRoot.innerHTML = renderConfigPanel(cfg);
    const grow = cfg.phases.filter((p) => p.kind === "grow").length;
    byId("phaseSum").textContent = cfg.phases.length
      ? `${grow} grow · ${cfg.phases.length - grow} close`
      : "none";
    this.graphRoot.innerHTML = renderLayerGraph(cfg);
    this.checks.update(cfg);
    this.generator.refreshStartOptions(cfg);
    this.regenerate();
  }

  regenerate = (): void => {
    const { state, generator } = this;
    const result = generateLayout(state.cfg, {
      seed: generator.seed,
      isBlocked: (x, y) => state.blocked.has(cellKey(x, y)),
      start: state.start,
      startTile: generator.startTile,
    });
    state.result = result.ok ? result : null;
    state.bounds = result.ok
      ? boundsOf(result.cells.values(), state.blocked, state.start)
      : null;
    generator.showResult(result, state.cfg);
    this.replay.setResult(state.result, state.cfg);
    this.redraw();
  };

  redraw = (): void => {
    const { state, generator, replay } = this;
    const { result, bounds } = state;
    const view = !result || !bounds
      ? null
      : replay.atEnd
      ? finalView(result, bounds)
      : replayView(result, bounds, replay.step);
    state.origin = drawGrid(generator.canvas, state.cfg, view, {
      cellSize: generator.cellSize,
      showEdges: generator.showEdges,
      blocked: state.blocked,
    });
  };
}
