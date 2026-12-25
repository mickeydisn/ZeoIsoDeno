/// <reference lib="dom" />
/**
 * The window of a growing building (libs/engine/game/growing.ts). No tabs, nothing unfolds: the gauges of its people
 * and size (growGauges.ts), one row for each work part and the kinds that could be added (growRows.ts), and in the
 * fixed foot the order (growFoot.ts).
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { growRoom } from "@iso-engine/game/growing.ts";
import { growFinal } from "@iso-engine/game/growLimits.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { capacityOf, sizeOf } from "@iso-engine/game/levels.ts";
import { limitSet, productLimits } from "@iso-engine/game/limits.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { tableRecipes } from "@iso-engine/game/tableWork.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { buildingClick } from "../../../../../../libs/web/gameUi/build/buildingClicks.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { buildPicture } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import type { Say } from "../types.ts";
import { reserveBody } from "./buildingDialog.ts";
import type { Frames } from "../windows/frames.ts";
import { foot } from "./growFoot.ts";
import { gauges } from "./growGauges.ts";
import { addUnit, crewClick, dropUnit, readLimit, tickRecipe } from "./growOrder.ts";
import { addList, partRow } from "./growRows.ts";
import type { GrowView } from "./growView.ts";

const ID = "grow";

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
  private storeSettings = false;
  /** A limit is being typed: nothing is drawn again meanwhile. */
  private editing = false;
  /** The row picked on the map is still to be brought into sight. */
  private reveal = false;

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    const kindAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] [data-kind]")?.dataset.kind ?? null;
    frames.root.addEventListener("pointerover", (e) => (this.over = kindAt(e)));
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => this.click(e as MouseEvent));
    }
  }

  private click(e: MouseEvent): void {
    const t = e.target as HTMLElement, s = this.state, p = s?.placed.find((q) => q.id === this.id), right = e.type === "contextmenu";
    if (!t.closest("[data-dialog=grow]") || !s || !p?.grow) return;
    const b = t.closest<HTMLElement>("button");
    if (!b) {
      const row = right || t.closest("input") ? null : t.closest<HTMLElement>(".i2-grow-row");
      if (row) {
        this.picked = this.picked === row.dataset.kind ? null : row.dataset.kind!;
        this.redraw();
      }
      return;
    }
    if (right) e.preventDefault();
    this.failed = "";
    // of the part whose row it is in, else of the building
    const id = Number(b.closest<HTMLElement>("[data-part]")?.dataset.part ?? p.id), q = s.placed.find((x) => x.id === id);
    const [what, arg] = b.dataset.do?.split(":") ?? [];
    if (!what) {
      if (buildingClick(s, this.rules, id, b.dataset, e.shiftKey, right, this.on)) this.key = "";
      return;
    }
    if (right || !q) return;
    this.key = "";
    if (what === "settings") return void (this.storeSettings = !this.storeSettings, this.redraw());
    if (what === "bring") return this.on.deposit(p.id, arg, count(s.inventory, arg));
    if (what === "limit") return this.edit(b, q, arg);
    if (what === "takeall") return q.store.filter((x) => x.n > 0).forEach((x) => this.on.take(id, x.id, x.n));
    if (what === "crew") return this.on.set(id, { crew: crewClick(q.conf?.crew ?? s.citizens.filter((z) => z.job === id && !z.stuck).length, Number(arg)) });
    if (what === "tick") {
      const recipes = tickRecipe(tableRecipes(this.rules, s, q), arg);
      if (recipes) this.on.set(id, { recipes });
      return;
    }
    const units = p.grow.order?.units ?? [];
    this.on.act({ type: "growOrder", id: p.id, units: what === "add" ? addUnit(units, arg) : what === "less" ? dropUnit(units, Number(arg)) : [] });
  }

  /** The limit clicked becomes a field, with a button for "no limit". Enter or leaving it sets it, Escape cancels. */
  private edit(b: HTMLElement, q: Placed, item: string): void {
    const now = productLimits(this.state!, this.rules, q, undefined, true).find((l) => l.item === item)?.limit ?? null;
    const name = `Limite de ${nameOf(this.rules, item).toLowerCase()}`;
    const input = h("input", { type: "number", min: "1", step: "1", value: now === null ? "" : String(now), placeholder: "∞", attrs: { "aria-label": name, inputmode: "numeric" } });
    let over = false;
    const end = (limit: number | null | undefined) => {
      if (over) return;
      over = true;
      this.editing = false;
      this.key = "";
      if (limit !== undefined && limit !== now) this.on.act({ type: "configure", id: q.id, set: limitSet(this.rules, q, item, limit) });
    };
    const typed = () => readLimit(input.value) ?? undefined;
    const none = h("button", { type: "button", title: "Sans limite", attrs: { "aria-label": "Sans limite" }, onclick: (e: Event) => (e.stopPropagation(), end(null), this.redraw()) }, "∞");
    // the field keeps the focus, so that leaving it does not set what was typed first
    none.addEventListener("pointerdown", (e) => e.preventDefault());
    none.addEventListener("mousedown", (e) => e.preventDefault());
    const box = h("span", { class: "i2-grow-edit" }, input, none);
    input.addEventListener("keydown", (e) => {
      // the keys of the game hear nothing, and Escape does not shut the window
      e.stopPropagation();
      if (e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      end(e.key === "Enter" ? typed() : undefined);
      this.redraw();
    });
    box.addEventListener("focusout", (e) => {
      if (!box.contains((e as FocusEvent).relatedTarget as Node | null)) end(typed());
    });
    this.editing = true;
    b.replaceWith(box);
    input.focus();
    input.select();
  }

  private redraw(): void {
    this.key = "";
    if (this.state) this.render(this.state);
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
    this.reveal = !!kind;
    this.over = null;
    this.storeSettings = this.editing = false;
    const frame = this.frames.open(ID, { title: def.name, icon: picture(buildPicture(def, this.state?.age)), width: 640, height: 640, fit: true, aside: this.side(p!), onClose: () => (this.id = null, this.over = null, this.editing = false) });
    frame.body.classList.add("i2-grow");
    frame.foot.classList.add("i2-grow-foot");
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
    if (this.editing) return;
    const o = p.grow.order;
    const parts = s.placed.filter((q) => q.part?.of === p.id).sort((a, b) => g.kinds.findIndex((k) => k.id === a.part!.kind) - g.kinds.findIndex((k) => k.id === b.part!.kind));
    const key = JSON.stringify([Math.floor(s.time), o, p.grow.done, p.grow.grown.length, p.input, p.store, p.conf, p.level, p.heads, parts.map((q) => [q.build, q.conf, q.level, q.input, q.store, q.gear, q.heads, q.enough, q.stopped, q.part]), s.citizens.map((z) => [z.job, z.home]), s.inventory, s.unlocks, this.failed, this.picked, this.storeSettings]);
    if (key === this.key || frame.root.querySelector("button:active")) return;
    this.key = key;
    const units = o?.units ?? [], starting = !p.grow.grown.length;
    const v: GrowView = {
      s, rules: this.rules, say: this.say, on: this.on, p, def: def!, g, parts, units, starting,
      busy: !!units.length && (o!.since !== undefined || !!o!.asked),
      room: growRoom(g, p.grow.done, units, s.unlocks, sizeOf(def, p)),
      final: growFinal(g, p.grow.done, units),
      picked: this.picked,
      close: () => this.close(),
    };
    const top = frame.body.scrollTop;
    const rows = parts.map((q) => partRow(v, q));
    frame.body.replaceChildren(
      ...(this.failed ? [h("p", { class: "i2-grow-failed", attrs: { role: "alert" } }, this.failed)] : []),
      gauges(v),
      h("div", { class: "i2-grow-list" }, ...rows, ...addList(v), ...this.building(v)),
    );
    frame.foot.replaceChildren(...foot(v));
    frame.body.scrollTop = top;
    if (this.reveal) {
      rows.find((_, i) => parts[i].part!.kind === this.picked)?.scrollIntoView({ block: "nearest" });
      this.reveal = false;
    }
  }

  /** What is of the building itself: what a depot holds and takes, and the other lines of a normal window. */
  private building(v: GrowView): HTMLElement[] {
    const { s, p, def } = v, act = (a: Parameters<HudHandlers["act"]>[0]) => this.on.act(a), depot = def.role === "depot";
    const lines = [
      // the settings of a depot show these lines already
      ...(depot ? reserveBody(s, this.rules, this.say, p, def, this.storeSettings, act, capacityOf(def, p)) : []),
      ...(depot && this.storeSettings ? [] : buildingExtras(s, this.rules, p, act)),
      ...beastRows(s, this.rules, p, act),
    ].filter((e) => !e.classList.contains("bx-level"));
    if (!lines.length) return [];
    return [
      ...(depot ? [h("h3", {}, "Réserve ", h("button", { type: "button", class: "i2-grow-fix", dataset: { do: "settings" } }, this.storeSettings ? "Voir le contenu" : this.say("ui_settings")))] : []),
      h("div", { class: "iso-skin i2-building i2-grow-own" }, ...lines),
    ];
  }
}
