/**
 * Editor controller: owns the state, wires the panels together and runs the
 * render -> generate -> draw cycle.
 */
import { mountUndo, typingKey } from "../../../libs/web/undoButtons.ts";
import { GraphHistory } from "./undo.ts";
import {
  createInitialState,
  type EditorContext,
  type EditorState,
} from "./state.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { generateLayout } from "@iso-engine/generator/building/generate/generator.ts";
import { cellKey } from "@iso-engine/generator/building/generate/faces.ts";
import { byId } from "../../../libs/web/dom.ts";
import { drawGrid } from "./ui/gridCanvas.ts";
import { GeneratorPanel } from "./ui/generatorPanel.ts";
import { ReplayPanel } from "./ui/replayPanel.ts";
import { boundsOf, finalView, replayView } from "./ui/gridView.ts";
import { bindConfigPanel, renderConfigPanel } from "./ui/panels/configPanel.ts";
import { bindLayersPanel, renderLayersPanel } from "./ui/panels/layersPanel.ts";
import {
  bindLayerGraph,
  renderLayerGraph,
  renderLinkList,
} from "./ui/graph/layerGraphPanel.ts";
import { FilesPanel } from "./ui/panels/filesPanel.ts";
import { CheckPanel } from "./ui/panels/checkPanel.ts";
import { ImportPanel } from "./ui/panels/importPanel.ts";

export class EditorApp implements EditorContext {
  readonly state: EditorState = createInitialState();

  private readonly configRoot = byId("cfgbox");
  private readonly leftRoot = byId("left");
  private readonly graphRoot = byId("graphbox");
  private readonly linkRoot = byId("linkbox");
  private readonly generator = new GeneratorPanel();
  private readonly replay = new ReplayPanel();
  private readonly history = new GraphHistory();
  private refreshUndo = () => {};
  private readonly importer = new ImportPanel(byId("importbox"));
  private readonly files = new FilesPanel(
    byId("filebox"),
    (list) => this.importer.setFiles(list),
  );
  private readonly checks = new CheckPanel(byId("checkbox"), () => ({
    isBlocked: (x, y) => this.state.blocked.has(cellKey(x, y)),
    start: this.state.start,
    startTile: this.generator.startTile,
  }));

  start(): void {
    // Delegated listeners: bound once, survive re-renders.
    bindConfigPanel(this.configRoot, this);
    bindLayersPanel(this.leftRoot, this);
    this.importer.bind(this);
    bindLayerGraph(document.querySelector<HTMLElement>(".workspace")!, this);
    // <details> toggle does not bubble: listen in the capture phase.
    document.body.addEventListener("toggle", (ev) => {
      const d = ev.target as HTMLDetailsElement;
      const key = d.dataset?.open;
      if (!key) return;
      if (d.open) this.state.openSections.add(key);
      else this.state.openSections.delete(key);
    }, true);
    this.generator.bind(this);
    this.replay.bind(this);
    this.checks.bind(this);
    this.bindUndo();
    this.rerender();
    // Then default.json from iso-config/generator-building-graph/ replaces the built-in config.
    void this.files.start(this);
  }

  private bindUndo(): void {
    const step = (way: "undo" | "redo") => {
      const cfg = this.history.step(way);
      if (!cfg) return;
      this.state.cfg = cfg;
      this.state.selectedLink = null;
      this.rerender();
    };
    this.refreshUndo = mountUndo({
      before: byId("btnSave"),
      undo: () => step("undo"),
      redo: () => step("redo"),
      canUndo: () => this.history.canUndo,
      canRedo: () => this.history.canRedo,
      seal: () => this.history.seal(),
    });
  }

  rerender = (): void => {
    normalizeConfig(this.state.cfg);
    const { cfg } = this.state;
    this.configRoot.innerHTML = renderConfigPanel(cfg);
    const grow = cfg.phases.filter((p) => p.kind === "grow").length;
    byId("phaseSum").textContent = cfg.phases.length
      ? `${grow} grow · ${cfg.phases.length - grow} close`
      : "none";
    this.leftRoot.innerHTML = renderLayersPanel(this.state);
    this.restoreOpen(this.leftRoot);
    this.rerenderGraph();
    this.refreshDerived();
  };

  rerenderGraph = (): void => {
    const { cfg, selectedLink } = this.state;
    this.graphRoot.innerHTML = renderLayerGraph(cfg, selectedLink);
    this.linkRoot.innerHTML = renderLinkList(cfg, selectedLink);
    this.restoreOpen(this.graphRoot);
    this.restoreOpen(this.linkRoot);
  };

  /** Open / closed state of the <details> survives re-renders. */
  private restoreOpen(root: HTMLElement): void {
    root.querySelectorAll<HTMLDetailsElement>("details[data-open]").forEach(
      (d) => {
        d.open = this.state.openSections.has(d.dataset.open!);
      },
    );
  }

  sync = (): void => {
    normalizeConfig(this.state.cfg);
    this.refreshDerived();
  };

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

  /** File status, graph check, import preview, start-tile list, then a fresh layout. */
  private refreshDerived(): void {
    const { cfg } = this.state;
    this.history.track(this.state.file, cfg, typingKey());
    this.refreshUndo();
    this.files.update(cfg);
    this.checks.update(cfg);
    this.importer.update();
    this.generator.refreshStartOptions(cfg);
    this.regenerate();
  }
}
