/// <reference lib="dom" />
/**
 * Small SVG charts over a time axis: lines, stacked bars, rows of dots, sparklines. Drawn at the width of their box.
 * A page links ./lib/css/chart.css. Charts given the same `group` share their crosshair.
 */
import { h } from "../dom.ts";
import { linear, nearest, ticks } from "./scale.ts";

export const SERIES = ["#3987e5", "#d95926", "#199e70"];
const LEFT = 46, RIGHT = 10, TOP = 16, FOOT = 18;

export interface Series {
  name: string;
  color: string;
  values: number[];
}
export interface Mark {
  x: number;
  label: string;
}
export type Group = Set<(x: number | null) => void>;

export interface Options {
  /** The time of each value (the end of the span it covers). */
  xs: number[];
  domain: [number, number];
  series: Series[];
  xLabel(x: number): string;
  value?(v: number): string;
  height?: number;
  marks?: Mark[];
  /** The moment looked at. */
  pick?: number;
  group?: Group;
  /** A value holds over its whole span (rates). */
  step?: boolean;
}

const NS = "http://www.w3.org/2000/svg";
function el(tag: string, attrs: Record<string, string | number>, ...children: (Node | string)[]): SVGElement {
  const e = document.createElementNS(NS, tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...children);
  return e;
}

const round = (v: number) => (Math.round(v * 10) / 10).toLocaleString("fr-FR");

export const legend = (series: { name: string; color: string }[]): HTMLElement =>
  h("div", { class: "ch-legend" }, ...series.map((s) => h("span", null, h("i", { style: { background: s.color } }), s.name)));

interface Plot {
  svg: SVGElement;
  width: number;
  sx(x: number): number;
}

