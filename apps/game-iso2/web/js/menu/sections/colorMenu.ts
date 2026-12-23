import type { MenuTab, ParamConfig } from "../head/types.ts";

const strength = (): ParamConfig => ({ id: "brushStrength", label: "Force", type: "range", min: 0, max: 1, step: 0.05, default: 0.5 });

export const colorMenuTab = (): MenuTab => ({
  id: "color",
  icon: { svg: "palette" },
  label: "Couleur",
  sub: [
    { id: "paint", icon: { svg: "create" }, label: "Peindre", toolId: "paint_color", usesBrushSize: true, params: [{ id: "colorPicker", label: "Couleur", type: "color", default: "#ff0000" }] },
    { id: "paintClear", icon: { svg: "bucket" }, short: "Effacer", label: "Enlever la peinture", toolId: "clear_color", usesBrushSize: true },
    { id: "ColorSmooth", icon: { svg: "swirl" }, short: "Fondre", label: "Fondre les couleurs", toolId: "smooth_color", usesBrushSize: true, params: [strength()] },
    { id: "ColorRandom", icon: { svg: "dice" }, short: "Hasard", label: "Une teinte au hasard", toolId: "random_shade", usesBrushSize: true, params: [strength()] },
  ],
  params: [{ id: "brushSize", label: "Taille du pinceau", type: "range", min: 1, max: 10, default: 1 }],
});
