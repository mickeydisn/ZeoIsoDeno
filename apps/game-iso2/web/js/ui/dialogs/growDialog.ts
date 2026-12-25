/// <reference lib="dom" />
/**
 * The dialog of a growing building (libs/engine/game/growing.ts): the kinds of growth as cards, the order made of
 * them in the player's order, what it costs and what is still to bring, the growth.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import { growCost, growMissing, growSeconds } from "@iso-engine/game/growing.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { buildPicture } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import type { Frames } from "../windows/frames.ts";

const ID = "grow";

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
  private key = "";
  private state: GameState | null = null;
  private failed = "";

  constructor(private frames: Frames, private rules: Rules, private on: HudHandlers) {
    frames.root.addEventListener("click", (e) => {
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

  open(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id), def = p && this.rules.builds.find((b) => b.id === p.build);
    if (!def) return;
    this.frames.close(ID);
    this.id = id;
    this.key = this.failed = "";
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 440, height: 520, fit: true, onClose: () => (this.id = null) });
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
    const key = JSON.stringify([p.grow.done, o, p.input, s.inventory, s.unlocks, this.failed, p.grow.grown.length]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const units = o?.units ?? [], sum = (list: Unit[]) => list.reduce((n, u) => n + u.n, 0);
    const done = sum(p.grow.done), busy = !!units.length && (o!.since !== undefined || !!o!.asked), starting = !p.grow.grown.length;
    frame.extra.replaceChildren(h("span", { class: "i2-grow-count", title: "Agrandissements faits / au plus" }, `${done} / ${g.max}`));
    const top = frame.body.scrollTop;
    frame.body.replaceChildren(
      ...(this.failed ? [h("p", { class: "i2-grow-warn", attrs: { role: "alert" } }, this.failed)] : []),
      ...(starting ? [h("p", { class: "i2-grow-hint" }, "Les premières pièces se montent…")] : []),
      h("div", { class: "i2-grow-kinds" }, ...g.kinds.map((k) => this.card(s, k, busy || starting || done + sum(units) >= g.max))),
      ...(units.length ? this.order(s, p, g, units, busy) : [h("p", { class: "i2-grow-hint" }, done >= g.max ? "Ce bâtiment a toute sa taille." : "Touche une carte pour l'ajouter à la commande.")]),
    );
    frame.body.scrollTop = top;
  }

  private card(s: GameState, k: GrowKind, off: boolean): HTMLElement {
    const locked = !!k.unlock && !s.unlocks.includes(k.unlock);
    const gives = [k.gives?.beds ? `+${k.gives.beds} lit${k.gives.beds > 1 ? "s" : ""}` : "", k.gives?.capacity ? `+${k.gives.capacity} en réserve` : ""].filter(Boolean).join(", ");
    return h("button", { type: "button", class: `i2-grow-kind${locked ? " locked" : ""}`, disabled: locked || off, title: k.text ?? k.name, dataset: { do: `add:${k.id}` } },
      h("b", {}, k.name),
      h("small", {}, locked ? `Recherche : ${unlockOf(this.rules, k.unlock!)?.name ?? k.unlock}` : gives || "Décor"),
      h("span", { class: "i2-grow-cost" }, ...k.cost.map((c) => this.chip(c.id, `${c.n}`))));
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
    const cost = growCost(g, units).map((c) => {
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
        : h("p", { class: "i2-grow-hint" }, "Les porteurs apportent ce qui manque."),
      h("div", { class: "i2-grow-row" }, h("span", { class: "i2-grow-hint" }, busy ? "Ça pousse !" : `${seconds} s de travaux`), ...(busy ? [] : [h("button", { type: "button", class: "i2-btn small", dataset: { do: "cancel" } }, "Annuler")])),
    ];
  }
}
