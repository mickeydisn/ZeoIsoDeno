/// <reference lib="dom" />
/**
 * The window of the trains, the map in sight beside it. One view at a time (monoViews.ts). It is put into place with `morph`: what changes is written, nothing moves under the player's hand.
 */
import { stationRoute } from "../../../../../../libs/engine/game/mono/route.ts";
import type { MonoOp } from "../../../../../../libs/engine/game/mono/types.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { plural } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { busy, clock, morph } from "../shell/steady.ts";
import type { Frames } from "../windows/frames.ts";
import type { StationPlace } from "../../play/things/stationPlace.ts";
import type { TrainsShown } from "../types.ts";
import { depotView } from "./depotView.ts";
import { lineView } from "./lineView.ts";
import { firstGoods, newLine } from "./newLine.ts";
import { stationView } from "./stationView.ts";
import { trainView } from "./trainViews.ts";
import { newPanelUi, type Page, type Panel, type PanelUi, stationAt } from "./panel.ts";
import { monoOf, monoSend } from "./shared.ts";

/** The figures are read again at most this often (ms). */
const EVERY = 300;

/** What the panel opens on; nothing: the depot. */
export interface TrainsAt {
  train?: number;
  depot?: number;
  line?: number;
  station?: number;
}

const ID = "trains";

export class MonoWindow {
  private state: GameState | null = null;
  private ui = newPanelUi();
  private at = -Infinity;
  private failed = "";

  constructor(private frames: Frames, private rules: Rules, private on: HudHandlers, private station: () => StationPlace | null, private look: (x: number, y: number) => void) {}

  get isOpen(): boolean {
    return this.frames.has(ID);
  }

  open(at: TrainsAt = {}): void {
    this.ui = newPanelUi();
    this.failed = "";
    const ui = this.ui;
    if (at.train !== undefined) ui.view = "train", ui.train = at.train;
    else if (at.line !== undefined) ui.view = "line", ui.line = at.line;
    else if (at.station !== undefined) {
      const st = this.state && stationAt(monoOf(this.state), at.station);
      ui.view = "station", ui.station = st?.with ?? at.station;
    } else if (at.depot !== undefined) ui.depot = at.depot, ui.tab = "depots";
    this.frames.open(ID, { title: "Trains", icon: "train", size: "s" });
    this.draw();
  }

  close(): void {
    this.frames.close(ID);
  }

  /** What the map should show of it; null: it is shut. */
  shown(): TrainsShown | null {
    if (!this.isOpen) return null;
    const ui = this.ui, made = ui.view === "new";
    const train = ui.view === "train" ? ui.train : null;
    const line = ui.view === "line" ? ui.line : train === null || !this.state ? null : monoOf(this.state).trains.find((t) => t.id === train)?.line ?? null;
    return { line, train, from: made ? ui.from : null, to: made ? ui.to : null, picking: made && (ui.from === null || ui.to === null) };
  }

  /** A click on a station of the map, while a line is made: its start, then its end. */
  pickStation(id: number): boolean {
    const s = this.state;
    if (!this.isOpen || this.ui.view !== "new" || !s) return false;
    const m = monoOf(s), hit = stationAt(m, id), st = hit && stationAt(m, hit.with ?? hit.id), from = stationAt(m, this.ui.from);
    if (!st || st.kind === "depot" || st.id === from?.id) return true;
    this.failed = "";
    if (!from) this.ui.from = st.id;
    else if (stationRoute(m, from.id, st.id)) this.ui.to = st.id, this.ui.take = firstGoods(this.panel(s), from.id);
    else this.failed = `Pas de voie jusqu'à ${st.name}. Pose d'abord les rails.`;
    this.draw();
    return true;
  }

  render(s: GameState): void {
    this.state = s;
    const root = this.frames.get(ID)?.root;
    if (!root || clock.now() - this.at < EVERY) return;
    // not under the player's hand, nor while he types
    const focus = globalThis.document?.activeElement as HTMLElement | null | undefined;
    const typing = focus?.tagName === "INPUT" && root.contains(focus);
    if (busy(root) || typing || root.querySelector("button:active")) return;
    this.draw();
  }

  private panel(s: GameState): Panel {
    return {
      s,
      rules: this.rules,
      ui: this.ui,
      send: (op: MonoOp) => {
        this.failed = monoSend(this.station(), this.on, op);
        // drawn at once if refused, else as soon as the state says what became of it
        if (this.failed) this.draw();
        else this.at = -Infinity;
        return !this.failed;
      },
      look: this.look,
      set: (next: Partial<PanelUi>) => {
        Object.assign(this.ui, next);
        this.failed = "";
        this.draw();
      },
    };
  }

  private draw(): void {
    const s = this.state, frame = this.frames.get(ID);
    if (!s || !frame) return;
    busy(frame.root);
    this.at = clock.now();
    const page = viewOf(this.panel(s)), ui = this.ui, m = monoOf(s);
    const view = `${ui.view}-${ui.line}-${ui.train}-${ui.station}-${ui.tab}-${ui.view === "new" ? `${ui.from}-${ui.to}` : ""}`;
    frame.say(`${plural(m.trains.length, "train")}, ${plural(m.lines.length, "trajet")}`);
    frame.note.textContent = this.failed;
    // a new element for another view: it starts at its top
    const body = h("div", { class: "ui-stack", dataset: { part: view } }, ...page.body.filter((e): e is HTMLElement => !!e));
    morph(frame.body, page.tabs ? [page.tabs, body] : [body]);
    morph(frame.foot, page.foot ?? []);
  }
}

/** The view asked; what it was about is gone: the first one. */
function viewOf(v: Panel): Page {
  const m = monoOf(v.s), ui = v.ui;
  if (ui.view === "new") return newLine(v);
  const l = ui.view === "line" && m.lines.find((x) => x.id === ui.line);
  if (l) return lineView(v, l);
  const st = ui.view === "station" && stationAt(m, ui.station);
  if (st) return stationView(v, st);
  const t = ui.view === "train" && m.trains.find((x) => x.id === ui.train);
  return t ? trainView(v, t) : depotView(v);
}
