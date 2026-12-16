import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { brushTool, defineTool, type AnyTool } from "@iso-game/tools/type.ts";
import { cmd } from "@iso-game/map/action/builder/cmd.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";

export const raiseTerrainTool = brushTool({
  key: "raise_terrain",
  name: "Raise Terrain",
  icon: "⬆️",
  category: "terrain",
  action: (p) => cmd.lvlUpSquare({ ...p, lvl: 1 }),
});

export const lowerTerrainTool = brushTool({
  key: "lower_terrain",
  name: "Lower Terrain",
  icon: "⬇️",
  category: "terrain",
  action: (p) => cmd.lvlUpSquare({ ...p, lvl: -1 }),
});

export const flattenTool = brushTool({
  key: "flatten",
  name: "Flatten",
  icon: "⏹️",
  category: "terrain",
  action: (p) => cmd.lvlFlatSquare(p),
});

export const byStepTool = brushTool({
  key: "lvlByStep",
  name: "lvlByStep",
  icon: "📶",
  category: "terrain",
  action: (p) => cmd.lvlByStep(p),
});

export const smoothTool = brushTool({
  key: "smooth",
  name: "Smooth",
  icon: "〰️",
  category: "terrain",
  action: (p) => cmd.lvlAvgSquare(p),
});

/**
 * Two clicks: the first one reads the target level, the second one sets the
 * brush square to it. The target is tool state, so it is cleared when the
 * player switches tool between the two clicks.
 */
export const plateauTool = defineTool({
  key: "plateau",
  name: "Plateau",
  icon: "🏔️",
  category: "terrain",
  brush: true,
  state: () => ({ target: null as number | null }),
  execute({ x, y, brush }, _ctx, state) {
    const fm = FactoryMap.getInstance();
    if (state.target === null) {
      state.target = fm.getTile(x, y).lvl;
      console.log(`Plateau: Target level set to ${state.target}`);
      return { ok: true };
    }
    const tilesActions = TilesActions.getInstance();
    // Flatten to the centre level, then move the square to the target.
    tilesActions.doAction(cmd.lvlFlatSquare({ x, y, size: brush }));
    tilesActions.doAction(cmd.lvlUpSquare({
      x,
      y,
      lvl: state.target - fm.getTile(x, y).lvl,
      size: brush,
    }));
    console.log(`Plateau: Flattened to level ${state.target}`);
    state.target = null;
    return { ok: true };
  },
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const terrainTools: readonly AnyTool[] = [
  raiseTerrainTool,
  lowerTerrainTool,
  flattenTool,
  byStepTool,
  smoothTool,
  plateauTool,
];
