/// <reference lib="dom" />
/**
 * The window of the capsule's orders (key O) and the small button that opens it. It lists the orders, shows the pace
 * of the one taken, then the three plans of a fulfilled one. It only reads the state and asks for actions.
 */
import { keyName } from "./settings.ts";
import { h } from "../../../../libs/web/dom.ts";
import { offeredPlans, openOrders } from "@iso-engine/game/objectives.ts";
import { nameOf, orderOf, unlockOf } from "@iso-engine/game/rules.ts";
import { perMinute } from "@iso-engine/game/stats.ts";
import type { Action, GameState, OrderDef, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";

export interface OrdersDeps {
  rules(): Rules | null;
  state(): GameState | null;
  /** Does an action; returns the refusal to show, or "". */
  act(a: Action): string;
}

export class OrdersUi {
  readonly win = h("div", { class: "zm-orders zm-modal-layer", hidden: true });
  readonly mini = h("button", { type: "button", class: "zo-mini", hidden: true });
  private body = h("div", { class: "zo-body" });
  private note = h("div", { class: "zr-note" });
  private sign = "";
  /** The offer already put in front of the player: it opens by itself only once. */
  private shown = "";

  constructor(host: HTMLElement, private d: OrdersDeps) {
    const close = h("button", { type: "button", class: "zr-x", dataset: { close: "1" }, attrs: { "aria-label": "Fermer" } }, "✕");
    this.win.append(h("section", { class: "zm-panel zo-panel", attrs: { role: "dialog", "aria-label": "Commandes de la capsule" } },
      h("header", { class: "zr-head" }, h("h2", {}, "Commandes de la capsule"), h("u", {}), close), this.body, this.note));
    this.win.addEventListener("click", (e) => this.click(e.target as HTMLElement));
    this.mini.addEventListener("click", () => this.open());
    host.append(this.win, this.mini);
  }

  get isOpen(): boolean {
    return !this.win.hidden;
  }

  open(): void {
    if (!this.d.rules() || !this.d.state()) return;
    this.win.hidden = false;
    this.note.textContent = "";
    this.sign = "";
    this.update();
  }

  close(): void {
    this.win.hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private click(t: HTMLElement): void {
    if (t.closest("[data-close]")) return this.close();
    const b = t.closest<HTMLElement>("button");
    if (!b) return;
    const { take, drop, plan, refuse } = b.dataset;
    const a: Action | null = take ? { type: "takeOrder", order: take } : drop ? { type: "dropOrder" } : plan ? { type: "choosePlan", plan } : refuse ? { type: "refusePlans" } : null;
    if (!a) return;
    this.note.textContent = this.d.act(a);
    this.note.className = this.note.textContent ? "zr-note bad" : "zr-note";
    if (!this.note.textContent && (plan || refuse)) return this.close();
    this.sign = "";
    this.update();
  }

  /** Once per frame. `free`: nothing else is on the screen, a new offer may open the window. */
  update(free = false): void {
    const rules = this.d.rules(), s = this.d.state();
    const offer = rules && s ? offeredPlans(s, rules) : [];
    const open = rules && s ? openOrders(s, rules) : [];
    const o = rules && s?.order ? orderOf(rules, s.order.id) : undefined;
    const rate = o && rules && s ? Math.round(perMinute(s, rules, o.item, "in", "building") * 10) / 10 : 0;
    const held = o ? Math.floor(s!.order!.held) : 0;
    const key = offer.join();
    if (free && key && key !== this.shown) {
      this.shown = key;
      this.open();
    }
    const mini = key ? "Choisis un plan" : o ? `${rate} / ${o.perMin} · ${held} s` : open.length ? "La capsule demande" : "";
    if (this.mini.dataset.text !== mini) {
      this.mini.dataset.text = mini;
      this.mini.hidden = !mini;
      this.mini.textContent = `${mini} (${keyName("commandes")})`;
    }
    if (!this.isOpen || !rules || !s) return;
    const sign = JSON.stringify([key, o?.id, open.map((x) => x.id)]);
    // the buttons are made only when the screen changes (a button made again would lose a click)
    if (sign === this.sign) return this.live(o, rules, rate, held);
    this.sign = sign;
    const icon = (id: string) => h("i", { class: "zr-pic", style: { "background-image": `url(${iconUrl(id)})` } });
    if (offer.length) {
      this.body.replaceChildren(
        h("p", { class: "zo-lead" }, "Commande réussie. Choisis un plan à garder."),
        h("div", { class: "zo-cards" }, ...offer.map((id) => {
          const u = unlockOf(rules, id)!;
          return h("article", { class: "zo-card" }, icon(id), h("b", {}, u.name), h("p", {}, u.text), h("button", { type: "button", class: "zm-btn", dataset: { plan: id } }, "Choisir"));
        })),
        h("p", { class: "zm-dimtext" }, "Un plan non pris se débloquera plus tard par la recherche."),
        h("button", { type: "button", class: "zm-btn zo-refuse", dataset: { refuse: "1" } }, "Aucun plan (défi)"),
      );
      return;
    }
    if (o) {
      this.body.replaceChildren(h("div", { class: "zo-row" }, icon(o.item), h("div", {},
        h("b", {}, o.text),
        h("span", { class: "zo-rate" }),
        h("span", { class: "zm-bar big" }, h("i", {})),
        h("span", { class: "zo-held" }),
      ), h("button", { type: "button", class: "zm-btn ghost", dataset: { drop: "1" } }, "Abandonner")));
      return this.live(o, rules, rate, held);
    }
    this.body.replaceChildren(...(open.length
      ? open.map((x) => h("div", { class: "zo-row" }, icon(x.item), h("div", {}, h("b", {}, x.text)), h("button", { type: "button", class: "zm-btn", dataset: { take: x.id } }, "Prendre")))
      : [h("p", { class: "zm-dimtext" }, "La capsule ne demande rien pour le moment.")]));
  }

  /** What moves all the time on the order taken: the pace, the bar and the time held. */
  private live(o: OrderDef | undefined, rules: Rules, rate: number, held: number): void {
    const line = this.body.querySelector<HTMLElement>(".zo-rate");
    if (!o || !line) return;
    const lost = rate < o.perMin;
    line.className = `zo-rate ${lost ? "bad" : "ok"}`;
    line.textContent = `${nameOf(rules, o.item)} : ${rate} / ${o.perMin} par minute`;
    this.body.querySelector<HTMLElement>(".zm-bar i")!.style.width = `${Math.min(100, (held / o.seconds) * 100)}%`;
    this.body.querySelector<HTMLElement>(".zo-held")!.textContent = lost ? `Débit trop bas : le temps repart de zéro (${o.seconds} s à tenir).` : `Temps tenu : ${held} s sur ${o.seconds}.`;
  }
}
