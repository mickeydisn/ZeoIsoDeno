/// <reference lib="dom" />
/**
 * The window of one building, like the window of a machine: is it working and why not, what goes in, how far the
 * batch is, what comes out, who works there, and what it makes per minute next to what it could make. It is the
 * right side of the bag (bagWindow.ts). It shows and asks; the rules decide.
 */
import { h } from "../dom.ts";
import { crewFactor, priorityOf, wantedOf } from "@iso-engine/game/conf.ts";
import { flows, placesOf } from "@iso-engine/game/flows.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { postsFactor } from "@iso-engine/game/walking.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { keyName } from "./settings.ts";
import { lookOf, MOOD_COLOR } from "./status.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** Has this building a window? (a hut or a fire has nothing to show) */
export const hasWindow = (def: BuildDef | undefined): boolean => !!def && (def.role === "post" || def.role === "depot" || def.role === "relay" || !!def.workshop || !!def.arm);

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
  if (rules.builds.find((b) => b.id === p.build)?.arm) return sorterBody(s, rules, p);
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
  // several people go faster: a post adds them up, a workshop a little less
  const wanted = wantedOf(def, p), speed = w ? crewFactor(Math.max(1, wanted)) : Math.max(1, wanted);
  const pace = promised(s, rules, def), most = Math.round((pace[0]?.n ?? 0) * speed * 10) / 10;
  if (most) {
    const now = f.producedPerMin, part = Math.min(1, now / most);
    out.push(h("h3", {}, say("ui_pace")), h("div", { class: "pace" }, h("div", { class: "fill" }, h("i", { style: { width: `${Math.round(part * 100)}%` } })), h("b", {}, say("ui_pace_n", { n: now.toLocaleString("fr-FR"), max: most.toLocaleString("fr-FR") }))));
  }
  const places = placesOf(def);
  const slots = Array.from({ length: places }, (_, k) => h("i", { class: k < people.length ? "here" : k < wanted ? "asked" : "" }));
  out.push(h("div", { class: "crew" }, h("h3", {}, say("ui_crew")), h("div", { class: "slots" }, ...slots),
    h("button", { type: "button", dataset: { crew: String(wanted - 1) }, disabled: wanted <= 0, title: say("ui_crew_less") }, "−"), h("b", {}, `${wanted} / ${places}`),
    h("button", { type: "button", dataset: { crew: String(wanted + 1) }, disabled: wanted >= places, title: say("ui_crew_more") }, "+")));
  out.push(h("div", { class: "stats" }, ...people.map((z) => row(z.name, z.why ? say(z.why.code, z.why.vars) : z.carry?.n ? say("ui_carries", { n: z.carry.n, item: nameOf(rules, z.carry.id) }) : say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work"))),
    ...(people.length < wanted ? [row(say(s.citizens.length ? "ui_waiting" : "ui_nobody"), "")] : [])));
  out.push(...settings(s, rules, say, p, def));
  return out;
}

/** The items worth offering: seen in the game, or already picked. */
const seen = (s: GameState, rules: Rules, p: Placed) =>
  rules.items.filter((i) => !i.tool && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || p.conf?.only?.includes(i.id) || s.placed.some((q) => q.store.some((x) => x.id === i.id))));

/** The window of an arm: the grid of item pictures, one click and it takes that one alone. */
export function sorterBody(s: GameState, rules: Rules, p: Placed): HTMLElement[] {
  const picked = p.conf?.only?.[0] ?? "";
  return [
    h("h3", {}, "Le bras prend"),
    h("div", { class: "pick" }, h("button", { type: "button", class: picked ? "" : "on", dataset: { sort: "" } }, "Tout")),
    h("div", { class: "grid" }, ...seen(s, rules, p).map((i) => h("button", { type: "button", class: `cell ${i.id === picked ? "on" : picked ? "closed" : ""}`, title: nameOf(rules, i.id), dataset: { item: i.id, sort: i.id } }, h("i", { style: { "background-image": `url(${iconUrl(i.id)})` } })))),
    keysHint(),
  ];
}

/** How to copy these settings to another building. */
export const keysHint = () => h("p", { class: "help" }, `${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller · Alt : les voir`);

/** The numbers a workshop can stop at (0: never). */
const STOPS = [0, 20, 50, 100, 200] as const;

/** What the player can set: on or off, who is served first, and when a workshop has made enough. */
function settings(s: GameState, rules: Rules, say: Say, p: Placed, def: BuildDef): HTMLElement[] {
  const pick = (name: string, options: { value: string; text: string; on: boolean }[]) =>
    h("div", { class: "pick" }, h("span", {}, name), ...options.map((o) => h("button", { type: "button", class: o.on ? "on" : "", dataset: { set: o.value } }, o.text)));
  const off = p.conf?.off === true, first = priorityOf(p), stop = p.conf?.stopAt ?? 0;
  return [
    h("h3", {}, say("ui_settings")),
    pick(say("ui_run"), [{ value: "off:0", text: say("ui_on"), on: !off }, { value: "off:1", text: say("ui_off"), on: off }]),
    pick(say("ui_first"), [0, 1, 2].map((n) => ({ value: `priority:${n}`, text: say(`ui_first_${n}`), on: first === n }))),
    ...(def.workshop ? [pick(say("ui_stop_at"), STOPS.map((n) => ({ value: `stopAt:${n}`, text: n ? String(n) : say("ui_never"), on: stop === n })))] : []),
    keysHint(),
  ];
}

/** How many of an item a reserve can keep back from the carriers; a right click goes to the next. */
const KEEPS = [0, 10, 20, 50, 100];
export const nextKeep = (n: number): number => KEEPS[(KEEPS.indexOf(n) + 1) % KEEPS.length];

/** What a reserve takes: every item seen in the game, dark when it is refused, with the number kept back. */
export function reserveSettings(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement[] {
  const only = p.conf?.only, items = rules.items.filter((i) => !i.tool && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || p.store.some((x) => x.id === i.id) || only?.includes(i.id)));
  return [
    h("div", { class: "pick" }, h("span", {}, say("ui_accepts")), h("button", { type: "button", class: only ? "" : "on", dataset: { all: "1" } }, say("ui_all"))),
    h("div", { class: "grid" }, ...items.map((i) => {
      const keep = p.conf?.keep?.[i.id] ?? 0, yes = !only || only.includes(i.id);
      return h("button", { type: "button", class: `cell ${yes ? "" : "closed"}`, dataset: { item: i.id, accept: i.id, keep: String(keep) } }, h("i", { style: { "background-image": `url(${iconUrl(i.id)})` } }), keep ? h("b", {}, `≥${keep}`) : null);
    })),
    h("p", { class: "help" }, say("ui_accepts_hint")),
    keysHint(),
  ];
}

/** How far the batch in progress is, 0 to 1. */
export const cycleOf = (rules: Rules, p: Placed): number => {
  const w = rules.builds.find((b) => b.id === p.build)?.workshop;
  return w && p.cycle !== undefined ? Math.min(1, p.cycle / w.seconds) : 0;
};
