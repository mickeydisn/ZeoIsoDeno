import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { cmd } from "@iso-game/map/action/builder/cmd.ts";
import { brushTool, defineTool, type AnyTool } from "@iso-game/tools/type.ts";

export const paintColorTool = brushTool({
  key: "paint_color",
  name: "Paint Color",
  icon: "🖌️",
  category: "color",
  action: (p, ctx) =>
    cmd.colorSquare({ ...p, color: ctx.tools.state("color").getActiveColor() }),
});

export const clearColorTool = brushTool({
  key: "clear_color",
  name: "Clear Color",
  icon: "🪣",
  category: "color",
  action: (p) => cmd.clearColorSquare(p),
});

export const smoothColorTool = brushTool({
  key: "smooth_color",
  name: "Smooth Color",
  icon: "🌀",
  category: "color",
  action: (p) => cmd.colorSmoothShape(p),
});

export const randomShadeTool = brushTool({
  key: "random_shade",
  name: "Random Shade",
  icon: "🎲",
  category: "color",
  action: (p, ctx) => {
    // Random variation of the active colour, one per click.
    const variedColor = ctx.tools.state("color").getActiveColor().map((c) =>
      Math.max(0, Math.min(255, Math.round(c + (Math.random() - 0.5) * 60)))
    ) as [number, number, number];
    return cmd.colorSquare({ ...p, color: variedColor });
  },
});

export const colorPickerTool = defineTool({
  key: "color_picker",
  name: "Color Picker",
  icon: "🎨",
  category: "color",
  execute(_input, ctx) {
    // Does nothing on click: the menu sets the active colour, and
    // paint_color paints with it.
    console.log(
      `Color Picker active with color: ${
        ctx.tools.state("color").getActiveColor().join(", ")
      }`,
    );
    return { ok: true };
  },
});

export const eyedropperTool = defineTool({
  key: "eyedropper",
  name: "Eyedropper",
  icon: "💉",
  category: "color",
  execute({ x, y }, ctx) {
    const color = FactoryMap.getInstance().getTileColor(x, y);
    if (!color) return { ok: false, reason: "Tile has no colour" };
    const [r, g, b] = color;
    ctx.tools.state("color").setActiveColor(r, g, b);
    return { ok: true };
  },
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const colorTools: readonly AnyTool[] = [
  paintColorTool,
  clearColorTool,
  smoothColorTool,
  randomShadeTool,
  colorPickerTool,
  eyedropperTool,
];
