/// <reference lib="dom" />
/** The map drawn in SVG, for the window and for the corner mini-map. */
import { MARK_NAME, MARK_SIGN, type MapData } from "./mapData.ts";

const NS = "http://www.w3.org/2000/svg";
function el(tag: string, attrs: Record<string, string | number>, text = ""): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text) e.textContent = text;
  return e;
}

/** `picked`: the spot chosen for a new town; `labels` off for the mini-map. */
export function drawMap(d: MapData, labels: boolean, picked: { x: number; y: number } | null = null, pick?: (x: number, y: number) => void): SVGSVGElement {
  const { home, half } = d, unit = half / 40;
  const svg = el("svg", { viewBox: `${home.x - half} ${home.y - half} ${2 * half} ${2 * half}`, class: "mp-svg" }) as SVGSVGElement;
  svg.append(el("rect", { x: home.x - half, y: home.y - half, width: 2 * half, height: 2 * half, fill: "#1b1a18" }));
  for (const a of d.seen) svg.append(el("rect", { x: a.x, y: a.y, width: d.area + 0.5, height: d.area + 0.5, fill: "#4c5a3a" }));
  for (const l of d.links) svg.append(el("line", { x1: l.from.x, y1: l.from.y, x2: l.to.x, y2: l.to.y, stroke: "#e09a35", "stroke-width": unit * 0.6 }));
  const sign = (x: number, y: number, shape: string, color: string, title: string, label: string) => {
    const g = el("g", {});
    g.append(el("title", {}, title), el("text", { x, y, fill: color, "font-size": unit * 4, "text-anchor": "middle", "dominant-baseline": "central" }, shape));
    if (labels && label) g.append(el("text", { x, y: y + unit * 3.6, fill: "#fff", "font-size": unit * 2.4, "text-anchor": "middle" }, label));
    svg.append(g);
  };
  sign(home.x, home.y, "★", "#ffd36b", "Le camp", "Camp");
  for (const t of d.towns) sign(t.x, t.y, "⬟", "#f1efea", `${t.name}, niveau ${t.level}`, t.name);
  for (const m of d.marks) {
    if (m.known) sign(m.x, m.y, MARK_SIGN[m.kind], m.found ? "#9cc77a" : "#ee8f77", `${m.name} (${MARK_NAME[m.kind]}${m.found ? ", trouvé" : ""})`, m.name);
    else {
      // not seen yet: only the direction
      const a = (m.angle * Math.PI) / 180, r = half * 0.92;
      sign(home.x + Math.cos(a) * r, home.y + Math.sin(a) * r, "?", "#b4b0a8", `${MARK_NAME[m.kind]} dans cette direction`, "");
    }
  }
  if (picked) sign(picked.x, picked.y, "✚", "#ffffff", "Nouvelle ville ici", "Ici ?");
  if (pick) {
    svg.addEventListener("click", (e) => {
      const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
      pick(Math.round(at.x), Math.round(at.y));
    });
  }
  return svg;
}
