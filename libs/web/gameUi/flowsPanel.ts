/// <reference lib="dom" />
/**
 * The production panel (key P). On top: the chains as pictures (what goes in, the building, what comes out), red
 * where it is stopped, with the reason in five words and one button that repairs. The table of numbers is behind
 * "Plus". Updated once a second; all numbers are those of `flows()`.
 */
import { h } from "../dom.ts";
import { type BuildingFlow, flows, type ItemFlow } from "@iso-engine/game/flows.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { colorOf, iconUrl } from "../itemIcons.ts";
import { lookOf, MOOD_COLOR, type Mood } from "./status.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { type Fixer, repairOf, runFix, shortWhy } from "./repair.ts";

/** Les lignes du tableau : les objets qui bougent ou qu'on a, tels que `flows()` les donne. */
export function rowsOf(s: GameState, rules: Rules): ItemFlow[] {
  return flows(s, rules).items.filter((i) => i.producedPerMin > 0 || i.consumedPerMin > 0 || i.stock > 0 || i.blocker);
}

/** One link of the chain: the buildings of one kind that are in the same state. */
export interface ChainRow {
  def: BuildDef;
  flow: BuildingFlow;
  placed: Placed;
  n: number;
  perMin: number;
  stopped: boolean;
}

/** The posts, workshops and relays, one link for each kind; the stopped ones first. */
export function chainOf(s: GameState, rules: Rules): ChainRow[] {
  const rows = new Map<string, ChainRow>();
  for (const f of flows(s, rules).buildings) {
    const def = rules.builds.find((b) => b.id === f.build), placed = s.placed.find((p) => p.id === f.id);
    if (!def || !placed || !(def.extractor || def.workshop || def.role === "post" || def.role === "relay")) continue;
    const key = f.build, had = rows.get(key);
    if (had) {
      // the kind shows its stopped building, so the reason and the button are its own
      if (!had.stopped && f.status === "blocked") Object.assign(had, { flow: f, placed, stopped: true });
      had.n++;
      had.perMin += f.producedPerMin;
    } else rows.set(key, { def, flow: f, placed, n: 1, perMin: f.producedPerMin, stopped: f.status === "blocked" });
  }
  return [...rows.values()].sort((a, b) => Number(b.stopped) - Number(a.stopped));
}

const EVERY = 1;
/** Links shown before "Plus". */
const SHOWN = 4;

export class FlowsPanel {
  readonly root = h("div", { class: "jeu-flows", hidden: true });
  private t = EVERY;
  private more = false;
  /** The order of the links, kept while the panel is open: a link that changes state does not jump. */
  private order: string[] = [];

  constructor(private rules: Rules, private say: (code: string, vars?: Record<string, string | number>) => string, private pinned?: (r: ItemFlow) => void, private fixer?: Fixer) {}

  get open(): boolean {
    return !this.root.hidden;
  }

  toggle(s: GameState | null): void {
    this.root.hidden = !this.root.hidden;
    this.t = EVERY;
    this.order = [];
    if (!this.root.hidden && s) this.draw(s);
  }

  close(): void {
    this.root.hidden = true;
  }

  /** Une fois par seconde, tant qu'il est ouvert. */
  update(dt: number, s: GameState): void {
    if (this.root.hidden) return;
    this.t += dt;
    if (this.t < EVERY) return;
    this.t = 0;
    // not while a button is held down: the click would be lost
    if (!this.root.querySelector("button:active, summary:active")) this.draw(s);
  }

  /** `said`: the reason and the button already shown, so the same ones are not written twice. */
  private link(s: GameState, row: ChainRow, said: Set<string>): HTMLElement {
    const pic = (url: string, title: string, n = "") => h("span", { class: "pic", title }, h("i", { style: { "background-image": `url(${url})` } }), n ? h("b", {}, n) : null);
    const item = (id: string, n = "") => pic(iconUrl(id), nameOf(this.rules, id), n);
    const arrow = () => h("em", {}, "\u2192");
    const { def, flow } = row, out = def.extractor ? [def.extractor.item] : def.workshop?.out.map((o) => o.id) ?? [];
    const mood = lookOf(flow, def, this.rules)?.mood ?? (row.stopped ? "stuck" : "work");
    const repair = this.fixer ? repairOf(s, this.rules, flow, row.placed) : null;
    const why = shortWhy(this.rules, def, flow), repeat = said.has(`${why} ${repair?.label}`);
    said.add(`${why} ${repair?.label}`);
    return h("div", { class: `link${row.stopped ? " stopped" : ""}`, style: { "--c": MOOD_COLOR[mood] } },
      h("div", { class: "chain" },
        ...(def.workshop?.in ?? []).map((i) => item(i.id)),
        def.workshop ? arrow() : null,
        pic(buildIconUrl(def), def.name, row.n > 1 ? `×${row.n}` : ""),
        out.length ? arrow() : null,
        ...out.map((id) => item(id, row.perMin ? `${Math.round(row.perMin * 10) / 10}` : ""))),
      // always there, at a fixed height: a reason that comes or goes moves nothing
      h("div", { class: "fix" }, ...((row.stopped || flow.why) && !repeat
        ? [h("span", { title: flow.why ? this.say(flow.why.code, flow.why.vars) : "" }, why),
          repair ? h("button", { type: "button", onclick: () => runFix(repair.fix, this.fixer!) }, repair.label) : null]
        : [])));
  }

  private draw(s: GameState): void {
    const rows = rowsOf(s, this.rules), say = this.say;
    const legend = (m: Mood, code: string) => h("span", { class: "key", style: { "--c": MOOD_COLOR[m] } }, h("u", {}), say(code));
    const table = rows.length
      ? h("table", {},
        h("tr", {}, h("th", {}, ""), h("th", {}, say("ui_flows_made")), h("th", {}, say("ui_flows_used")), h("th", {}, say("ui_flows_stock"))),
        ...rows.map((r) =>
          h("tr", { dataset: { item: r.item }, title: r.blocker ? say(r.blocker.code, r.blocker.vars) : "Épingler", onclick: () => this.pinned?.(r) },
            h("td", { class: "who", style: { "--c": colorOf(r.item) } }, h("i", { style: { "background-image": `url(${iconUrl(r.item)})` } }), r.name),
            h("td", { class: "made" }, String(r.producedPerMin)), h("td", { class: "used" }, String(r.consumedPerMin)), h("td", { class: "stock" }, String(r.stock)))))
      : h("p", {}, say("ui_flows_empty"));
    // drawn from the last one up: a shared reason and its button stand under the last chain they speak of
    const now = chainOf(s, this.rules);
    this.order.push(...now.map((r) => r.def.id).filter((id) => !this.order.includes(id)));
    const chain = now.sort((a, b) => this.order.indexOf(a.def.id) - this.order.indexOf(b.def.id)), draw = (list: ChainRow[], said = new Set<string>()) => [...list].reverse().map((row) => this.link(s, row, said)).reverse();
    const links = [...draw(chain.slice(0, SHOWN)), ...draw(chain.slice(SHOWN))];
    const more = h("details", { class: "more", open: this.more },
      h("summary", {}, "Plus"), ...links.slice(SHOWN), table,
      h("div", { class: "legend" }, legend("work", "ui_state_work"), legend("wait", "ui_state_wait"), legend("stuck", "ui_state_stuck"), legend("site", "ui_state_site")));
    more.addEventListener("toggle", () => (this.more = more.open));
    this.root.replaceChildren(h("h2", {}, say("ui_flows")), ...(links.length ? links.slice(0, SHOWN) : [h("p", {}, "Rien ne tourne encore.")]), more);
  }
}