/** The box, its redraw at each new width, the time axis, the marks, and the crosshair with its values. */
function frame(o: { domain: [number, number]; xLabel(x: number): string; height: number; marks?: Mark[]; pick?: number; group?: Group }, left: number, draw: (p: Plot) => void, read: (x: number) => { x: number; lines: (Node | string)[][] } | null): HTMLElement {
  const tip = h("div", { class: "ch-tip", hidden: true }), box = h("div", { class: "ch" }, tip), [from, to] = o.domain;
  let cross: SVGElement | null = null, sx = (_: number) => 0, width = 0;
  const show = (x: number | null) => {
    cross?.setAttribute("x1", String(x === null ? -9 : sx(x)));
    cross?.setAttribute("x2", String(x === null ? -9 : sx(x)));
  };
  o.group?.add(show);
  const all = (x: number | null) => (o.group ? o.group.forEach((f) => f(x)) : show(x));
  const render = () => {
    const w = box.clientWidth;
    if (!w || w === width) return;
    width = w;
    sx = linear(from, to, left, w - RIGHT);
    const svg = el("svg", { width: w, height: o.height, role: "img" }), bottom = o.height - FOOT;
    const count = Math.max(2, Math.floor((w - left) / 160));
    for (let i = 0; i <= count; i++) {
      const x = from + (to - from) * i / count;
      svg.append(el("text", { x: sx(x), y: o.height - 4, class: "ch-axis", "text-anchor": i === 0 ? "start" : i === count ? "end" : "middle" }, o.xLabel(x)));
    }
    draw({ svg, width: w, sx });
    for (const m of o.marks ?? []) {
      svg.append(el("line", { x1: sx(m.x), x2: sx(m.x), y1: TOP - 4, y2: bottom, class: "ch-mark" }), el("text", { x: sx(m.x) + 3, y: TOP - 6, class: "ch-axis" }, m.label));
    }
    if (o.pick !== undefined) svg.append(el("line", { x1: sx(o.pick), x2: sx(o.pick), y1: TOP - 4, y2: bottom, class: "ch-pick" }));
    cross = el("line", { x1: -9, x2: -9, y1: TOP, y2: bottom, class: "ch-cross" });
    svg.append(cross);
    box.querySelector("svg")?.remove();
    box.prepend(svg);
  };
  new ResizeObserver(render).observe(box);
  box.addEventListener("pointermove", (ev) => {
    const at = ev.clientX - box.getBoundingClientRect().left;
    const got = read(from + (to - from) * Math.min(1, Math.max(0, (at - left) / (width - left - RIGHT))));
    if (!got) return;
    all(got.x);
    tip.replaceChildren(...got.lines.map((l) => h("div", null, ...l)));
    tip.hidden = false;
    tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, at + (at > width / 2 ? -tip.offsetWidth - 12 : 12)))}px`;
  });
  box.addEventListener("pointerleave", () => (all(null), tip.hidden = true));
  return box;
}

const key = (color: string) => h("i", { class: "ch-key", style: { background: color } });

function yAxis({ svg, width }: Plot, steps: number[], y: (v: number) => number, value: (v: number) => string): void {
  for (const v of steps) {
    svg.append(el("line", { x1: LEFT, x2: width - RIGHT, y1: y(v), y2: y(v), class: "ch-grid" }), el("text", { x: LEFT - 6, y: y(v) + 4, class: "ch-axis", "text-anchor": "end" }, value(v)));
  }
}

export function lineChart(o: Options): HTMLElement {
  const height = o.height ?? 180, value = o.value ?? round;
  const steps = ticks(Math.max(0, ...o.series.flatMap((s) => s.values)), height < 130 ? 2 : 4);
  const y = linear(0, steps.at(-1)!, height - FOOT, TOP);
  return frame({ ...o, height }, LEFT, (p) => {
    yAxis(p, steps, y, value);
    for (const s of o.series) {
      const points = s.values.flatMap((v, i) => [...o.step ? [`${p.sx(o.xs[i - 1] ?? o.domain[0])},${y(v)}`] : [], `${p.sx(o.xs[i])},${y(v)}`]);
      p.svg.append(el("polyline", { points: points.join(" "), class: "ch-line", stroke: s.color }));
    }
  }, (x) => {
    const found = o.step ? o.xs.findIndex((t) => t >= x) : nearest(o.xs, x), i = found < 0 ? o.xs.length - 1 : found;
    return i < 0 ? null : { x: o.step ? x : o.xs[i], lines: [[o.xLabel(o.xs[i])], ...o.series.map((s) => [key(s.color), h("b", null, value(s.values[i])), ` ${s.name}`])] };
  });
}

/** Stacked bars: `series[k].values[b]` of the bin b, the bins cutting the domain in equal parts. */
export function barChart(o: Omit<Options, "xs" | "step">): HTMLElement {
  const height = o.height ?? 90, bins = o.series[0].values.length, [from, to] = o.domain, size = (to - from) / bins;
  const totals = o.series[0].values.map((_, b) => o.series.reduce((n, s) => n + s.values[b], 0));
  const steps = ticks(Math.max(0, ...totals), 2), y = linear(0, steps.at(-1)!, height - FOOT, TOP), value = o.value ?? round;
  return frame({ ...o, height }, LEFT, (p) => {
    yAxis(p, steps, y, value);
    for (let b = 0; b < bins; b++) {
      let sum = 0;
      const x = p.sx(from + size * b), w = Math.max(1, p.sx(from + size * (b + 1)) - x - 2);
      for (const s of o.series) {
        const v = s.values[b];
        if (v) p.svg.append(el("rect", { x: x + 1, y: y(sum + v), width: w, height: Math.max(1, y(sum) - y(sum + v) - (sum ? 1 : 0)), fill: s.color }));
        sum += v;
      }
    }
  }, (x) => {
    const b = Math.min(bins - 1, Math.floor((x - from) / size));
    return { x: from + size * (b + 0.5), lines: [[`${o.xLabel(from + size * b)} à ${o.xLabel(from + size * (b + 1))}`], ...o.series.map((s) => [key(s.color), h("b", null, value(s.values[b])), ` ${s.name}`])] };
  });
}

export interface Lane {
  name: string;
  points: { x: number; text: string }[];
}

export function laneChart(o: { lanes: Lane[]; domain: [number, number]; xLabel(x: number): string; marks?: Mark[]; pick?: number; group?: Group }): HTMLElement {
  const row = 22, height = TOP + o.lanes.length * row + FOOT, left = 92, reach = (o.domain[1] - o.domain[0]) / 80;
  return frame({ ...o, height }, left, (p) => {
    o.lanes.forEach((lane, i) => {
      const y = TOP + row * i + row / 2;
      p.svg.append(el("text", { x: 0, y: y + 4, class: "ch-axis" }, lane.name), el("line", { x1: left, x2: p.width - RIGHT, y1: y, y2: y, class: "ch-grid" }));
      for (const point of lane.points) p.svg.append(el("circle", { cx: p.sx(point.x), cy: y, r: 4, class: "ch-dot", fill: SERIES[0] }));
    });
  }, (x) => {
    const near = o.lanes.flatMap((l) => l.points.filter((q) => Math.abs(q.x - x) <= reach).map((q) => [`${o.xLabel(q.x)} · ${q.text}`]));
    return { x, lines: near.length ? [...near.slice(0, 8), ...near.length > 8 ? [[`et ${near.length - 8} de plus`]] : []] : [[o.xLabel(x)]] };
  });
}

export function sparkline(values: number[], color = SERIES[0], width = 90, height = 22): SVGElement {
  const x = linear(0, Math.max(1, values.length - 1), 1, width - 1), y = linear(0, Math.max(1, ...values), height - 2, 2);
  return el("svg", { width, height, "aria-hidden": "true" }, el("polyline", { points: values.map((v, i) => `${x(i)},${y(v)}`).join(" "), class: "ch-line", stroke: color }));
}
