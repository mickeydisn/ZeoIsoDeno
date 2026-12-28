/// <reference lib="dom" />
/**
 * The window of one building, like the window of a machine: a dot and five words (is it working), what goes in and
 * comes out as pictures, one button for the most useful thing. Pace, crew and settings are behind "Plus" (the crew stays in sight: the tutorial points at it). It is the
 * right side of the bag (bagWindow.ts). It shows and asks; the rules decide.
 */
import { inCapOf } from "@iso-engine/game/workshopStock.ts";
import { chosenItems } from "@iso-engine/game/stacks.ts";
import { GRADE_NAMES, gradeOf } from "@iso-engine/game/skills.ts";
import { CAFE_WORK, shopClosed, SHOW_BREAD } from "@iso-engine/game/street.ts";
import { h } from "../dom.ts";
import { firesOf } from "@iso-engine/game/arrivals.ts";
import { askedOf, crewFactor, priorityOf, wantedOf } from "@iso-engine/game/conf.ts";
import { carriersReach } from "@iso-engine/game/storeFlow.ts";
import { flows, placesOf } from "@iso-engine/game/flows.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { postsFactor } from "@iso-engine/game/effects.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "../itemIcons.ts";
import { detailMode, keyName } from "./settings.ts";
import { researchPanel } from "./researchPanel.ts";
import { lookOf, MOOD_COLOR } from "./status.ts";
import { bedFree, type Fix, repairOf, shortWhy } from "./repair.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** Has this building a window? (a hut or a fire has nothing to show) */
export const hasWindow = (def: BuildDef | undefined): boolean => !!def && (def.role === "post" || def.role === "depot" || def.role === "relay" || def.role === "school" || !!def.workshop || !!def.shop || !!def.arm);

/** What it makes per minute when nothing stops it, by item. */
export function promised(s: GameState, rules: Rules, def: BuildDef): Stack[] {
  const w = def.workshop, ex = def.extractor;
  if (ex) return [{ id: ex.item, n: Math.round(ex.perMin * postsFactor(s, rules)) }];
  return w ? w.out.map((o) => ({ id: o.id, n: Math.round((o.n * 600) / w.seconds) / 10 })) : [];
}

const cell = (id: string, n: string, data: Record<string, string>, title: string, cls = "") =>
  h("button", { type: "button", class: `cell big ${cls}`, dataset: data, title }, h("i", { style: { "background-image": `url(${iconUrl(id)})` } }), h("b", {}, n));

const SHOP_GAIN = {
  cafe: `Ouverte : ateliers ${CAFE_WORK * 100} % plus rapides.`,
  news: "Ouvert : la recherche avance.",
  theatre: `Ouvert : ${SHOW_BREAD} pains, parfois.`,
};

