import { World } from "@iso-game/word.ts";
import { AnyToolAction, ToolContext } from "@iso-game/tools/type.ts";
import { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { TOOL_ACTION_REGISTRY } from "@iso-game/tools/register.ts";

export class ToolRegistry {
  private static instance: ToolRegistry;

  private ctx: ToolContext = {
    world: World.getInstance(),
  };

  /** Dispatch table built once from the registry */
  private index: Map<string, AnyToolAction> = new Map();
  private activeTool: AnyToolAction | null = null;

  public static getInstance(): ToolRegistry {
    return ToolRegistry.instance ??= new ToolRegistry();
  }

  initRegistry() {
    TOOL_ACTION_REGISTRY.forEach((tool) => {
      this.index.set(tool.key, tool as AnyToolAction);
    });
  }

  setActive(toolId: string): void {
    const tool = this.index.get(toolId);
    if (!tool) {
      this.activeTool = null;
    } else {
      this.activeTool = tool;
    }
  }

  getActive(): AnyToolAction | null {
    return this.activeTool;
  }

  // ----------------------------------------------

  getActiveId(): string | null {
    return this.activeTool?.key ?? null;
  }

  // ----------------------------------------------
  // ----------------------------------------------

  executeAt(
    x: number,
    y: number,
    _ctx: TGameHandlerContext,
  ): Record<string, unknown> | void {
    console.log(
      `Executing tool at (${x}, ${y}) with brush size`,
    );
    _ctx.toolState.tileSelectStates.click(x, y);
    if (this.activeTool) {
      return this.activeTool.execute(
        { x: x, y: y },
        _ctx,
      );
    }
  }
  // ----------------------------------------------
}

export const toolRegistry = ToolRegistry.getInstance();
