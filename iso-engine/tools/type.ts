import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import type { BaseTileActionConfig } from "@iso-game/map/action/utils/types.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";

// ---------------------------------------
// Tool contract
// ---------------------------------------

/** What a click gives the tool. `brush` is the brush size set in the menu. */
export type ToolInput = {
  x: number;
  y: number;
  brush: number;
};

/**
 * The only thing a tool returns. Anything else the web app needs goes
 * through `ctx.emit(...)` (typed by `protocol/toScreen.ts`).
 */
export type ToolResult = { ok: boolean; reason?: string };

/**
 * A tool. `K` is the literal key, `S` its own state.
 * `state` is called by the ToolService each time the tool is activated, so a
 * two-click tool starts over when the player switches tool.
 */
export type Tool<K extends string = string, S = undefined> = {
  readonly key: K;
  name: string;
  icon: string;
  /** Free string, declared by the tool file (menu group). */
  category: string;
  /** The tool reads the brush size. Other tools reset it to 1. */
  brush?: boolean;
  state?: () => S;
  execute(
    input: ToolInput,
    ctx: TGameHandlerContext,
    state: S,
  ): ToolResult | Promise<ToolResult>;
};

// deno-lint-ignore no-explicit-any
export type AnyTool = Tool<string, any>;

/** Define a tool. `K` is inferred as the literal type of `key`. */
export function defineTool<K extends string, S = undefined>(
  def: Tool<K, S>,
): Tool<K, S> {
  return def;
}

// ---------------------------------------
// Brush tools: "run action X over the brush square"
// ---------------------------------------

export type BrushToolDef<K extends string> = {
  key: K;
  name: string;
  icon: string;
  category: string;
  /** Build the shape action for this click. `size` is the brush size. */
  action: (
    p: { x: number; y: number; size: number },
    ctx: TGameHandlerContext,
  ) => BaseTileActionConfig;
};

/**
 * A brush tool always runs the shape variant of its action with
 * `size = brush`: `iterShape(x, y, 1, "square")` is the centre tile alone, so
 * brush 1 needs no single-tile branch.
 */
export function brushTool<K extends string>(def: BrushToolDef<K>): Tool<K> {
  return defineTool({
    key: def.key,
    name: def.name,
    icon: def.icon,
    category: def.category,
    brush: true,
    execute({ x, y, brush }, ctx) {
      const size = Math.max(1, brush);
      TilesActions.getInstance().doAction(def.action({ x, y, size }, ctx));
      return { ok: true };
    },
  });
}
