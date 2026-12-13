/// <reference lib="dom" />
/** Inline SVG icons (stroke/fill use currentColor). */

const SVG = "http://www.w3.org/2000/svg";

function svg(attrs: Record<string, string>): SVGSVGElement {
  const el = document.createElementNS(SVG, "svg");
  el.setAttribute("viewBox", "0 0 24 24");
  el.setAttribute("width", "16");
  el.setAttribute("height", "16");
  el.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Six dots: a drag handle. */
export function gripIcon(): SVGSVGElement {
  const el = svg({ fill: "currentColor", class: "ico" });
  for (const [x, y] of [[8, 7], [14, 7], [8, 12], [14, 12], [8, 17], [14, 17]]) {
    const dot = document.createElementNS(SVG, "circle");
    dot.setAttribute("cx", String(x));
    dot.setAttribute("cy", String(y));
    dot.setAttribute("r", "1.4");
    el.appendChild(dot);
  }
  return el;
}
