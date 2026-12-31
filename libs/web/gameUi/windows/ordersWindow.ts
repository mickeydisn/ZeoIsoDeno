/// <reference lib="dom" />
/**
 * The window of the capsule's demands (key O) and the small button that opens it. It lists them, shows the pace
 * of the one taken, then the three plans of a fulfilled one. It only reads the state and asks for actions.
 */
import { keyName } from "../games/settings.ts";
import { h } from "../../dom.ts";
import { offeredPlans, openOrders } from "@iso-engine/game/goals/objectives.ts";
import { nameOf, orderOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";
import { perMinute } from "@iso-engine/game/goods/stats.ts";
import type { Action, GameState, OrderDef, Rules } from "@iso-engine/game/types.ts";
import { itemPicture } from "../kit/goods.ts";
import { pixelText } from "../kit/pixelText.ts";
import { bar, bareButton, button, closeButton, note, say } from "../kit/pieces.ts";
import { tile, tiles } from "../kit/tile.ts";

export interface OrdersDeps {
  rules(): Rules | null;
  state(): GameState | null;
  /** Does an action; returns the refusal to show, or "". */
  act(a: Action): string;
}

export class OrdersUi {
  readonly win = h("div", { class: "orders ui", hidden: true });
  readonly mini = bareButton({ class: "orders-mini ui ui-box", hidden: true });
  private body = h("div", { class: "win-body ui-scroll ui-stack" });
  private note = h("p", { class: "bad", attrs: { role: "status" } });
  private sign = "";
  /** The offer already put in front of the player: it opens by itself only once. */
  private shown = "";

  constructor(host: HTMLElement, private d: OrdersDeps) {
    this.win.append(h("section", { class: "orders-box ui-box", attrs: { role: "dialog", "aria-label": "Demandes de la capsule" } },
      h("header", { class: "ui-head" }, pixelText("Demandes de la capsule"), h("span", { class: "said" }), closeButton(() => this.close())), this.body, this.note));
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
    const b = t.closest<HTMLElement>("button");
    if (!b) return;
    const { take, drop, plan, refuse } = b.dataset;
    const a: Action | null = take ? { type: "takeOrder", order: take } : drop ? { type: "dropOrder" } : plan ? { type: "choosePlan", plan } : refuse ? { type: "refusePlans" } : null;
    if (!a) return;
    this.note.textContent = this.d.act(a);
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
    const order = (id: string, text: string, under: HTMLElement[], action: HTMLElement) =>
      say([h("b", {}, text), ...under], "", { picture: itemPicture(id), actions: [action] });
    if (offer.length) {
      this.body.replaceChildren(
        note("Demande réussie. Choisis un plan à garder.", "gold"),
        tiles(offer.map((id) => {
          const u = unlockOf(rules, id)!;
          return tile({ name: u.name, picture: itemPicture(id), note: u.text, shape: "big", data: { plan: id } });
        })),
        note("Un plan non pris se débloquera plus tard par la recherche."),
        button({ text: "Aucun plan (défi)", data: { refuse: "1" } }),
      );
      return;
    }
    // what is won, said before taking
    const gain = note("Réussis et garde un plan.", "gold");
    if (o) {
      this.body.replaceChildren(gain, order(o.item, o.text, [h("span", { class: "orders-rate" }), h("span", { class: "orders-bar" }, bar(0, o.text)), h("small", { class: "orders-held" })],
        button({ text: "Abandonner", kind: "no", data: { drop: "1" } })));
      return this.live(o, rules, rate, held);
    }
    this.body.replaceChildren(...(open.length
      ? [gain, ...open.map((x) => order(x.item, x.text, [], button({ text: "Prendre", kind: "go", data: { take: x.id } })))]
      : [note("La capsule ne demande rien pour le moment.")]));
  }

  /** What moves all the time on the order taken: the pace, the bar and the time held. */
  private live(o: OrderDef | undefined, rules: Rules, rate: number, held: number): void {
    const line = this.body.querySelector<HTMLElement>(".orders-rate");
    if (!o || !line) return;
    const lost = rate < o.perMin;
    line.className = `orders-rate ${lost ? "bad" : "ok"}`;
    line.textContent = `${nameOf(rules, o.item)} : ${rate} / ${o.perMin} par minute`;
    this.body.querySelector<HTMLElement>(".orders-bar i")!.style.width = `${Math.min(100, (held / o.seconds) * 100)}%`;
    this.body.querySelector<HTMLElement>(".orders-held")!.textContent = lost ? `Débit trop bas : le temps repart de zéro (${o.seconds} s à tenir).` : `Temps tenu : ${held} s sur ${o.seconds}.`;
  }
}
