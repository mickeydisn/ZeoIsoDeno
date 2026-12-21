/// <reference lib="dom" />
/**
 * The window of one building, like the window of a machine: is it working and why not, what goes in, how far the
 * batch is, what comes out, who works there, and what it makes per minute next to what it could make. It is the
 * right side of the bag (bagWindow.ts). It shows and asks; the rules decide.
 */
import { h } from "../../../../libs/web/dom.ts";
import { flows, placesOf } from "@iso-engine/game/flows.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { postsFactor } from "@iso-engine/game/walking.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { lookOf, MOOD_COLOR } from "./status.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** Has this building a window? (a hut or a fire has nothing to show) */
export const hasWindow = (def: BuildDef | undefined): boolean => !!def && (def.role === "post" || def.role === "depot" || def.role === "relay" || !!def.workshop);

/** What it makes per minute when nothing stops it, by item. */
export function promised(s: GameState, rules: Rules, def: BuildDef): Stack[] {
  const w = def.workshop, ex = def.extractor;
  if (ex) return [{ id: ex.item, n: Math.round(ex.perMin * postsFactor(s, rules)) }];
  return w ? w.out.map((o) => ({ id: o.id, n: Math.round((o.n * 600) / w.seconds) / 10 })) : [];
}

const cell = (id: string, n: string, data: Record<string, string>, title: string, cls = "") =>
  h("button", { type: "button", class: `cell big ${cls}`, dataset: data, title }, h("i", { style: { "background-image": `url(${iconUrl(id)})` } }), h("b", {}, n));

/** The state of the building: a colour and a sentence. */
export function statusLine(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement {
  const def = rules.builds.find((b) => b.id === p.build), f = flows(s, rules).buildings.find((b) => b.id === p.id)!, look = lookOf(f, def, rules);
  const text = f.why ? say(f.why.code, f.why.vars) : say(def?.role === "depot" ? "ui_ready" : "ui_working");
  return h("div", { class: "health", style: { "--c": MOOD_COLOR[look?.mood ?? "work"] } }, h("u", {}), h("span", {}, text));
}

/** The body of the window of a post, a workshop or a relay. */
export function machineBody(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement[] {
  const def = rules.builds.find((b) => b.id === p.build)!, w = def.workshop, f = flows(s, rules).buildings.find((b) => b.id === p.id)!;
  const people = s.citizens.filter((z) => z.job === p.id), out: HTMLElement[] = [statusLine(s, rules, say, p)];
  const row = (k: string, v: string | number) => h("div", { class: "stat" }, h("span", {}, k), h("b", {}, typeof v === "number" ? v.toLocaleString("fr-FR") : v));
  const have = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  if (w) {
    out.push(h("div", { class: "make" },
      h("div", { class: "side" }, ...w.in.map((i) => cell(i.id, `${have(p.input, i.id)}/${w.inCap}`, { item: i.id, pour: i.id }, say("ui_pour", { item: nameOf(rules, i.id) }), have(p.input, i.id) < i.n ? "short" : ""))),
      h("div", { class: "run" }, h("i", { class: "pic", style: { "background-image": `url(${buildIconUrl(def)})` } }), h("div", { class: "fill" }, h("i", { dataset: { cycle: "1" } })), h("span", {}, say("ui_seconds", { n: w.seconds }))),
      h("div", { class: "side" }, ...w.out.map((o) => cell(o.id, `${have(p.store, o.id)}/${w.outCap}`, { item: o.id, empty: o.id }, say("ui_empty_it", { item: nameOf(rules, o.id) }))))));
  } else if (def.extractor) {
    out.push(h("div", { class: "make" },
      h("div", { class: "run" }, h("i", { class: "pic", style: { "background-image": `url(${buildIconUrl(def)})` } })),
      h("div", { class: "side" }, h("div", { class: "cell big" }, h("i", { style: { "background-image": `url(${iconUrl(def.extractor.item)})` } })))));
  }
  const pace = promised(s, rules, def), most = pace[0]?.n ?? 0;
  if (most) {
    const now = f.producedPerMin, part = Math.min(1, now / most);
    out.push(h("h3", {}, say("ui_pace")), h("div", { class: "pace" }, h("div", { class: "fill" }, h("i", { style: { width: `${Math.round(part * 100)}%` } })), h("b", {}, say("ui_pace_n", { n: now.toLocaleString("fr-FR"), max: most.toLocaleString("fr-FR") }))));
  }
  const places = placesOf(def), facts = def.extractor ? [say("ui_reach", { n: def.extractor.radius })] : [];
  if (facts.length) out.push(h("p", { class: "help" }, facts.join(" · ")));
  out.push(h("h3", {}, `${say("ui_workers")} : ${people.length} / ${places}`), h("div", { class: "stats" }, ...(people.length ? people.map((z) => row(z.name, z.why ? say(z.why.code, z.why.vars) : z.carry?.n ? say("ui_carries", { n: z.carry.n, item: nameOf(rules, z.carry.id) }) : say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work"))) : [row(say("ui_nobody"), "")])));
  return out;
}

/** How far the batch in progress is, 0 to 1. */
export const cycleOf = (rules: Rules, p: Placed): number => {
  const w = rules.builds.find((b) => b.id === p.build)?.workshop;
  return w && p.cycle !== undefined ? Math.min(1, p.cycle / w.seconds) : 0;
};
