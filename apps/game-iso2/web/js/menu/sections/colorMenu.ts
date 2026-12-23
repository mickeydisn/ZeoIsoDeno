import type { MenuTab, ParamConfig } from "../head/types.ts";

const strength = (): ParamConfig => ({ id: "brushStrength", label: "Strength", type: "range", min: 0, max: 1, step: 0.05, default: 0.5 });

export const colorMenuTab = (): MenuTab => ({
  id: "color",
  icon: "🎨",
  label: "Colour",
  sub: [
    { id: "paint", icon: "🫟", label: "Paint", toolId: "paint_color", usesBrushSize: true, params: [{ id: "colorPicker", label: "Colour", type: "color", default: "#ff0000" }] },
    { id: "paintClear", icon: "🪣", label: "Remove the paint", toolId: "clear_color", usesBrushSize: true },
    { id: "ColorSmooth", icon: "🌀", label: "Smooth the colours", toolId: "smooth_color", usesBrushSize: true, params: [strength()] },
    { id: "ColorRandom", icon: "🎲", label: "Random shade", toolId: "random_shade", usesBrushSize: true, params: [strength()] },
  ],
  params: [{ id: "brushSize", label: "Brush size", type: "range", min: 1, max: 10, default: 1 }],
});
