/** The families of hand tools and the ground tools, by name. A leaf. */

import type { ToolFamily } from "../types.ts";

export const TOOL_FAMILIES: readonly ToolFamily[] = ["axe", "pickaxe", "knife", "hammer", "shovel"];

export type GroundTool = "raise" | "lower" | "flatten" | "smooth" | "paint";

export const GROUND_TOOLS: readonly GroundTool[] = ["raise", "lower", "flatten", "smooth", "paint"];
