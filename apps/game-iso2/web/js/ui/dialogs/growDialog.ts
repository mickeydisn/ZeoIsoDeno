/// <reference lib="dom" />
/**
 * The dialog of a growing building (libs/engine/game/growing.ts): the kinds of growth as cards, the order made of
 * them in the player's order, what it costs and what is still to bring, the growth.
 *
 * Two tabs: what one looks at every day (who lives there, what is stored, each part that works, with the same window
 * as a normal building, from buildingDialog.ts and gameUi), then the growing. A building that can take nothing more
 * has no growing tab.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import { growCost, growCrew, growMissing, growRoom, type GrowRoom, growSeconds } from "@iso-engine/game/growing.ts";
import { isOff, placesOf } from "@iso-engine/game/conf.ts";
import { growFinal } from "@iso-engine/game/growLimits.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { capacityOf, extractorOf, levelSpeed, planterOf, sizeOf } from "@iso-engine/game/levels.ts";
import { nameOf, say, unlockOf } from "@iso-engine/game/rules.ts";
import { tableRecipes } from "@iso-engine/game/tableWork.ts";
import { bedsOf } from "@iso-engine/game/walking.ts";
import { orderWhy } from "@iso-engine/game/workshops.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/growZones.ts";
import { buildingClick } from "../../../../../../libs/web/gameUi/build/buildingClicks.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { cycleOf, hasWindow, machineBody } from "../../../../../../libs/web/gameUi/machine.ts";
import { runFix } from "../../../../../../libs/web/gameUi/repair.ts";
import { buildPicture } from "../buildPictures.ts";
import { icon, picture } from "../icons.ts";
import type { Say } from "../types.ts";
import { reserveBody } from "./buildingDialog.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "grow";
/** Why nothing comes (workshops.ts, `orderWhy`). */
const NOTHING: Record<string, string> = {
  no_depot_built: "Bâtis une réserve.",
  no_path_reserve: "Aucun sentier ne relie la cour à une réserve.",
  no_relay: "Il faut un relais de porteurs.",
  no_porter: "Aucun porteur ne travaille au relais.",
  no_path_relay: "Aucun sentier ne relie la cour au relais.",
  not_stocked: "Aucune réserve reliée n'a ce qui manque.",
};
/** More kinds than this: small rows with a picture, not cards. */
const MANY = 4;

type Unit = { kind: string; n: number };

/** The order with one more `kind` at its end. */
export const addUnit = (units: Unit[], kind: string): Unit[] => {
  const last = units.at(-1);
  return last?.kind === kind ? [...units.slice(0, -1), { kind, n: last.n + 1 }] : [...units, { kind, n: 1 }];
};
/** The row `i` with one unit less; gone when none is left. */
export const dropUnit = (units: Unit[], i: number): Unit[] => units.flatMap((u, j) => j !== i ? [u] : u.n > 1 ? [{ ...u, n: u.n - 1 }] : []);
/** The row `i` one place earlier (-1) or later (1). */
export const moveUnit = (units: Unit[], i: number, by: -1 | 1): Unit[] => {
  const out = [...units], j = i + by;
  if (out[i] && out[j]) [out[i], out[j]] = [out[j], out[i]];
  return out;
};

