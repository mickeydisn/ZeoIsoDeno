import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import type { AnyTool, ToolResult } from "@iso-game/tools/type.ts";
import type { AnyFeature, FeatureStates } from "@iso-game/tools/feature.ts";
import { ToolStateBrush, ToolStateSelectTile } from "@iso-game/tools/toolStates.ts";

type Tile = { x: number; y: number };

/**
 * The one tool registry, in the context (`ctx.tools`).
 * Built from the feature list (`features/index.ts`). Owns the tool index,
 * the active tool and its state, the brush, each feature's state slice
 * (`state(id)`) and the click pipeline.
 */
export class ToolService<
  TFeatures extends readonly AnyFeature[] = readonly AnyFeature[],
> {
  private readonly index = new Map<string, AnyTool>();
  private readonly states = new Map<string, unknown>();
  private readonly beforeClicks: NonNullable<AnyFeature["beforeClick"]>[] = [];
  private activeTool: AnyTool | null = null;
  private activeState: unknown = undefined;

  /** The last clicked tiles. */
  readonly tileSelectStates = new ToolStateSelectTile();
  /** Brush size, given to every tool (brush tools use it). */
  readonly brushStates = new ToolStateBrush();

  constructor(features: TFeatures) {
    for (const feature of features) {
      if (feature.state) this.states.set(feature.id, feature.state());
      if (feature.beforeClick) this.beforeClicks.push(feature.beforeClick);
      for (const tool of feature.tools ?? []) {
        if (this.index.has(tool.key)) {
          throw new Error(`ToolService: duplicate tool key "${tool.key}"`);
        }
        this.index.set(tool.key, tool);
      }
    }
  }

  /** The state slice of a feature (created once, when the service is). */
  state<K extends keyof FeatureStates<TFeatures> & string>(
    id: K,
  ): FeatureStates<TFeatures>[K] {
    if (!this.states.has(id)) {
      throw new Error(`ToolService: feature "${id}" has no state`);
    }
    return this.states.get(id) as FeatureStates<TFeatures>[K];
  }

  /** Every tool key, in feature order. */
  keys(): string[] {
    return [...this.index.keys()];
  }

  /** Activate a tool (unknown key: no tool). Its state starts fresh. */
  setActive(key: string): void {
    const tool = this.index.get(key) ?? null;
    this.activeTool = tool;
    this.activeState = tool?.state?.();
    // A tool that ignores the brush puts it back to 1.
    if (tool && !tool.brush) {
      this.brushStates.resetBrushSize();
    }
  }

  active(): AnyTool | null {
    return this.activeTool;
  }

  activeKey(): string | null {
    return this.activeTool?.key ?? null;
  }

  /**
   * A feature's `beforeClick` used the click (e.g. ItemsBox "pick on the
   * map" mode): the tool must not run.
   */
  interceptClick(tile: Tile, ctx: TGameHandlerContext): boolean {
    return this.beforeClicks.some((hook) => hook(tile, ctx));
  }

  /** Run the active tool on a world tile. Always awaits the tool. */
  async click(tile: Tile, ctx: TGameHandlerContext): Promise<ToolResult> {
    this.tileSelectStates.click(tile.x, tile.y);
    const tool = this.activeTool;
    if (!tool) return { ok: false, reason: "No active tool" };
    return await tool.execute(
      { x: tile.x, y: tile.y, brush: this.brushStates.getBrushSize() },
      ctx,
      this.activeState,
    );
  }
}
