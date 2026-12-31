/// <reference lib="dom" />
/** The window of an outpost: its route to open; once open, its exchanges, its growth and its train; the people to send there. */
import { outpostView } from "@iso-engine/game/trade/outposts.ts";
import type { OutpostView } from "@iso-engine/game/trade/types.ts";
import type { Action, GameState, Rules, Stack, Why, WorldView } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { duration, SIZES, tradeWhy } from "../../../../../../libs/web/gameUi/build/tradeText.ts";
import { sendPeopleStamp, sendPeopleTo } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { button, note, say, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import type { StationPlace } from "../../play/things/stationPlace.ts";
import { anchor, busy, morph } from "../shell/steady.ts";
import { monoStamp } from "../trains/shared.ts";
import type { TrainsAt } from "../trains/trainsWindow.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../shell/frames.ts";
import { atDoor, dealCards, type DealHost, hereButton, later, stocked, swap } from "./dealCards.ts";
import { LimitPopover } from "../building/limitEdit.ts";
import { outpostTrain, type TrainSteps } from "./outpostTrain.ts";

const ID = "outpost";
const BY = { none: "Aucun porteur", foot: "Marchands", train: "Train" };
/** What to do about what stops a route. */
const TO_DO: Record<string, string> = {
  trade_no_post: "Ajoute un comptoir à une réserve, ou échange à leur porte.",
  trade_no_worker: "Demande des marchands au comptoir.",
  trade_no_deal: "Allume un échange.",
  trade_no_wants: "Remplis la réserve ou baisse « Garder au moins ».",
  trade_full_limit: "Monte « Recevoir jusqu’à ».",
  trade_full_store: "Fais de la place en réserve.",
};

export class OutpostDialog {
  id: string | null = null;
  private state: GameState | null = null;
  private key = "";
  private from: number | null = null;
  private pop: LimitPopover;
  /** The land under the town, given by the page. */
  land?: WorldView;
  /** The monorail station in hand, and the window "Trains"; set by the screen. */
  station: () => StationPlace | null = () => null;
  openTrains: (at?: TrainsAt) => void = () => {};
  /** Shows a place of the map; set by the screen. */
  look: (x: number, y: number) => void = () => {};

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.pop = new LimitPopover(frames.root);
  }

  open(id: string): void {
    const def = this.rules.neighbours?.find((v) => v.id === id);
    if (!def) return;
    if (this.id !== id) this.frames.close(ID);
    this.id = id;
    this.key = "";
    this.from = null;
    this.frames.open(ID, { title: def.name, icon: "town", size: "m", onClose: () => (this.id = null, this.pop.close()) });
    if (this.state) this.render(this.state);
  }

  close(): void {
    this.frames.close(ID);
  }
  shutPop(): void {
    this.pop.close();
  }

  private redraw(): void {
    this.key = "";
    if (this.state) this.render(this.state);
  }

  private host(s: GameState): TrainSteps {
    return {
      s,
      rules: this.rules,
      act: (a: Action) => (this.on.act(a), this.redraw()),
      redraw: () => this.redraw(),
      limit: (of) => this.pop.show({ ...of, id: 0, within: this.frames.get(ID)!.body, s, rules: this.rules, on: this.on, redraw: () => this.redraw() }),
      from: this.from,
      pick: (id) => (this.from = id, this.redraw()),
      trains: (at) => this.openTrains(at),
      arm: (village) => {
        // the map must be in sight to choose the place
        this.close();
        this.station()?.take(0, "station", false, village);
      },
    };
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID), id = this.id;
    if (!frame || id === null) return;
    const near = s.player && [Math.floor(s.player.x), Math.floor(s.player.y)];
    const key = JSON.stringify([Math.floor(s.time), s.inventory, s.unlocks, s.tradeRoads?.[id], s.neighbours?.[id], s.placed.map((p) => p.trade), monoStamp(s), near, sendPeopleStamp({ state: s, rules: this.rules })]);
    // not under the player's hand; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    const o = outpostView(s, this.rules, id, this.land);
    if (!o) return this.close();
    frame.say(o.open ? `${SIZES[o.size - 1]} · ${BY[o.by]}` : SIZES[o.size - 1]);
    const v = this.host(s), keep = anchor(frame.body);
    // state and road, exchanges, people to send, growing
    const send = sendPeopleTo({ state: s, rules: this.rules, act: v.act, look: this.look }, id, () => this.redraw());
    const parts = o.open
      ? [this.road(v, o), title("Échanges"), ...dealCards(v, o), ...send, ...this.growth(v, o), ...outpostTrain(v, o)]
      : [...this.closed(v, o), ...send];
    morph(frame.body, [h("div", { class: "ui-stack" }, ...parts)]);
    keep();
    this.pop.update(s);
  }

  /** A price, its button, and why it sleeps: every good that lacks. */
  private paid(v: DealHost, cost: Stack[], no: Why | null, text: string, what: string, a: Action, under = ""): HTMLElement {
    const have = stocked(v);
    const lack = cost.filter((c) => have(c.id) < c.n).map((c) => `${c.n - have(c.id)} ${this.rules.items.find((i) => i.id === c.id)?.name.toLowerCase() ?? c.id}`);
    const why = !no ? "" : no.code === "not_enough" && lack.length ? `Il manque ${lack.join(", ")}` : tradeWhy(no);
    const paid = h("div", { class: "ui-stack" },
      under ? h("small", {}, under) : null,
      price(this.rules, cost, { have }),
      button({ text, kind: "go", off: why, data: { do: what, focus: what }, press: () => v.act(a) }),
      why ? h("small", { class: "bad" }, why) : null);
    const box = well(paid);
    box.dataset.part = what;
    return box;
  }

  private closed(v: DealHost, o: OutpostView): HTMLElement[] {
    return [
      title("Ouvrir la route de commerce"),
      note("Un chemin jusqu’à eux, puis des échanges réguliers."),
      this.paid(v, o.price, o.noOpen, "Ouvrir la route", "open", { type: "openRoute", id: o.id }),
      h("small", {}, atDoor(v, o) ? "Leurs échanges" : "Leurs échanges (aussi à leur porte)"),
      ...o.deals.map((d) => h("div", { class: "ui-row wrap", dataset: { part: `deal:${d.key}` } },
        swap(v, d), d.open ? null : later(d), hereButton(v, o, d))),
    ];
  }

  private road(v: DealHost, o: OutpostView): HTMLElement {
    const work = v.s.tradeRoads?.[o.id]?.work, building = !o.linked && !!work && !!v.s.roadWorks?.list.some((w) => w.id === work);
    const way = building ? "Chemin en travaux" : !o.linked ? "Pas de chemin" : `Relié · ${o.tiles} cases · ${o.by === "train" ? "train" : `aller-retour ${duration(o.seconds)}`}`;
    const why = o.linked && o.why ? o.why : null;
    const relay = !o.linked && !building
      ? button({ text: "Relancer le chemin", mini: true, off: o.noOpen && tradeWhy(o.noOpen), data: { do: "relay", focus: "relay" }, press: () => v.act({ type: "openRoute", id: o.id }) })
      : null;
    return say([h("b", { class: o.linked ? "ok" : "gold" }, way), why ? h("small", { class: "gold" }, tradeWhy(why)) : null], why ? TO_DO[why.code] ?? "" : "", { actions: [relay], data: { part: "road" } });
  }

  private growth(v: DealHost, o: OutpostView): HTMLElement[] {
    if (!o.grow) return [title("Agrandir"), note(o.most < 3 ? "Pas de place pour grandir davantage." : "Taille maximale.")];
    const next = o.size + 1;
    const brings = ["plus par voyage", o.deals.some((d) => d.size === next) && "nouvel échange", next === 2 && !!this.rules.settings.mono && "gare de train"].filter(Boolean).join(", ");
    return [title("Agrandir"), this.paid(v, o.grow.price, o.grow.why, `Agrandir : ${SIZES[next - 1]}`, "grow", { type: "growOutpost", id: o.id }, `Apporte : ${brings}.`)];
  }
}
