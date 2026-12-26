import { defineFeature } from "@iso-game/tools/feature.ts";
import { type AnyTool, brushTool } from "@iso-game/tools/type.ts";
import { cmd } from "@iso-engine/map/actions/builder/cmd.ts";

export const BlockLayerTool = brushTool({
  key: "block_layer",
  name: "Block Layer",
  icon: "❌",
  category: "layer",
  action: (p) => cmd.setBlockedSquare({ ...p, isBlock: true }),
});

export const UnBlockLayerTool = brushTool({
  key: "unblock_layer",
  name: "UnBlock Layer",
  icon: "❎",
  category: "layer",
  action: (p) => cmd.setBlockedSquare({ ...p, isBlock: false }),
});

export const FriseLayerTool = brushTool({
  key: "frise_layer",
  name: "Frise Layer",
  icon: "❄️",
  category: "layer",
  action: (p) => cmd.setFriseSquare({ ...p, isFrise: true }),
});

export const UnFriseLayerTool = brushTool({
  key: "unfrise_layer",
  name: "UnFrise Layer",
  icon: "☀️",
  category: "layer",
  action: (p) => cmd.setFriseSquare({ ...p, isFrise: false }),
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const layerTools: readonly AnyTool[] = [
  BlockLayerTool,
  UnBlockLayerTool,
  FriseLayerTool,
  UnFriseLayerTool,
];

/** Set or clear the blocked and frise flags of tiles. */
export const layerFeature = defineFeature({
  id: "layer",
  tools: layerTools,
});
