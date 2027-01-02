/// <reference lib="dom" />
/**
 * Relief tab: the graph of the relief curves. X = level byte (fLvl, 0-255),
 * by default only the land bytes (water level to mountain level);
 * Y = tile level from the curve (genLvlScale, before the ridge and the gain).
 * Only the selected type is drawn, with its points to edit:
 *
 *   drag a point          move it (byte and level snap to whole numbers)
 *   double-click          add a point there, on the selected type
 *   double-click a point  pin / unpin it (exact level on its byte)
 *   right-click a point   delete it
 *
 * Behind the curves: the sea, beach and mountain bytes of the World tab, and
 * how many tiles of the loaded map have each byte. The pinned tile is marked.
 */
import { esc } from "../../../../libs/web/dom.ts";
import { compileCurve, curveLevel } from "@iso-engine/generator/map/terrain/compile.ts";
import { type CurvePoint, type MapConf, sortedPoints } from "../types.ts";

export interface ReliefGraphView {
  conf: MapConf;
  /** Selected relief type. */
  type: string;
  /** Index (in the stored list) of the selected point of that type, -1 = none. */
  point: number;
  /** Tiles of the loaded map per level byte. */
  hist: Uint32Array | null;
  /** The pinned tile: its byte, raw level, relief type and level. */
  marker: { byte: number; raw: number; type: string } | null;
  /** Only the land bytes (water level to mountain level), else 0..255. */
  land: boolean;
  /** Level range kept while dragging, so the scale does not move under the pointer. */
  range?: [number, number];
}

/** Bytes shown: the land (water level to mountain level) or all of them. */
export function byteSpan(conf: MapConf, land: boolean): [number, number] {
  const { waterLvl, mountLvl } = conf.world;
  return land && mountLvl > waterLvl ? [waterLvl, mountLvl] : [0, 255];
}

const W = 420, H = 260;
const L = 42, R = 10, T = 16, B = 24;
const PW = W - L - R, PH = H - T - B;

/** One colour per type, by its order in relief.types. */
const TYPE_COLORS = [
  "#e07a5f",
  "#4f8fd8",
  "#3fae7a",
  "#c9a227",
  "#9b6bd6",
  "#d65a9b",
  "#4fb6b6",
  "#9a9a9a",
];
export const typeColor = (conf: MapConf, type: string): string =>
  TYPE_COLORS[
    Math.max(0, Object.keys(conf.relief.types).indexOf(type)) %
    TYPE_COLORS.length
  ];

/** Middle of the raw levels of a byte: rLvl × 255 for rLvl in [byte / 256, (byte + 1) / 256). */
export const rawOfByte = (byte: number): number => (byte + 0.5) * 255 / 256;

/** Level of a type at a byte, as most of its tiles get it. */
export function levelAt(points: readonly CurvePoint[], byte: number): number {
  return curveLevel(compileCurve(points), byte, rawOfByte(byte));
}

/** The drawn line of a curve inside the bytes a..b: its points, and its levels at both ends. */
function curveVertices(
  points: readonly CurvePoint[],
  a: number,
  b: number,
): [number, number][] {
  const c = compileCurve(points);
  const at = (b: number, raw: number) => {
    const x0 = c.x0[b], x1 = c.x1[b];
    return x1 === x0
      ? c.y0[b]
      : c.y0[b] + (c.y1[b] - c.y0[b]) * ((raw - x0) / (x1 - x0));
  };
  const inside = sortedPoints(points).filter((p) => p.byte > a && p.byte < b)
    .map((p): [number, number] => [p.byte, p.lvl]);
  return [[a, at(a, a)], ...inside, [b, at(b, b)]];
}

