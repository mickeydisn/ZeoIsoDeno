/// <reference lib="dom" />
/** A slow curve of a track, drawn with the finger: one point at the start of each section, one at the end. */
import { h } from "./dom.ts";
import { pointAt } from "./points.ts";

export const PALETTE = ["#b79be0", "#8fb0e6", "#7fc2b4", "#8fbf6a", "#e6cf5a", "#d9925f", "#d58aa0", "#c3bda9"];
const SVG = "http://www.w3.org/2000/svg";

export function curve(name: string, points: number[], color: string, changed: (last: boolean) => void): HTMLElement {
  const n = points.length, svg = document.createElementNS(SVG, "svg"), area = document.createElementNS(SVG, "path"), line = document.createElementNS(SVG, "path"), grid = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", `0 0 ${n - 1} 1`);
  svg.setAttribute("preserveAspectRatio", "none");
  grid.setAttribute("d", points.map((_, i) => `M${i} 0V1`).join(""));
  grid.setAttribute("stroke", "rgba(255,255,255,.08)");
  area.setAttribute("fill", color);
  area.setAttribute("fill-opacity", ".28");
  line.setAttribute("fill", "none");
  line.setAttribute("stroke", color);
  line.setAttribute("stroke-width", "2");
  for (const p of [grid, area, line]) p.setAttribute("vector-effect", "non-scaling-stroke"), svg.append(p);
  const draw = () => {
    const d = points.map((v, i) => `${i ? "L" : "M"}${i} ${(0.97 - v * 0.94).toFixed(3)}`).join("");
    line.setAttribute("d", d);
    area.setAttribute("d", `${d}L${n - 1} 1L0 1z`);
    box.setAttribute("aria-valuetext", points.map((v) => Math.round(v * 100)).join(" "));
  };
  let at = 0, moving = false;
  const put = (e: PointerEvent) => {
    const r = box.getBoundingClientRect(), p = pointAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height, n);
    at = p.i;
    points[at] = p.v;
    draw();
    changed(false);
  };
  const end = () => {
    if (moving) changed(true);
    moving = false;
  };
  const box = h("div", {
    class: "m-courbe", tabIndex: 0, role: "slider", "aria-label": `${name}. Gauche et droite : choisir une section. Haut et bas : la monter ou la baisser.`,
    onpointerdown: (e: PointerEvent) => {
      moving = true;
      box.setPointerCapture(e.pointerId);
      put(e);
    },
    onpointermove: (e: PointerEvent) => moving && put(e),
    onpointerup: end,
    onpointercancel: end,
    onkeydown: (e: KeyboardEvent) => {
      const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], up = { ArrowUp: 0.1, ArrowDown: -0.1 }[e.key];
      if (side) at = Math.min(n - 1, Math.max(0, at + side));
      else if (up) {
        points[at] = Math.round(Math.min(1, Math.max(0, points[at] + up)) * 20) / 20;
        draw();
        changed(true);
      } else return;
      e.preventDefault();
    },
  });
  box.append(svg);
  draw();
  return box;
}
