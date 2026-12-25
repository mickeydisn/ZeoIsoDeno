/// <reference lib="dom" />
/**
 * The dialog of a growing building (libs/engine/game/growing.ts): the kinds of growth as cards, the order made of
 * them in the player's order, what it costs and what is still to bring, the growth.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import { growCost, growCrew, growMissing, growRoom, type GrowRoom, growSeconds } from "@iso-engine/game/growing.ts";
import { placesOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { extractorOf, levelSpeed } from "@iso-engine/game/levels.ts";
import { nameOf, say, unlockOf } from "@iso-engine/game/rules.ts";
import { orderWhy } from "@iso-engine/game/workshops.ts";
import type { GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/growZones.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { buildPicture } from "../buildPictures.ts";
import { icon, picture } from "../icons.ts";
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

  constructor(private frames: Frames, private rules: Rules, private on: HudHandlers) {
    const kindAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] [data-kind]")?.dataset.kind ?? null;
    frames.root.addEventListener("pointerover", (e) => (this.over = kindAt(e)));
    frames.root.addEventListener("click", (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] li[data-kind]");
      if (row) this.picked = this.picked === row.dataset.kind ? null : row.dataset.kind!, this.key = "";
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] button[data-do]"), s = this.state;
      const p = s?.placed.find((q) => q.id === this.id);
      if (!b || !s || !p?.grow) return;
      const [what, arg] = b.dataset.do!.split(":"), units = p.grow.order?.units ?? [];
      this.failed = "";
      this.key = "";
      if (what === "bring") return this.on.deposit(p.id, arg, count(s.inventory, arg));
      const next = what === "add" ? addUnit(units, arg) : what === "less" ? dropUnit(units, Number(arg)) : what === "up" ? moveUnit(units, Number(arg), -1) : what === "down" ? moveUnit(units, Number(arg), 1) : [];
      this.on.act({ type: "growOrder", id: p.id, units: next });
    });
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
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 380, height: 520, fit: true, aside: this.side(p!), onClose: () => (this.id = null, this.over = null) });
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
    const parts = this.parts(s, p, g);
    const key = JSON.stringify([p.grow.done, o, p.input, s.inventory, s.unlocks, this.failed, p.grow.grown.length, this.picked, parts.map((r) => r.textContent), o?.units.length ? this.lacking(s, p) : ""]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const units = o?.units ?? [], sum = (list: Unit[]) => list.reduce((n, u) => n + u.n, 0);
    const done = sum(p.grow.done), busy = !!units.length && (o!.since !== undefined || !!o!.asked), starting = !p.grow.grown.length;
    frame.extra.replaceChildren(h("span", { class: "i2-grow-count", title: "Agrandissements faits / au plus" }, `${done} / ${g.max}`));
    const top = frame.body.scrollTop;
    // the tiers of the rules: what may still be added, and how many of each kind
    const room = growRoom(g, p.grow.done, units, s.unlocks), tier = room.tier ? g.tiers?.indexOf(room.tier) ?? -1 : -1;
    frame.body.replaceChildren(
      ...(this.failed ? [h("p", { class: "i2-grow-warn", attrs: { role: "alert" } }, this.failed)] : []),
      ...(starting ? [h("p", { class: "i2-grow-hint" }, "Les premières pièces se montent…")] : []),
      ...(tier >= 0 ? [h("p", { class: "i2-grow-tier" }, `Palier ${tier + 1} : jusqu'à ${room.tier!.upTo} parties`)] : []),
      ...(parts.length ? [this.workers(s, p), h("ul", { class: "i2-grow-parts" }, ...parts)] : []),
      h("div", { class: `i2-grow-kinds${g.kinds.length > MANY ? " many" : ""}` }, ...g.kinds.map((k) => this.card(g, k, room, busy || starting))),
      ...(units.length ? this.order(s, p, g, units, busy) : [h("p", { class: "i2-grow-hint" }, room.total >= g.max ? "Ce bâtiment a toute sa taille." : "Touche une carte pour l'ajouter à la commande.")]),
    );
    frame.body.scrollTop = top;
  }

  private workers(s: GameState, p: Placed): HTMLElement {
    const { used, total } = growCrew(s, this.rules, p.id);
    return h("h3", {}, `Parties au travail · travailleurs ${used} / ${total}`);
  }

  /** One row per part: what it makes, who works there, how far or how fast, and what stops it. */
  private parts(s: GameState, p: Placed, g: GrowsDef): HTMLElement[] {
    const flows = flowsNow(s, this.rules).buildings;
    return s.placed.filter((q) => q.part?.of === p.id).map((q) => {
      const def = this.rules.builds.find((b) => b.id === q.build)!, f = flows.find((b) => b.id === q.id);
      const item = def.extractor?.item ?? def.workshop?.out[0]?.id, ex = extractorOf(def, q), speed = levelSpeed(def, q);
      const facts = [
        ...(item ? [`${nameOf(this.rules, item)} ${f?.producedPerMin ?? 0}/min`] : []),
        ...(placesOf(def, q) ? [`${f?.workers ?? 0} travailleur(s)`] : []),
        ...(ex ? [`portée ${ex.radius}`] : []),
        ...(speed > 1 ? [`vitesse +${Math.round((speed - 1) * 100)} %`] : []),
      ];
      const why = f?.why ? say(this.rules, f.why.code, f.why.vars) : "";
      return h("li", { class: this.picked === q.part!.kind ? "on" : "", dataset: { kind: q.part!.kind } },
        h("i", { style: { background: kindColor(g, q.part!.kind) } }),
        h("b", {}, `${g.kinds.find((k) => k.id === q.part!.kind)?.name ?? def.name} ×${q.part!.n}`),
        h("span", {}, facts.join(" · ")),
        ...(why ? [h("small", { class: "i2-grow-warn" }, why)] : []));
    });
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