/** Levels shown: the curve and its points over the bytes a..b, with a margin. */
export function levelRange(
  points: readonly CurvePoint[],
  a: number,
  b: number,
): [number, number] {
  let lo = Infinity, hi = -Infinity;
  for (const [, y] of curveVertices(points, a, b)) {
    lo = Math.min(lo, y), hi = Math.max(hi, y);
  }
  for (const p of points) {
    if (p.byte >= a && p.byte <= b) {
      lo = Math.min(lo, p.lvl), hi = Math.max(hi, p.lvl);
    }
  }
  if (!Number.isFinite(lo)) return [0, 1];
  if (hi - lo < 1) hi = lo + 1;
  const m = (hi - lo) * 0.06;
  return [lo - m, hi + m];
}

/** About 6 round steps over a range. */
function ticks(lo: number, hi: number, n = 6): number[] {
  const raw = (hi - lo) / n;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    out.push(Math.round(v * 1e6) / 1e6);
  }
  return out;
}

const f1 = (
  v: number,
) => (Math.abs(v) >= 100 || Number.isInteger(v)
  ? String(Math.round(v))
  : v.toFixed(1));

export function reliefGraphSvg(v: ReliefGraphView): string {
  const c = v.conf;
  const pts = c.relief.types[v.type] ?? [];
  const [bx0, bx1] = byteSpan(c, v.land);
  const [y0, y1] = v.range ?? (pts.length ? levelRange(pts, bx0, bx1) : [0, 1]);
  const sx = (b: number) => L + ((b - bx0) / (bx1 - bx0)) * PW;
  const sy = (l: number) => T + (1 - (l - y0) / (y1 - y0)) * PH;
  const n = (x: number) => x.toFixed(1);
  const { waterLvl, mountLvl } = c.world;
  const beach = waterLvl + c.biomes.beachBand;

  // A band of bytes [a, b), cut to the bytes shown, with its label if there is room.
  const band = (
    cls: string,
    a: number,
    b: number,
    label: string,
    tip: string,
  ) => {
    const x0 = sx(Math.max(a, bx0)), x1 = sx(Math.min(b, bx1));
    if (x1 - x0 < 0.5) return "";
    return `<rect class="${cls}" x="${n(x0)}" y="${T}" width="${
      n(x1 - x0)
    }" height="${PH}"><title>${tip}</title></rect>` +
      (label && x1 - x0 > 40
        ? `<text class="rg-band-l" x="${n((x0 + x1) / 2)}" y="${
          T + 11
        }">${label}</text>`
        : "");
  };
  const bands = [
    band(
      "rg-sea",
      0,
      waterLvl,
      "sea",
      `Sea: bytes under the water level (${waterLvl})`,
    ),
    band(
      "rg-beach",
      waterLvl,
      beach,
      "",
      `Beach: bytes ${waterLvl}–${beach - 1}`,
    ),
    band("rg-land-b", beach, mountLvl + 1, "land", "Land"),
    band(
      "rg-mount",
      mountLvl + 1,
      256,
      "mountain",
      `Mountain: bytes over ${mountLvl} (the mountain ridge is added there)`,
    ),
  ].join("");

  let hist = "";
  if (v.hist) {
    const max = Math.max(1, ...v.hist.slice(bx0, bx1 + 1));
    const bw = PW / (bx1 - bx0 + 1);
    let d = "";
    for (let b = bx0; b <= bx1; b++) {
      const h = (v.hist[b] / max) * PH * 0.35;
      if (h > 0.2) {
        d += `M${n(sx(b) - bw / 2)} ${n(T + PH)}h${n(bw)}v${n(-h)}h${n(-bw)}z`;
      }
    }
    hist =
      `<path class="rg-hist" d="${d}"><title>Tiles of the loaded map per level byte</title></path>`;
  }

  const xt = [
    ...new Set([
      bx0,
      ...ticks(bx0, bx1, 7).filter((b) =>
        b - bx0 > (bx1 - bx0) / 14 && bx1 - b > (bx1 - bx0) / 14
      ),
      bx1,
    ]),
  ];
  const grid = [
    ...ticks(y0, y1).map((t) =>
      `<line class="rg-grid${t === 0 ? " rg-zero" : ""}" x1="${L}" x2="${
        L + PW
      }" y1="${n(sy(t))}" y2="${n(sy(t))}"/>` +
      `<text class="rg-ax rg-ay" x="${L - 4}" y="${n(sy(t) + 3.5)}">${t}</text>`
    ),
    ...xt.map((b) =>
      `<line class="rg-grid" x1="${n(sx(b))}" x2="${n(sx(b))}" y1="${T}" y2="${
        T + PH
      }"/>` +
      `<text class="rg-ax" x="${n(sx(b))}" y="${T + PH + 13}">${b}</text>`
    ),
    `<text class="rg-ax rg-title" x="${L + PW}" y="${
      H - 1
    }">level byte (fLvl) →</text>`,
    `<text class="rg-ax rg-ytitle" x="4" y="${T - 5}">↑ level</text>`,
  ].join("");

  const path = (pts: CurvePoint[]) =>
    curveVertices(pts, bx0, bx1).map(([x, y], i) =>
      `${i ? "L" : "M"}${n(sx(x))} ${n(sy(y))}`
    ).join("");
  const col = typeColor(c, v.type);
  // Pinned points last: on top of a point at the same byte.
  const order = pts.map((p, i) => ({ p, i })).sort((a, b) =>
    Number(a.p.pin) - Number(b.p.pin)
  );
  const handles = order.map(({ p, i }) => {
    if (p.byte < bx0 || p.byte > bx1) return "";
    const tip = `byte ${p.byte} → level ${f1(p.lvl)}${
      p.pin ? " (pinned: exact on this byte)" : ""
    }`;
    const cls = `rg-pt${p.pin ? " is-pin" : ""}${
      i === v.point ? " is-sel" : ""
    }`;
    const x = n(sx(p.byte)), y = n(sy(p.lvl));
    const shape = p.pin
      ? `<rect class="${cls}" x="${n(sx(p.byte) - 5)}" y="${
        n(sy(p.lvl) - 5)
      }" width="10" height="10" data-i="${i}" fill="${col}"><title>${tip}</title></rect>`
      : `<circle class="${cls}" cx="${x}" cy="${y}" r="5.5" data-i="${i}" fill="${col}"><title>${tip}</title></circle>`;
    return shape;
  }).join("");
  // Points past the right edge (the game's last one is at 500) still shape the end of the line.
  const beyond = pts.filter((p) => p.byte > 255 && bx1 === 255).map((p) =>
    `<text class="rg-ax rg-beyond" x="${L + PW - 2}" y="${
      n(Math.max(T + 22, Math.min(T + PH - 4, sy(levelAt(pts, 255)) + 16)))
    }">→ ${p.byte}: ${f1(p.lvl)}</text>`
  ).join("");

  let marker = "";
  if (
    v.marker && v.marker.type === v.type && v.marker.byte >= bx0 &&
    v.marker.byte <= bx1
  ) {
    const m = v.marker;
    const lvl = curveLevel(compileCurve(c.relief.types[m.type]), m.byte, m.raw);
    marker = `<g class="rg-marker"><line x1="${n(sx(m.byte))}" x2="${
      n(sx(m.byte))
    }" y1="${T}" y2="${T + PH}"/>
      <circle cx="${n(sx(m.byte))}" cy="${n(sy(lvl))}" r="4" fill="${
      typeColor(c, m.type)
    }"/>
      <title>Pinned tile: byte ${m.byte}, ${esc(m.type)} → level ${
      f1(lvl)
    }</title></g>`;
  }

  return `<svg class="relief-graph" viewBox="0 0 ${W} ${H}" data-y0="${y0}" data-y1="${y1}" data-b0="${bx0}" data-b1="${bx1}" role="img" aria-label="Relief curves">
    <defs><clipPath id="rgClip"><rect x="${L}" y="${T}" width="${PW}" height="${PH}"/></clipPath></defs>
    <rect class="rg-plot" x="${L}" y="${T}" width="${PW}" height="${PH}"/>
    ${bands}${hist}${grid}
    <g clip-path="url(#rgClip)"><path class="rg-line is-sel" d="${
    path(pts)
  }" stroke="${col}"/>${marker}</g>
    <line class="rg-hover" x1="0" x2="0" y1="${T}" y2="${
    T + PH
  }" visibility="hidden"/>
    ${handles}${beyond}
  </svg>`;
}

