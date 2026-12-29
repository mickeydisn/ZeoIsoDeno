/// <reference lib="dom" />
/**
 * The window "Trains": on top the plan of the whole network, under it three tabs (the trains, the lines, the depots).
 * The plan moves by itself, twice a second at most; the tabs are drawn again only when something they say changed.
 */
import type { MonoOp } from "../../../../../../libs/engine/game/mono/types.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { busy, clock } from "../shell/steady.ts";
import type { Frames } from "../windows/frames.ts";
import type { StationPlace } from "../../play/stationPlace.ts";
import { monoDepotsTab } from "./monoDepotsTab.ts";
import { monoLinesTab } from "./monoLinesTab.ts";
import { planView } from "./monoPlan.ts";
import { drawPlan } from "./monoPlanView.ts";
import { isStuck, lookAt, monoOf, monoSend, monoStamp, type MonoView } from "./monoShared.ts";
import { monoTrainsTab } from "./monoTrainsTab.ts";
import { note } from "./squares.ts";
import { Tabs } from "./tabs.ts";
import { newUi } from "./win.ts";

const ID = "trains";
/** The plan is drawn again at most this often (ms). */
const PLAN_EVERY = 500;

export interface TrainsAt {
  train?: number;
  depot?: number;
  line?: number;
}

const newView = (): MonoView["ui"] => ({ ...newUi(), tab: "trains", line: null, depot: null, to: null });

export class MonoWindow {
  private state: GameState | null = null;
  private ui = newView();
  private tabs = new Tabs();
  private plan = h("div", { class: "i2-mono-map" });
  private rest = h("div", { class: "i2-mono-tabs" });
  private key = "";
  private planKey = "";
  private planAt = -Infinity;
  private failed = "";

  constructor(
    private frames: Frames,
    private rules: Rules,
    private on: HudHandlers,
    private station: () => StationPlace | null,
    private look: (x: number, y: number) => void,
  ) {}

  open(at: TrainsAt = {}): void {
    if (!this.frames.get(ID)) {
      this.ui = newView();
      this.tabs.reset();
      this.plan = h("div", { class: "i2-mono-map" });
      this.rest = h("div", { class: "i2-mono-tabs" });
      this.key = this.planKey = this.failed = "";
      this.planAt = -Infinity;
    }
    const frame = this.frames.open(ID, { title: "Trains", icon: "train", width: 700, height: 720 });
    if (!frame.body.classList.contains("i2-mono-win")) {
      frame.body.classList.add("i2-win");
      frame.body.classList.add("i2-mono-win");
      frame.body.replaceChildren(this.plan, this.rest);
    }
    const ui = this.ui;
    if (at.train !== undefined) ui.tab = "trains", ui.train = at.train;
    if (at.depot !== undefined) ui.tab = "depots", ui.depot = at.depot;
    if (at.line !== undefined) ui.tab = "lines", ui.line = at.line;
    this.redraw();
  }

  close(): void {
    this.frames.close(ID);
  }

  /** At once: the player changed what he looks at. */
  private redraw(): void {
    this.key = "";
    this.planAt = -Infinity;
    if (this.state) this.render(this.state);
  }

  private view(s: GameState): MonoView {
    return {
      s,
      rules: this.rules,
      ui: this.ui,
      host: {
        send: (op: MonoOp) => {
          this.failed = monoSend(this.station(), this.on, op);
          this.key = "";
          this.planAt = -Infinity;
          if (this.failed) this.redraw();
          return !this.failed;
        },
        look: this.look,
      },
      redraw: () => (this.failed = "", this.redraw()),
    };
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame) return;
    const v = this.view(s);
    this.drawMap(v);
    const ui = this.ui, key = JSON.stringify([monoStamp(s), s.inventory, s.unlocks, ui, this.failed]);
    // not under the player's hand, nor while he types; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root), focus = globalThis.document?.activeElement as HTMLElement | null | undefined;
    const typing = focus?.tagName === "INPUT" && this.rest.contains(focus);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && (held || typing)) return;
    this.key = key;
    const stuck = monoOf(s).trains.filter(isStuck).length;
    const said = this.failed ? [h("p", { class: "i2-grow-failed", attrs: { role: "alert" } }, this.failed)] : [];
    this.tabs.draw(this.rest, [
      { id: "trains", label: stuck ? `Trains (${stuck})` : "Trains", body: () => monoTrainsTab(v) },
      { id: "lines", label: "Lignes", body: () => monoLinesTab(v) },
      { id: "depots", label: "Dépôts", body: () => monoDepotsTab(v) },
    ], ui, () => v.redraw(), said);
  }

  private drawMap(v: MonoView): void {
    const now = clock.now(), held = busy(this.plan);
    if (now - this.planAt < PLAN_EVERY || this.planKey && this.planAt !== -Infinity && held) return;
    this.planAt = now;
    const m = monoOf(v.s), ui = this.ui;
    const p = planView(m, { train: ui.train, line: ui.tab === "lines" ? ui.line : null });
    const key = JSON.stringify(p);
    if (key === this.planKey) return;
    this.planKey = key;
    if (!p.sections.length && !p.places.length) return void this.plan.replaceChildren(note("Pas encore de voie."));
    this.plan.replaceChildren(drawPlan(p, {
      train: (id) => (ui.tab = "trains", ui.train = id, v.redraw()),
      place: (id) => {
        const st = m.stations.find((x) => x.id === id);
        if (!st) return;
        lookAt(v.host, st);
        if (st.kind === "depot") ui.tab = "depots", ui.depot = id, v.redraw();
      },
    }));
  }
}
