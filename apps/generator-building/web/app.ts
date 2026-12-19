/**
 * Editor controller: owns the state, wires the panels together and runs the
 * render -> generate -> draw cycle.
 */
import {
  createInitialState,
  type EditorContext,
  type EditorState,
} from "./state.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { generateLayout } from "@iso-engine/generator/building/generate/generator.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { FlatSource } from "@iso-engine/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { placeBuilding } from "@iso-engine/generator/building/place.ts";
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
import { TileThumbs } from "./ui/tileThumbs.ts";

export class EditorApp implements EditorContext {
  readonly state: EditorState = createInitialState();

  private readonly configRoot = byId("cfgbox");
  private readonly leftRoot = byId("left");
  private readonly graphRoot = byId("graphbox");
  private readonly linkRoot = byId("linkbox");
  private readonly generator = new GeneratorPanel();
  private readonly replay = new ReplayPanel();
  private readonly importer = new ImportPanel(byId("importbox"));
  /** First-variant pictures of the tiles, in the layers panel. */
  private readonly thumbs = new TileThumbs();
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
    this.rerender();
    void this.thumbs.load();
    // Then default.json from iso-config/generator-building/ replaces the built-in config.
    void this.files.start(this);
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
    this.thumbs.draw(this.leftRoot, cfg);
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
    this.tiles = result.ok ? this.drawOnMap() : null;
    state.bounds = result.ok
      ? boundsOf(result.cells.values(), state.blocked, state.start)
      : null;
    generator.showResult(result, state.cfg);
    this.replay.setResult(state.result, state.cfg);
    this.redraw();
  };

  /** The shared map the building is drawn on (the "tiles" view reads it). */
  private tiles: MapStore | null = null;

  /** A flat map, the blocked cells as frise, then the same building drawn with the tile actions. */
  private drawOnMap(): MapStore | null {
    const { state, generator } = this;
    const map = new MapStore(new FlatSource(), { sync: noSync });
    for (const key of state.blocked) {
      const [x, y] = key.split(",").map(Number);
      map.getTile(x, y).isFrise = true;
    }
    const placed = placeBuilding(
      state.cfg,
      map,
      state.start.x,
      state.start.y,
      null,
      {
        seed: generator.seed,
        startTile: generator.startTile,
      },
    );
    if (!placed.ok) return null;
    new MapActions(map).doActions(placed.actions);
    return map;
  }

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
      tiles: generator.showTiles ? this.tiles : null,
    });
  };

  /** File status, graph check, import preview, start-tile list, variants summary, then a fresh layout. */
  private refreshDerived(): void {
    const { cfg } = this.state;
    this.files.update(cfg);
    this.checks.update(cfg);
    this.importer.update();
    this.generator.refreshStartOptions(cfg);
    this.generator.showVariants(cfg);
    this.regenerate();
  }
}