// ---------- editing ----------

export interface ReliefGraphHost {
  conf(): MapConf | null;
  type(): string;
  /** The selected point changed (index in the stored list, -1 = none). */
  selectPoint(i: number): void;
  /** New points for a type. live = while dragging (draw the graph only), else the edit is done. */
  setPoints(type: string, points: CurvePoint[], live: boolean): void;
  /** Draw the graph again, with the level range kept during a drag. */
  redraw(range?: [number, number]): void;
}

/** Pointer handling of the graph, on a root that holds it (the graph is drawn again often). */
export class ReliefGraphEditor {
  private drag: {
    type: string;
    pts: CurvePoint[];
    ref: CurvePoint;
    range: [number, number];
    moved: boolean;
  } | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly host: ReliefGraphHost,
  ) {
    root.addEventListener("pointerdown", (ev) => this.down(ev));
    root.addEventListener("pointermove", (ev) => this.hover(ev));
    root.addEventListener("pointerleave", () => this.hover(null));
    root.addEventListener("dblclick", (ev) => this.dbl(ev));
    root.addEventListener("contextmenu", (ev) => this.context(ev));
    globalThis.addEventListener(
      "pointermove",
      (ev) => this.move(ev as PointerEvent),
    );
    globalThis.addEventListener("pointerup", () => this.up());
  }

  /** The level range kept while a point is dragged (any redraw meanwhile uses it). */
  get range(): [number, number] | undefined {
    return this.drag?.range;
  }

  /** Bytes the graph shows now. */
  private span(): [number, number] {
    const svg = this.svg();
    return svg ? [Number(svg.dataset.b0), Number(svg.dataset.b1)] : [0, 255];
  }

  private svg(): SVGSVGElement | null {
    return this.root.querySelector<SVGSVGElement>("svg.relief-graph");
  }

  /** Byte and level under the pointer (unclamped), in the graph's current scale. */
  private at(
    ev: { clientX: number; clientY: number },
    range?: [number, number],
  ): { byte: number; lvl: number } | null {
    const svg = this.svg();
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
    const [y0, y1] = range ?? [Number(svg.dataset.y0), Number(svg.dataset.y1)];
    const b0 = Number(svg.dataset.b0), b1 = Number(svg.dataset.b1);
    return {
      byte: b0 + ((p.x - L) / PW) * (b1 - b0),
      lvl: y0 + (1 - (p.y - T) / PH) * (y1 - y0),
    };
  }

  private down(ev: PointerEvent): void {
    const el = ev.target as Element;
    if (ev.button !== 0 || !el.closest("svg.relief-graph")) return;
    const conf = this.host.conf();
    if (!conf) return;
    const pt = el.closest<SVGElement>(".rg-pt");
    if (!pt) return;
    ev.preventDefault();
    const type = this.host.type();
    const pts = structuredClone(conf.relief.types[type]);
    const i = Number(pt.dataset.i);
    const svg = this.svg()!;
    this.drag = {
      type,
      pts,
      ref: pts[i],
      range: [Number(svg.dataset.y0), Number(svg.dataset.y1)],
      moved: false,
    };
    this.host.selectPoint(i);
  }

  private move(ev: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const p = this.at(ev, d.range);
    if (!p) return;
    const [b0, b1] = this.span();
    const byte = Math.max(b0, Math.min(b1, Math.round(p.byte)));
    const lvl = Math.round(p.lvl);
    if (byte === d.ref.byte && lvl === d.ref.lvl) return;
    d.ref.byte = byte;
    d.ref.lvl = lvl;
    d.pts = sortedPoints(d.pts);
    d.moved = true;
    this.host.selectPoint(d.pts.indexOf(d.ref));
    this.host.setPoints(d.type, d.pts, true);
    this.host.redraw(d.range);
    this.readout(byte, lvl);
  }

  private up(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (d.moved) this.host.setPoints(d.type, d.pts, false);
  }

  private dbl(ev: MouseEvent): void {
    const el = ev.target as Element;
    if (!el.closest("svg.relief-graph")) return;
    const conf = this.host.conf();
    if (!conf) return;
    const type = this.host.type();
    const pts = structuredClone(conf.relief.types[type]);
    const pt = el.closest<SVGElement>(".rg-pt");
    if (pt) {
      const i = Number(pt.dataset.i);
      pts[i].pin = !pts[i].pin;
      return this.host.setPoints(type, pts, false);
    }
    const p = this.at(ev);
    const [b0, b1] = this.span();
    if (!p || p.byte < b0 - 0.5 || p.byte > b1 + 0.5) return;
    const add: CurvePoint = {
      byte: Math.round(p.byte),
      lvl: Math.round(p.lvl),
      pin: false,
    };
    const next = sortedPoints([...pts, add]);
    this.host.selectPoint(next.indexOf(add));
    this.host.setPoints(type, next, false);
  }

  private context(ev: MouseEvent): void {
    const pt = (ev.target as Element).closest<SVGElement>(
      "svg.relief-graph .rg-pt",
    );
    if (!pt) return;
    ev.preventDefault();
    const conf = this.host.conf();
    if (!conf) return;
    const type = this.host.type();
    const next = conf.relief.types[type].filter((_, j) =>
      j !== Number(pt.dataset.i)
    );
    if (new Set(next.map((p) => p.byte)).size < 2) return;
    this.host.selectPoint(-1);
    this.host.setPoints(type, next, false);
  }

  /** The guide line and the levels of every type at the byte under the pointer. */
  private hover(ev: PointerEvent | null): void {
    if (this.drag) return;
    const p = ev && (ev.target as Element).closest?.("svg.relief-graph")
      ? this.at(ev)
      : null;
    const [b0, b1] = this.span();
    if (!p || p.byte < b0 - 0.5 || p.byte > b1 + 0.5) return this.readout(null);
    this.readout(Math.max(b0, Math.min(b1, Math.round(p.byte))), p.lvl);
  }

  private readout(byte: number | null, cursor?: number): void {
    const svg = this.svg();
    const out = this.root.querySelector<HTMLElement>(".rg-read");
    const line = svg?.querySelector<SVGLineElement>(".rg-hover");
    const conf = this.host.conf();
    if (!out || !line || !conf) return;
    if (byte === null) {
      line.setAttribute("visibility", "hidden");
      out.innerHTML = out.dataset.hint ?? "";
      return;
    }
    const [b0, b1] = this.span();
    const x = L + ((byte - b0) / (b1 - b0)) * PW;
    line.setAttribute("x1", String(x));
    line.setAttribute("x2", String(x));
    line.setAttribute("visibility", "visible");
    const sel = this.host.type();
    const pts = conf.relief.types[sel] ?? [];
    const parts = `<span class="is-sel"><i style="background:${
      typeColor(conf, sel)
    }"></i>${esc(sel)} ${f1(levelAt(pts, byte))}</span>`;
    out.innerHTML = `<b>byte ${byte}</b>${
      cursor !== undefined
        ? `<span class="muted">cursor ${f1(cursor)}</span>`
        : ""
    }${parts}`;
  }
}
