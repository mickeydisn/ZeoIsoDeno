import type { MenuTab, SubTool } from "../head/types.ts";

/** A brush tool of the terrain: its button id, icon, engine tool and tooltip. */
const tool = (id: string, icon: string, label: string, toolId = id): SubTool => ({ id, icon, label, toolId, usesBrushSize: true });

export const terrainMenuTab = (): MenuTab => ({
  id: "terrain",
  icon: "⛰️",
  label: "Terrain",
  sub: [
    tool("raise_terrain", "⬆️", "Raise the ground"),
    tool("lower_terrain", "⬇️", "Lower the ground"),
    tool("byStep", "📶", "Level by steps", "lvlByStep"),
    tool("flatten", "⏹️", "Flatten"),
    tool("smooth", "↔️", "Smooth"),
    tool("plateau", "↕️", "Plateau (two clicks)"),
    tool("frise_layer", "❄️", "Freeze tiles (no more edits)"),
    tool("unfrise_layer", "☀️", "Unfreeze tiles"),
    tool("block_layer", "❌", "Block tiles"),
    tool("unblock_layer", "❎", "Unblock tiles"),
  ],
  params: [{ id: "brushSize", label: "Brush size", type: "range", min: 1, max: 21, step: 1, default: 1 }],
});
