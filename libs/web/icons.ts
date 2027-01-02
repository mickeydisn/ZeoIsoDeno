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

/** Line icons of one set (24 x 24, stroke 1.8). */
const LINES = {
  toServer: "M7 18H6a4 4 0 0 1-.6-7.96A6 6 0 0 1 17 8.5a4.75 4.75 0 0 1 .5 9.47M12 21v-9M8.5 15.5 12 12l3.5 3.5",
  toBrowser: "M4 5h16v11H4zM9 20h6M12 16v4M12 8v5M9.5 10.5 12 13l2.5-2.5",
  synced: "M7 18H6a4 4 0 0 1-.6-7.96A6 6 0 0 1 17 8.5a4.75 4.75 0 0 1 .5 9.47M9 16l2.2 2.2L15.5 14",
  changed: "M20 7v5h-5M4 17v-5h5M5.5 9a7 7 0 0 1 12.4-1.5L20 12M4 12l2.1 4.5A7 7 0 0 0 18.5 15",
  rename: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  download: "M12 4v11M7.5 10.5 12 15l4.5-4.5M4 20h16",
  upload: "M12 16V5M7.5 9.5 12 5l4.5 4.5M4 20h16",
  duplicate: "M9 9h11v11H9zM5 15H4V4h11v1",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  play: "M8 5l11 7-11 7z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3.5 2",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  eye: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5",
  refresh: "M20 5v5h-5M19 10a7.5 7.5 0 1 0 .5 4",
  panel: "M4 5h16v14H4zM10 5v14",
  rules: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
  leaf: "M5 19c0-9 6-14 15-14 0 9-5 15-12 14M5 20c2-5 5-8 9-10",
} as const;

export type IconName = keyof typeof LINES;

export function lineIcon(name: IconName, size = 17): SVGSVGElement {
  const el = svg({ fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", class: `ico ico-${name}` });
  el.setAttribute("width", String(size));
  el.setAttribute("height", String(size));
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", LINES[name]);
  el.appendChild(path);
  return el;
}
