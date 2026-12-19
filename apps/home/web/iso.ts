/// <reference lib="dom" />
/**
 * SVG iso columns of the home pages: the hero diorama and the card glyphs.
 * Colours come from CSS classes (styles.css, section 3): .face, .side-l, .side-r.
 */

const SVG = "http://www.w3.org/2000/svg";

export function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const pts = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * One iso column: its top diamond at height `z`, its two visible sides down
 * to the ground. `w` is the tile width (a tile is w/2 high), `u` one height unit.
 */
export function isoColumn(
  cx: number,
  cy: number,
  w: number,
  z: number,
  u: number,
  kind: string,
): SVGGElement {
  const g = svgEl("g", { class: `col ${kind}` });
  const top = cy - z * u;
  const l: [number, number] = [cx - w / 2, top + w / 4];
  const r: [number, number] = [cx + w / 2, top + w / 4];
  const b: [number, number] = [cx, top + w / 2];
  const t: [number, number] = [cx, top];
  const drop = z * u;
  if (drop > 0) {
    g.append(
      svgEl("polygon", { class: "side-l", points: pts([l, b, [b[0], b[1] + drop], [l[0], l[1] + drop]]) }),
      svgEl("polygon", { class: "side-r", points: pts([b, r, [r[0], r[1] + drop], [b[0], b[1] + drop]]) }),
    );
  }
  g.append(svgEl("polygon", { class: "face", points: pts([t, r, b, l]) }));
  return g;
}
