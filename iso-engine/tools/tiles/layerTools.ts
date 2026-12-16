import { brushTool } from "@iso-game/tools/type.ts";
import { cmd } from "@iso-game/map/action/builder/cmd.ts";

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

export const layerTools = [
  BlockLayerTool,
  UnBlockLayerTool,
  FriseLayerTool,
  UnFriseLayerTool,
];