/** The state of the building: a colour and a sentence. */
export function statusLine(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement {
  const def = rules.builds.find((b) => b.id === p.build), f = flows(s, rules).buildings.find((b) => b.id === p.id)!, look = lookOf(f, def, rules);
  if (def?.shop) {
    // a shop says what it gives, or why it is closed
    const no = shopClosed(s, p);
    return h("div", { class: "health", style: { "--c": MOOD_COLOR[no ? "wait" : "work"] } }, h("u", {}), h("span", {}, no ?? SHOP_GAIN[def.shop]));
  }
  // five words here; the whole sentence of the rules when the mouse stays on it
  return h("div", { class: "health", title: f.why ? say(f.why.code, f.why.vars) : "", style: { "--c": MOOD_COLOR[look?.mood ?? "work"] } }, h("u", {}), h("span", {}, shortWhy(rules, def, f)));
}

/** "Plus" stays open while the window is drawn again, every second. */
let moreOpen = false;

/**
 * The body of the window of a post, a workshop or a relay. `fix` runs the one repair button; `extras` (upgrades,
 * machine lines) go behind "Plus".
 */
export function machineBody(s: GameState, rules: Rules, say: Say, p: Placed, fix?: (f: Fix) => void, extras: HTMLElement[] = []): HTMLElement[] {
  if (rules.builds.find((b) => b.id === p.build)?.arm) return sorterBody(s, rules, p);
  const def = rules.builds.find((b) => b.id === p.build)!, w = def.workshop, f = flows(s, rules).buildings.find((b) => b.id === p.id)!;
  const people = s.citizens.filter((z) => z.job === p.id), out: HTMLElement[] = [statusLine(s, rules, say, p)];
  const row = (k: string, v: string | number) => h("div", { class: "stat" }, h("span", {}, k), h("b", {}, typeof v === "number" ? v.toLocaleString("fr-FR") : v));
  const have = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const arrow = () => h("em", { class: "to" }, "\u2192");
  // a place of research: the research running and the way to the next age come first
  if (def.school) out.push(researchPanel(s, rules, (build) => fix?.({ do: "build", build })));
  const building = () => h("i", { class: "pic", title: def.name, style: { "background-image": `url(${buildIconUrl(def)})` } });
  if (w) {
    out.push(h("div", { class: "make" },
      h("div", { class: "side" }, ...w.in.map((i) => cell(i.id, `${have(p.input, i.id)}/${inCapOf(s, rules, p, i.id)}`, { item: i.id, pour: i.id }, say("ui_pour", { item: nameOf(rules, i.id) }), have(p.input, i.id) < i.n ? "short" : ""))),
      arrow(),
      h("div", { class: "run" }, building(), h("div", { class: "fill" }, h("i", { dataset: { cycle: "1" } })), h("span", {}, `${w.seconds} s`)),
      arrow(),
      h("div", { class: "side" }, ...w.out.map((o) => cell(o.id, `${have(p.store, o.id)}/${w.outCap}`, { item: o.id, empty: o.id }, say("ui_empty_it", { item: nameOf(rules, o.id) }))))));
  } else if (def.extractor) {
    out.push(h("div", { class: "make" },
      h("div", { class: "run" }, building()),
      arrow(),
      h("div", { class: "side" }, h("div", { class: "cell big" }, h("i", { style: { "background-image": `url(${iconUrl(def.extractor.item)})` } })))));
  }
  // asked for more people than are here: why nobody came, in five words
  const missing = people.length < wantedOf(def, p);
  const repair = fix ? repairOf(s, rules, f, p) : null;
  // nothing may move under the mouse: what comes and goes has its place kept, empty when there is nothing to say
  out.push(h("div", { class: "keep-fix" }, repair ? h("button", { type: "button", class: "bx-change fix", onclick: () => fix!(repair.fix) }, repair.label) : null));
  const rest: HTMLElement[] = [h("p", { class: "bx-line keep-why" }, f.why ? say(f.why.code, f.why.vars) : "")];
  // several people go faster: a post adds them up, a workshop a little less
  const wanted = askedOf(rules, def, p, people.length), speed = w ? crewFactor(Math.max(1, wanted)) : Math.max(1, wanted);
  const pace = promised(s, rules, def), most = Math.round((pace[0]?.n ?? 0) * speed * 10) / 10;
  if (most) {
    const now = f.producedPerMin, part = Math.min(1, now / most);
    rest.push(h("h3", {}, say("ui_pace")), h("div", { class: "pace" }, h("div", { class: "fill" }, h("i", { style: { width: `${Math.round(part * 100)}%` } })), h("b", {}, say("ui_pace_n", { n: now.toLocaleString("fr-FR"), max: most.toLocaleString("fr-FR") }))));
  }
  const places = placesOf(def, p);
  const said = h("p", { class: "bx-line short keep-said" }, missing && people.length ? whyNobody(s, rules) : "");
  const slots = Array.from({ length: places }, (_, k) => h("i", { class: k < people.length ? "here" : k < wanted ? "asked" : "", title: people[k] ? GRADE_NAMES[gradeOf(people[k], p.build)] : "" }, people[k] ? "★".repeat(gradeOf(people[k], p.build) + 1) : ""));
  out.push(h("div", { class: "crew" }, h("h3", {}, say("ui_crew")), h("div", { class: "slots" }, ...slots),
    h("button", { type: "button", dataset: { crew: String(wanted - 1) }, disabled: wanted <= 0, title: say("ui_crew_less") }, "−"), h("b", {}, `${wanted} / ${places}`),
    h("button", { type: "button", dataset: { crew: String(wanted + 1) }, disabled: wanted >= places, title: say("ui_crew_more") }, "+")));
  const lines = [
    ...people.map((z) => row(`${z.name} ${"★".repeat(gradeOf(z, p.build) + 1)} ${GRADE_NAMES[gradeOf(z, p.build)]}`, z.why ? say(z.why.code, z.why.vars) : z.carry?.n ? say("ui_carries", { n: z.carry.n, item: nameOf(rules, z.carry.id) }) : say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work"))),
    ...(people.length < wanted ? [row(say(s.citizens.length ? "ui_waiting" : "ui_nobody"), "")] : []),
  ];
  // one line for each place of the building, empty ones included
  while (lines.length < places) lines.push(row("\u00a0", ""));
  out.push(said);
  rest.push(h("div", { class: "stats" }, ...lines));
  // the levels stay in sight; the rest of the extras goes behind "Plus"
  const level = extras.filter((e) => e.classList.contains("bx-level"));
  out.push(...level);
  rest.push(...settings(s, rules, say, p, def), ...extras.filter((e) => !level.includes(e)));
  const more = h("details", { class: "more", open: moreOpen }, h("summary", {}, "Plus"), ...rest);
  more.addEventListener("toggle", () => (moreOpen = more.open));
  out.push(more);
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
    keysHint(), // above the grid, which takes the height that is left
    h("div", { class: "pick" }, h("button", { type: "button", class: picked ? "" : "on", dataset: { filter: "" } }, "Tout")),
    h("div", { class: "grid" }, ...seen(s, rules, p).map((i) => h("button", { type: "button", class: `cell ${i.id === picked ? "on" : picked ? "closed" : ""}`, title: nameOf(rules, i.id), dataset: { item: i.id, filter: i.id } }, h("i", { style: { "background-image": `url(${iconUrl(i.id)})` } })))),
  ];
}

/** How to copy these settings to another building. */
export const keysHint = () => h("p", { class: "keys-hint" }, `${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller · Alt : ${detailMode.stays ? "réserves, travail, rien" : "les voir"}`);

/** Why nobody came for the place asked, in five words. A free citizen who builds finishes first, then comes. */
export function whyNobody(s: GameState, rules: Rules): string {
  const free = s.citizens.filter((z) => z.job === null);
  if (free.some((z) => z.phase === "build" || z.phase === "toSite")) return "Il finit un chantier.";
  return free.length ? "Il ne peut pas venir." : bedFree(s, rules) ? !firesOf(s, rules).length ? "Aucun feu : personne ne vient." : "Un habitant arrive bientôt." : "Personne n'est libre.";
}

/** The numbers a workshop can stop at (0: never). */
const STOPS = [0, 20, 50, 100, 200] as const;

/** One setting: its name and a button for each choice. */
const pick = (name: string, options: { value: string; text: string; on: boolean; tip?: string }[]) =>
  h("div", { class: "pick" }, h("span", {}, name), ...options.map((o) => h("button", { type: "button", class: o.on ? "on" : "", dataset: { set: o.value }, ...(o.tip ? { title: o.tip } : {}) }, o.text)));

/** Who is served first. */
const firstPick = (say: Say, first: number) => pick(say("ui_first"), [0, 1, 2].map((n) => ({ value: `priority:${n}`, text: say(`ui_first_${n}`), on: first === n })));

/** Of a storage: who is served first, and whether it imports or exports (with no carrier, why nothing moves). */
export function storeFlowRows(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement[] {
  return [
    firstPick(say, priorityOf(p)),
    pick(say("ui_flow"), (["normal", "in", "out"] as const).map((f) => ({ value: `flow:${f}`, text: say(`ui_flow_${f}`), on: (p.conf?.flow ?? "normal") === f, tip: say(`ui_flow_${f}_tip`) }))),
    ...(carriersReach(s, rules, p) ? [] : [h("p", { class: "help" }, say("ui_flow_no_carrier"))]),
  ];
}

/** What the player can set: on or off, who is served first, and when a workshop or a post has made enough. */
function settings(s: GameState, rules: Rules, say: Say, p: Placed, def: BuildDef): HTMLElement[] {
  const off = p.conf?.off === true, first = priorityOf(p), stop = p.conf?.stopAts ? -1 : p.conf?.stopAt ?? 0;
  return [
    h("h3", {}, say("ui_settings")),
    pick(say("ui_run"), [{ value: "off:0", text: say("ui_on"), on: !off }, { value: "off:1", text: say("ui_off"), on: off }]),
    firstPick(say, first),
    ...(def.workshop || def.extractor ? [pick(say("ui_stop_at"), STOPS.map((n) => ({ value: `stopAt:${n}`, text: n ? String(n) : say("ui_never"), on: stop === n })))] : []),
    keysHint(),
  ];
}

/** How many of an item a reserve can keep back from the carriers; a right click goes to the next. */
const KEEPS = [0, 10, 20, 50, 100];
export const nextKeep = (n: number): number => KEEPS[(KEEPS.indexOf(n) + 1) % KEEPS.length];

/** What a reserve takes: every item seen in the game, dark when it is refused, with the number kept back. */
export function reserveSettings(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement[] {
  const only = chosenItems(p), items = rules.items.filter((i) => !i.tool && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || p.store.some((x) => x.id === i.id) || only?.includes(i.id)));
  return [
    h("div", { class: "pick" }, h("span", {}, say("ui_accepts")), h("button", { type: "button", class: only ? "" : "on", dataset: { all: "1" } }, say("ui_all"))),
    h("div", { class: "grid" }, ...items.map((i) => {
      const keep = p.conf?.keep?.[i.id] ?? 0, yes = !only || only.includes(i.id);
      return h("button", { type: "button", class: `cell ${yes ? "" : "closed"}`, dataset: { item: i.id, accept: i.id, keep: String(keep) } }, h("i", { style: { "background-image": `url(${iconUrl(i.id)})` } }), keep ? h("b", {}, `≥${keep}`) : null);
    })),
    h("p", { class: "help" }, say("ui_accepts_hint")),
    ...storeFlowRows(s, rules, say, p),
    keysHint(),
  ];
}

/** How far the batch in progress is, 0 to 1. */
export const cycleOf = (rules: Rules, p: Placed): number => {
  const w = rules.builds.find((b) => b.id === p.build)?.workshop;
  return w && p.cycle !== undefined ? Math.min(1, p.cycle / w.seconds) : 0;
};
