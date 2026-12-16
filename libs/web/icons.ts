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

/** A film strip: an animation (the anim layout: a group or folder of animations). */
export function animIcon(title = "Animation"): SVGSVGElement {
  const el = svg({ fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linejoin": "round", class: "ico anim-ico" });
  el.removeAttribute("aria-hidden");
  el.setAttribute("role", "img");
  const t = document.createElementNS(SVG, "title");
  t.textContent = title;
  el.appendChild(t);
  const path = document.createElementNS(SVG, "path");
  // Frame, the two perforated edges, and a play triangle.
  path.setAttribute("d", "M3 4h18v16H3zM7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4M10 9.5l4 2.5-4 2.5z");
  el.appendChild(path);
  return el;
}