export class GrowDialog {
  id: number | null = null;
  /** The kind picked (a part clicked or its row), and the one under the pointer: its zone only is shown. */
  private picked: string | null = null;
  private over: string | null = null;
  private key = "";
  private state: GameState | null = null;
  /** The edge away from the building, as the page sees it. */
  side: (p: Placed) => "left" | "right" = () => "right";
  private failed = "";
  /** The tab shown (null: the player chose none yet), the parts unfolded, the settings of the store shown. */
  private tab: "work" | "grow" | null = null;
  private unfolded = new Set<number>();
  private storeSettings = false;

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    const kindAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] [data-kind]")?.dataset.kind ?? null;
    frames.root.addEventListener("pointerover", (e) => (this.over = kindAt(e)));
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => {
        const t = e.target as HTMLElement, s = this.state, p = s?.placed.find((q) => q.id === this.id);
        if (!t.closest("[data-dialog=grow]") || !s || !p?.grow) return;
        const b = t.closest<HTMLElement>("button");
        if (!b) {
          const row = type === "click" ? t.closest<HTMLElement>("summary[data-kind]") : null;
          if (row) this.picked = this.picked === row.dataset.kind ? null : row.dataset.kind!, this.key = "";
          return;
        }
        if (type === "contextmenu") e.preventDefault();
        this.failed = "";
        const [what, arg] = b.dataset.do?.split(":") ?? [];
        if (!what) {
          // a button of a normal building's window: of the part it is in, else of the building
          const id = Number(b.closest<HTMLElement>("[data-part]")?.dataset.part ?? p.id);
          // the stop button sits in the line that folds: the line stays as it is
          if (b.classList.contains("i2-grow-run")) e.preventDefault();
          if (buildingClick(s, this.rules, id, b.dataset, e.shiftKey, type === "contextmenu", this.on)) this.key = "";
          return;
        }
        if (type === "contextmenu") return;
        this.key = "";
        if (what === "tab") return void (this.tab = arg as "work" | "grow", this.render(s));
        if (what === "settings") return void (this.storeSettings = !this.storeSettings, this.render(s));
        if (what === "bring") return this.on.deposit(p.id, arg, count(s.inventory, arg));
        const units = p.grow.order?.units ?? [];
        const next = what === "add" ? addUnit(units, arg) : what === "less" ? dropUnit(units, Number(arg)) : what === "up" ? moveUnit(units, Number(arg), -1) : what === "down" ? moveUnit(units, Number(arg), 1) : [];
        this.on.act({ type: "growOrder", id: p.id, units: next });
      });
    }
  }

  /** What the zones on the ground should show; null: the window is shut. */
  focus(): { id: number; kind: string | null } | null {
    return this.id === null ? null : { id: this.id, kind: this.over ?? this.picked };
  }

  open(id: number, kind: string | null = null): void {
    const p = this.state?.placed.find((q) => q.id === id), def = p && this.rules.builds.find((b) => b.id === p.build);
    if (!def) return;
    this.frames.close(ID);
    this.id = id;
    this.key = this.failed = "";
    this.picked = kind;
    this.over = null;
    this.tab = null;
    this.storeSettings = false;
    this.unfolded.clear();
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 440, height: 540, fit: true, aside: this.side(p!), onClose: () => (this.id = null, this.over = null) });
    frame.body.classList.add("i2-grow");
    this.render(this.state!);
  }
  close(): void {
    this.frames.close(ID);
  }

  /** The order could not be grown: said in the dialog, if it is that building's. */
  refused(id: number, text: string): void {
    if (id === this.id) this.failed = text, this.key = "";
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame || this.id === null) return;
    const p = s.placed.find((q) => q.id === this.id), def = p && this.rules.builds.find((b) => b.id === p.build), g = def?.grows;
    if (!p?.grow || !g) return this.close();
    const o = p.grow.order;
    const parts = s.placed.filter((q) => q.part?.of === p.id);
    for (const q of parts) frame.body.querySelectorAll<HTMLElement>(`[data-part="${q.id}"] [data-cycle]`).forEach((e) => (e.style.width = `${cycleOf(this.rules, q) * 100}%`));
    // a part clicked on the map comes unfolded
    const clicked = this.picked && this.tab === null ? parts.find((q) => q.part!.kind === this.picked) : undefined;
    if (clicked) this.unfolded.add(clicked.id);
    const key = JSON.stringify([Math.floor(s.time), o, p.grow.done, p.grow.grown.length, p.input, p.store, p.conf, p.level, p.heads, parts.map((q) => [q.conf, q.level, q.input, q.store, q.worker, q.part]), s.inventory, s.unlocks, this.failed, this.picked, this.tab, this.storeSettings]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const units = o?.units ?? [], sum = (list: Unit[]) => list.reduce((n, u) => n + u.n, 0);
    const done = sum(p.grow.done), busy = !!units.length && (o!.since !== undefined || !!o!.asked), starting = !p.grow.grown.length;
    // nothing more can be added: no growing left to show
    const final = growFinal(g, p.grow.done, units), full = !units.length && final.size === g.kinds.length;
    const daily = !!parts.length || !!def!.houses || def!.role === "depot";
    const tab = full ? "work" : this.tab ?? (daily ? "work" : "grow");
    frame.extra.replaceChildren(h("span", { class: "i2-grow-count", title: "Agrandissements faits / au plus" }, `${done} / ${sizeOf(def, p)}`));
    const top = frame.body.scrollTop;
    // the daily tab wears the look of the window of a normal building
    const shown = tab === "work" ? [h("div", { class: "iso-skin i2-building" }, ...this.work(s, p, def!, g, parts, final))] : this.growing(s, p, g, units, final, busy, starting);
    const tabButton = (id: "work" | "grow", text: string) => h("button", { type: "button", class: tab === id ? "on" : "", dataset: { do: `tab:${id}` } }, text);
    frame.body.replaceChildren(
      ...(this.failed ? [h("p", { class: "i2-grow-warn", attrs: { role: "alert" } }, this.failed)] : []),
      ...(starting ? [h("p", { class: "i2-grow-hint" }, "Les premières pièces se montent…")] : []),
      ...(full ? [h("p", { class: "i2-grow-hint" }, "Agrandi au maximum")] : [h("div", { class: "i2-grow-tabs" }, tabButton("work", "Activité"), tabButton("grow", units.length ? `Agrandir (${sum(units)})` : "Agrandir"))]),
      ...shown,
    );
    frame.body.scrollTop = top;
  }

  /** What one looks at every day: who lives there, what is stored, each part at work, what could still come. */
  private work(s: GameState, p: Placed, def: BuildDef, g: GrowsDef, parts: Placed[], final: Set<string>): HTMLElement[] {
    const act = (a: Parameters<HudHandlers["act"]>[0]) => this.on.act(a), out: HTMLElement[] = [];
    if (def.houses) {
      const living = s.citizens.filter((z) => z.home === p.id);
      out.push(h("h3", {}, `Habitants ${living.length} / ${bedsOf(s, this.rules, p)}`), h("ul", { class: "i2-grow-people" }, ...living.map((z) => {
        const at = s.placed.find((q) => q.id === z.job);
        return h("li", {}, h("span", {}, z.name), h("span", { class: "i2-grow-hint" }, this.rules.builds.find((b) => b.id === at?.build)?.name ?? "Sans travail"));
      })));
    }
    if (def.role === "depot") {
      const full = p.store.reduce((n, x) => n + x.n, 0);
      out.push(h("h3", {}, `Réserve ${full} / ${capacityOf(def, p)} `, h("button", { type: "button", class: `i2-btn small${this.storeSettings ? " on" : ""}`, dataset: { do: "settings" } }, this.say("ui_settings"))),
        ...reserveBody(s, this.rules, this.say, p, def, this.storeSettings, act, capacityOf(def, p)));
    }
    // the level and the other lines of a normal building (a reserve's settings already show them)
    if (def.role !== "depot" || !this.storeSettings) out.push(...buildingExtras(s, this.rules, p, act));
    out.push(...beastRows(s, this.rules, p, act));
    if (parts.length) {
      const { used, total } = growCrew(s, this.rules, p.id);
      out.push(h("h3", {}, `Production · travailleurs ${used} / ${total}`), ...parts.map((q) => this.part(s, g, q)));
    }
    const later = g.kinds.filter((k) => k.gives?.work && !final.has(k.id) && !parts.some((q) => q.part!.kind === k.id));
    if (later.length) {
      out.push(h("h3", {}, "Production possible"), ...later.map((k) => h("button", { type: "button", class: "i2-grow-quiet", dataset: { do: "tab:grow", kind: k.id }, title: k.text ?? k.name },
        h("span", {}, k.name), h("span", {}, k.unlock && !s.unlocks.includes(k.unlock) ? `Recherche : ${unlockOf(this.rules, k.unlock)?.name ?? k.unlock}` : this.gives(k)))));
    }
    return out.length ? out : [h("p", { class: "i2-grow-hint" }, "Rien au travail ici : agrandis le bâtiment.")];
  }

  /** One part: a line (what it makes, who works there, stop), unfolded the window of a normal building of that work. */
  private part(s: GameState, g: GrowsDef, q: Placed): HTMLElement {
    const def = this.rules.builds.find((b) => b.id === q.build)!, f = flowsNow(s, this.rules).buildings.find((b) => b.id === q.id);
    const item = def.extractor?.item ?? def.workshop?.out[0]?.id, ex = extractorOf(def, q) ?? planterOf(def, q), speed = levelSpeed(def, q), off = isOff(q);
    const facts = [
      ...(item ? [`${nameOf(this.rules, item)} ${f?.producedPerMin ?? 0}/min`] : []),
      ...(placesOf(def, q) ? [`${f?.workers ?? 0} au travail`] : []),
      ...(ex ? [`portée ${ex.radius}`] : []),
      ...(speed > 1 ? [`vitesse +${Math.round((speed - 1) * 100)} %`] : []),
    ];
    const why = f?.why ? say(this.rules, f.why.code, f.why.vars) : "";
    const works = hasWindow(def) || def.role === "school";
    const run = off ? "Reprendre" : "Arrêter";
    const body = () => {
      const act = (a: Parameters<HudHandlers["act"]>[0]) => this.on.act(a);
      const extras = buildingExtras(s, this.rules, q, act);
      if (!works) return extras;
      const lines = machineBody(s, this.rules, this.say, q, (fix) => {
        runFix(fix, this.on);
        if (fix.do === "build" || fix.do === "path") this.close();
      }, extras);
      // the keys that copy settings act on the whole building on the map, not on one part
      for (const e of lines) e.querySelector(".keys-hint")?.remove();
      // a table run by workers: what it makes is chosen here
      const recipes = tableRecipes(this.rules, s, q);
      const choice = recipes.length > 1
        ? [h("div", { class: "pick" }, h("span", {}, "Fabrique"), ...recipes.map((r) => h("button", { type: "button", class: r.on ? "on" : "", title: r.name, onclick: () => {
          const ticked = recipes.filter((x) => x.on !== (x.id === r.id)).map((x) => x.id);
          if (ticked.length) this.on.set(q.id, { recipes: ticked });
        } }, nameOf(this.rules, r.item))))]
        : [];
      return [...choice, ...lines, ...beastRows(s, this.rules, q, act)];
    };
    const el = h("details", { class: `i2-grow-part${this.picked === q.part!.kind ? " on" : ""}`, open: this.unfolded.has(q.id), dataset: { part: String(q.id) } },
      h("summary", { dataset: { kind: q.part!.kind } },
        h("i", { class: "dot", style: { background: kindColor(g, q.part!.kind) } }),
        h("b", {}, `${g.kinds.find((k) => k.id === q.part!.kind)?.name ?? def.name} ×${q.part!.n}`),
        h("span", {}, facts.join(" · ")),
        ...(works ? [h("button", { type: "button", class: `i2-grow-run${off ? " off" : ""}`, title: run, attrs: { "aria-label": run }, dataset: { set: off ? "off:0" : "off:1" } })] : []),
        ...(why ? [h("small", { class: "i2-grow-warn" }, why)] : [])),
      h("div", {}, ...(this.unfolded.has(q.id) ? body() : [])));
    el.addEventListener("toggle", () => {
      if (el.open === this.unfolded.has(q.id)) return;
      if (el.open) this.unfolded.add(q.id);
      else this.unfolded.delete(q.id);
      this.key = "";
      if (this.state) this.render(this.state);
    });
    return el;
  }

  /** The growing: the kinds still offered and the order made of them. */
  private growing(s: GameState, p: Placed, g: GrowsDef, units: Unit[], final: Set<string>, busy: boolean, starting: boolean): HTMLElement[] {
    // the tiers of the rules: what may still be added, and how many of each kind
    const room = growRoom(g, p.grow!.done, units, s.unlocks, sizeOf(this.rules.builds.find((b) => b.id === p.build), p)), tier = room.tier ? g.tiers?.indexOf(room.tier) ?? -1 : -1;
    const kinds = g.kinds.filter((k) => !final.has(k.id));
    return [
      ...(tier >= 0 ? [h("p", { class: "i2-grow-tier" }, `Palier ${tier + 1} : jusqu'à ${room.tier!.upTo} parties`)] : []),
      h("div", { class: `i2-grow-kinds${g.kinds.length > MANY ? " many" : ""}` }, ...kinds.map((k) => this.card(g, k, room, busy || starting))),
      ...(units.length ? this.order(s, p, g, units, busy) : [h("p", { class: "i2-grow-hint" }, "Touche une carte pour l'ajouter à la commande.")]),
    ];
  }

  /** What the order still lacks, in words, why it does not come, and that the player may bring it. */
  private lacking(s: GameState, p: Placed): string {
    const missing = growMissing(this.rules, p, p.input);
    if (!missing.length) return "Tout est là.";
    const list = missing.map((c) => `${c.n} ${nameOf(this.rules, c.id).toLowerCase()}`).join(", "), why = orderWhy(s, this.rules, p);
    return `Il manque : ${list}. ${why ? NOTHING[why.code] : "Les porteurs l'apportent."} Tu peux aussi l'apporter à la main.`;
  }

  private card(g: GrowsDef, k: GrowKind, room: GrowRoom, busy: boolean): HTMLElement {
    const at = room.kinds.find((x) => x.id === k.id)!, { locked } = at;
    // closed by the ratio of the tier: later, or another kind first
    const later = !at.limit, first = !at.can && !later && room.total < room.max
      ? room.next.length > 2 ? "Maximum du palier : ajoute d'autres parties" : `Ajoute d'abord ${room.next.map((id) => g.kinds.find((x) => x.id === id)!.name.toLowerCase()).join(" ou ")}` : "";
    const gives = this.gives(k);
    return h("button", { type: "button", class: `i2-grow-kind${locked ? " locked" : ""}`, disabled: busy || !at.can, title: k.text ?? k.name, dataset: { do: `add:${k.id}`, kind: k.id } },
      ...(g.kinds.length > MANY ? [this.kindPicture(k)] : []),
      h("b", {}, k.name, h("em", {}, later ? "plus tard" : `${at.count} / ${at.limit}`)),
      h("small", {}, locked ? `Recherche : ${unlockOf(this.rules, k.unlock!)?.name ?? k.unlock}` : gives || "Décor"),
      ...(first && !locked ? [h("small", { class: "i2-grow-first" }, first)] : []),
      h("span", { class: "i2-grow-cost" }, ...k.cost.map((c) => this.chip(c.id, `${c.n}`))));
  }

  /** What one unit gives, from the rules; empty: decoration only. */
  private gives(k: GrowKind): string {
    const { beds, capacity, workers, work } = k.gives ?? {}, def = work && this.rules.builds.find((b) => b.id === work.build);
    // a table that workers run: the rules say it in a sentence
    if (work?.worked && k.text) return k.text;
    const item = def?.extractor?.item ?? def?.workshop?.out[0]?.id;
    return [
      workers ? `+${workers} travailleur${workers > 1 ? "s" : ""}` : "",
      def ? item ? nameOf(this.rules, item) : def.name : "",
      work?.radius ? `portée +${work.radius}` : "",
      work?.speed ? `vitesse +${Math.round(work.speed * 100)} %` : "",
      beds ? `+${beds} habitant${beds > 1 ? "s" : ""}` : "",
      capacity ? `+${capacity} en réserve` : "",
    ].filter(Boolean).join(", ");
  }

  /** The work it does, else what it gives. */
  private kindPicture(k: GrowKind): HTMLElement {
    const work = k.gives?.work && this.rules.builds.find((b) => b.id === k.gives!.work!.build);
    return work ? picture(buildPicture(work, this.state?.age)) : icon(k.gives?.beds ? "town" : "build");
  }

  private chip(id: string, text: string, cls = ""): HTMLElement {
    return h("span", { class: `i2-grow-chip ${cls}`, title: nameOf(this.rules, id) }, h("i", { style: { "background-image": `url(${iconUrl(id)})` } }), text);
  }

  private order(s: GameState, p: Placed, g: GrowsDef, units: Unit[], busy: boolean): HTMLElement[] {
    const o = p.grow!.order!, missing = growMissing(this.rules, p, p.input), of = (list: Stack[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
    const arrow = (what: string, i: number, text: string, label: string, off: boolean) => h("button", { type: "button", class: "i2-grow-move", disabled: off, title: label, attrs: { "aria-label": label }, dataset: { do: `${what}:${i}` } }, text);
    const rows = units.map((u, i) => h("li", {},
      h("span", {}, `${i + 1}. ${g.kinds.find((k) => k.id === u.kind)?.name ?? u.kind}`), h("b", {}, `×${u.n}`),
      ...(busy ? [] : [arrow("up", i, "↑", "Plus tôt", !i), arrow("down", i, "↓", "Plus tard", i === units.length - 1), arrow("less", i, "−", "Un de moins", false)])));
    const cost = growCost(g, units, p.grow!.done).map((c) => {
      const still = of(missing, c.id), here = count(s.inventory, c.id), chip = this.chip(c.id, `${c.n - still} / ${c.n}`, still ? "no" : "ok");
      if (!still || !here || busy) return chip;
      return h("button", { type: "button", class: "i2-grow-bring", title: `Donner ${nameOf(this.rules, c.id)} du sac`, dataset: { do: `bring:${c.id}` } }, chip, h("small", {}, "donner"));
    });
    const seconds = growSeconds(g, units), part = o.since !== undefined && seconds ? Math.min(1, o.since / seconds) : 0;
    return [
      h("h3", {}, "Commande"),
      h("ol", { class: "i2-grow-queue" }, ...rows),
      h("div", { class: "i2-grow-row" }, ...cost),
      busy
        ? h("div", { class: "i2-grow-bar", attrs: { role: "progressbar" } }, h("i", { style: { width: `${part * 100}%` } }))
        : h("p", { class: "i2-grow-hint" }, this.lacking(s, p)),
      h("div", { class: "i2-grow-row" }, h("span", { class: "i2-grow-hint" }, busy ? "Ça pousse !" : `${seconds} s de travaux`), ...(busy ? [] : [h("button", { type: "button", class: "i2-btn small", dataset: { do: "cancel" } }, "Annuler")])),
    ];
  }
}
