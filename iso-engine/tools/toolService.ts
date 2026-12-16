import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import type { AnyTool, ToolResult } from "@iso-game/tools/type.ts";
import {
  ToolStateAsset,
  ToolStateBuilding,
  ToolStateItemsBox,
  ToolStatePotion,
  ToolStateSelectTile,
  ToolStateTile,
} from "@iso-game/tools/toolStates.ts";

/**
 * The one tool registry, in the context (`ctx.tools`).
 * Owns the index, the active tool and its state, the state slices the menu
 * sets, and the click pipeline.
 */
export class ToolService {
  private readonly index = new Map<string, AnyTool>();
  private activeTool: AnyTool | null = null;
  private activeState: unknown = undefined;

  // State slices, set by the menu messages and read by the tools.
  readonly tileSelectStates = new ToolStateSelectTile();
  readonly tileStates = new ToolStateTile();
  readonly assetStates = new ToolStateAsset();
  readonly potionStates = new ToolStatePotion();
  readonly itemsBoxStates = new ToolStateItemsBox();
  readonly buildingStates = new ToolStateBuilding();

  constructor(tools: readonly AnyTool[]) {
    for (const tool of tools) {
      if (this.index.has(tool.key)) {
        throw new Error(`ToolService: duplicate tool key "${tool.key}"`);
      }
      this.index.set(tool.key, tool);
    }
  }

  /** Activate a tool (unknown key: no tool). Its state starts fresh. */
  setActive(key: string): void {
    const tool = this.index.get(key) ?? null;
    this.activeTool = tool;
    this.activeState = tool?.state?.();
    // A tool that ignores the brush puts it back to 1.
    if (tool && !tool.brush) {
      this.tileStates.resetBrushSize();
    }
  }

  active(): AnyTool | null {
    return this.activeTool;
  }

  activeKey(): string | null {
    return this.activeTool?.key ?? null;
  }

  /** Run the active tool on a world tile. Always awaits the tool. */
  async click(
    tile: { x: number; y: number },
    ctx: TGameHandlerContext,
  ): Promise<ToolResult> {
    this.tileSelectStates.click(tile.x, tile.y);
    const tool = this.activeTool;
    if (!tool) return { ok: false, reason: "No active tool" };
    return await tool.execute(
      { x: tile.x, y: tile.y, brush: this.tileStates.getBrushSize() },
      ctx,
      this.activeState,
    );
  }
}
