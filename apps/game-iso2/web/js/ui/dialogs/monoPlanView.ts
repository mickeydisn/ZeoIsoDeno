/// <reference lib="dom" />
/** The plan as a drawing: what `planView` says, in SVG, its trains and places to be clicked. */
import type { PlanView } from "./monoPlan.ts";

export interface PlanPress {
  train(id: number): void;
  place(id: number): void;
}

function svg(tag: string, attrs: Record<string, string | number>, ...children: (Element | string)[]): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const c of children) {
    if (typeof c === "string") el.textContent = c;
    else el.appendChild(c);
  }
  return el;
}

function pressed(el: SVGElement, mark: string, press: () => void): SVGElement {
  el.dataset.plan = mark;
  el.onclick = press;
  return el;
}

export function drawPlan(p: PlanView, on: PlanPress): SVGElement {
  // texts and dots keep their size on the screen whatever the network's
  const u = Math.max(p.box.w / 46, p.box.h / 15);
  return svg("svg", { class: "i2-mono-plan", viewBox: `${p.box.x} ${p.box.y} ${p.box.w} ${p.box.h}`, preserveAspectRatio: "xMidYMid meet", role: "img", "aria-label": "Plan du réseau" },
    ...p.sections.map((s) => svg("path", { class: s.busy ? "track busy" : "track", d: s.d, "stroke-width": Math.max(0.3, u * 0.3) })),
    ...p.places.map((x) =>
      pressed(
        svg("g", { class: `place ${x.kind}` },
          ...(x.ring ? [svg("rect", { class: "ring", x: x.x - u * 0.3, y: x.y - u * 0.3, width: x.w + u * 0.6, height: x.h + u * 0.6, rx: u * 0.4, stroke: x.ring, "stroke-width": u * 0.25 })] : []),
          svg("rect", { x: x.x, y: x.y, width: x.w, height: x.h, rx: u * 0.25 }),
          svg("text", { x: x.x + x.w / 2, y: x.y + x.h + u, "font-size": u * 0.95 }, x.name)),
        `place:${x.id}`, () => on.place(x.id))),
    ...p.signals.map((s) => svg("circle", { class: `lamp ${s.free ? "free" : "red"}`, cx: s.x, cy: s.y, r: u * 0.28 })),
    ...p.trains.map((t) =>
      pressed(
        svg("g", { class: `train${t.chosen ? " chosen" : ""}` },
          ...(t.chosen ? [svg("circle", { class: "ring", cx: t.x, cy: t.y, r: u * 1.15, "stroke-width": u * 0.22 })] : []),
          svg("circle", { cx: t.x, cy: t.y, r: u * 0.75, fill: t.colour }),
          svg("text", { x: t.x, y: t.y + u * 0.32, "font-size": u * 0.9 }, t.label)),
        `train:${t.id}`, () => on.train(t.id))));
}
