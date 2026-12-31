/// <reference lib="dom" />
/**
 * The window of a composed building (libs/engine/game/growing/growing.ts), in tabs: what it does and how it is set (its storage,
 * its workshops, its people, its research), how to improve it. In the fixed foot the queue and what is about to be
 * taken down (growFoot.ts).
 */
import { isFreeKind } from "../../../../../../libs/engine/game/growing/free.ts";
import { growRoom } from "@iso-engine/game/growing/room.ts";
import { roomContext } from "@iso-engine/game/quarters/room.ts";
import { growFinal } from "@iso-engine/game/growing/limits.ts";
import { sizeOf } from "@iso-engine/game/sites/levels.ts";
import type { Action, GameState, Placed, Rules, WorldView } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { buildPicture, picturesStamp } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frames } from "../shell/frames.ts";
import { comeBack, leave } from "../shell/memory.ts";
import type { GrowBlocks } from "../../play/growing/growBlocks.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import type { StationPlace } from "../../play/things/stationPlace.ts";
import { Delayed } from "../parts/delayed.ts";
import { cutLines, foot } from "./growFoot.ts";
import { growClick, trainsHost } from "./growActions.ts";
import { growTabs } from "./growTabs.ts";
import { LimitPopover, type PopTarget } from "../building/limitEdit.ts";
import { BLOCKED_TEXT, type GrowView } from "./growView.ts";
import { waitLine } from "../building/improve.ts";
import { monoStamp } from "../trains/shared.ts";
import type { TrainsAt } from "../trains/trainsWindow.ts";
import { postAmong, TRADE_TAB } from "./tradeTab.ts";
import { Tabs } from "../parts/tabs.ts";
import { newUi, type Ui } from "../parts/win.ts";
import { growsOf } from "@iso-engine/game/growing/lookup.ts";

const ID = "grow";

export class GrowDialog {
  id: number | null = null;
  /** The kind picked (a part clicked or its row), and the one under the pointer: its zone only is shown. */
  private picked: string | null = null;
  private over: string | null = null;
  /** The village whose card is under the pointer, in the tab of trade. */
  private village: string | null = null;
  private key = "";
  private state: GameState | null = null;
  private failed = "";
  /** What the player wants to take down; set by the page that draws the building. */
  choice: GrowChoice | null = null;
  /** The flag toward which it grows; set by the page that draws the map. */
  flag: GrowFlag | null = null;
  /** The monorail station in hand; set by the page that draws the map. */
  station: StationPlace | null = null;
  /** The window "Trains"; set by the screen. */
  openTrains: (at?: TrainsAt) => void = () => {};
  /** The camera on a tile; set by the page. */
  look: (x: number, y: number) => void = () => {};
  /** Which pieces the ground leaves no room for; set by the page that knows the ground. */
  blocks: GrowBlocks | null = null;
  /** The whole building, about to be taken down. */
  wait = new Delayed();
  private tabs = new Tabs();
  private ui: Ui = newUi();
  private pop: LimitPopover;
  /** The row picked on the map is still to be brought into sight. */
  private reveal = false;

  /** The land under the town, given by the page. */
  land?: WorldView;

  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.pop = new LimitPopover(frames.root);
    const kindAt = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] [data-kind]")?.dataset.kind ?? null;
    frames.root.addEventListener("pointerover", (e) => {
      this.over = kindAt(e);
      this.village = (e.target as HTMLElement).closest<HTMLElement>("[data-dialog=grow] [data-village]")?.dataset.village ?? null;
    });
    for (const type of ["click", "contextmenu"] as const) {
      frames.root.addEventListener(type, (e) => this.click(e as MouseEvent));
    }
  }

  private click(e: MouseEvent): void {
    const t = e.target as HTMLElement, s = this.state, p = s?.placed.find((q) => q.id === this.id);
    if (!t.closest("[data-dialog=grow]") || !s || !p?.grow) return;
    const b = t.closest<HTMLElement>("button");
    if (!b) {
      const row = e.type === "contextmenu" || t.closest("input") ? null : t.closest<HTMLElement>(".bw-row");
      if (row) {
        this.picked = this.picked === row.dataset.kind ? null : row.dataset.kind!;
        this.redraw();
      }
      return;
    }
    // the buttons of the trains say their own refusals
    if (!b.dataset.mono) this.failed = "";
    const host = { s, rules: this.rules, on: this.on, limit: (anchor: HTMLElement, id: number, item: string) => this.limit({ anchor, id, item }) };
    const done = growClick({ host, p, on: this.on, choice: this.choice, flag: this.flag }, b, e);
    if (done === "drawn") return this.redraw();
    if (done === "stale") this.key = "";
  }

  /** The small panel of one limit, of a building or (`own`) of a route. */
  private limit(of: Pick<PopTarget, "anchor" | "id" | "item" | "own">): void {
    const within = this.frames.get(ID)!.body;
    this.pop.show({ ...of, within, s: this.state!, rules: this.rules, on: this.on, redraw: () => this.redraw() });
  }

  private redraw(): void {
    this.key = "";
    if (this.state) this.render(this.state);
  }

  /** What the zones on the ground should show; null: the window is shut. */
  focus(): { id: number; kind: string | null } | null {
    return this.id === null ? null : { id: this.id, kind: this.over ?? this.picked };
  }

  /** The routes to show on the map: the trading post whose tab is open, and the village pointed at. */
  trade(): { post: number; village: string | null } | null {
    if (this.id === null || this.ui.tab !== TRADE_TAB) return null;
    const post = postAmong(this.rules, this.state?.placed.filter((q) => q.part?.of === this.id) ?? []);
    return post ? { post: post.id, village: this.village } : null;
  }

  /** The kind picked is the trading post: its tab is the one wanted. */
  private toPost(id: number, kind: string | null): void {
    const post = postAmong(this.rules, this.state?.placed.filter((q) => q.part?.of === id) ?? []);
    if (kind && post?.part!.kind === kind) this.ui.tab = TRADE_TAB, this.reveal = false;
  }

  /** The tab shown. */
  get tab(): string {
    return this.ui.tab;
  }
  shutPop(): void {
    this.pop.close();
  }

  /** `tab`: the one of the window it takes the place of. */
  open(id: number, kind: string | null = null, tab = ""): void {
    const p = this.state?.placed.find((q) => q.id === id), def = p && this.rules.builds.find((b) => b.id === p.build);
    if (!def) return;
    // already shown (its building clicked again): the tab and the place read stay
    if (this.id === id && this.frames.get(ID)) {
      this.frames.open(ID, { title: def.name, icon: "build", size: "m" });
      if (kind) this.picked = kind, this.reveal = true;
      this.toPost(id, kind);
      return this.redraw();
    }
    this.frames.close(ID);
    this.id = id;
    this.flag?.drop();
    this.choice?.open(id);
    if (this.choice) this.choice.send = (a: Action) => void this.on.act(a);
    this.blocks?.clear();
    this.key = this.failed = "";
    this.picked = kind;
    this.reveal = !!kind;
    this.over = null;
    this.ui = newUi();
    this.village = null;
    this.toPost(id, kind);
    this.tabs.reset(comeBack(def.id, id, tab));
    const frame = this.frames.open(ID, {
      title: def.name, icon: picture(buildPicture(def, this.state?.age)), size: "m", onClose: () => this.closed(),
      onLeave: () => leave(def.id, id, this.tabs.current, frame.body.scrollTop),
    });
    this.render(this.state!);
  }
  /** The tab of the monument `build`, in the quarter that has it. False: no such quarter stands. */
  openMonument(build: string): boolean {
    const s = this.state;
    if (!s) return false;
    const has = (q: Placed) => !!this.rules.builds.find((b) => b.id === q.build)?.grows?.kinds.some((k) => k.role === "monument" && k.gives?.work?.build === build);
    const part = s.placed.find((q) => q.build === build && q.part);
    const host = part ? part.part!.of : s.placed.find((q) => q.built && q.grow && has(q))?.id;
    if (host === undefined) return false;
    this.open(host);
    this.ui.tab = "recherche";
    // a monument already finished is folded there
    this.ui.open = [...this.ui.open, "monument"];
    this.redraw();
    return true;
  }
  close(): void {
    this.frames.close(ID);
  }

  /** What waits to be taken down leaves at once. */
  private closed(): void {
    this.id = null, this.over = null;
    this.pop.close();
    this.blocks?.clear();
    this.choice?.close();
    this.flag?.drop();
    this.wait.flush();
  }

  /** The order could not be grown: said in the dialog, if it is that building's. */
  refused(id: number, text: string): void {
    if (id === this.id) this.failed = text, this.key = "";
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame || this.id === null) return;
    const p = s.placed.find((q) => q.id === this.id), def = p && this.rules.builds.find((b) => b.id === p.build), g = def && growsOf(this.rules, p!);
    if (!p?.grow || !g) {
      this.wait.cancel(); // it is gone already
      return this.close();
    }
    const o = p.grow.order, ui = this.ui;
    const parts = s.placed.filter((q) => q.part?.of === p.id).sort((a, b) => g.kinds.findIndex((k) => k.id === a.part!.kind) - g.kinds.findIndex((k) => k.id === b.part!.kind));
    // while the player looks at what to take down, a click on the building chooses a piece
    const picking = ui.tab === "amelioration" && ui.mode === "down" && this.choice?.id === p.id;
    if (this.choice && this.choice.picking !== picking) this.choice.pick(picking);
    const key = JSON.stringify([Math.floor(s.time), p.rise, parts.map((q) => q.rise), o, p.grow.done, p.grow.grown.length, p.input, p.store, p.conf, p.level, p.heads, parts.map((q) => [q.build, q.conf, q.level, q.input, q.store, q.gear, q.heads, q.enough, q.stopped, q.part]), s.citizens.map((z) => [z.job, z.home, z.homeless]), s.inventory, s.unlocks, this.failed, this.picked, parts.map((q) => q.trade), ui.tab === TRADE_TAB && [s.neighbours, s.tradeRoads], p.grow.cut, p.grow.flag, this.flag?.version, this.choice?.version, this.choice?.left(), this.wait.waiting()?.left, this.blocks?.version, s.research, s.studies, s.plans, p.plan, s.choices, s.age, ui, picturesStamp(), monoStamp(s)]);
    // not under the player's hand; a `key` emptied (a click of his) is drawn at once
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    const units = o?.units ?? [], starting = !p.grow.grown.length;
    const room = growRoom(g, p.grow.done, units, s.unlocks, sizeOf(def!, p), roomContext(s, this.rules, p, this.land)), final = growFinal(g, p.grow.done, units);
    // what the player could buy is tried on the ground, off the page (again only when something changed)
    // the free ways are never drawn, but tried as the others
    this.blocks?.look(p, [...room.next, ...room.kinds.filter((k) => k.can && isFreeKind(g, k.id)).map((k) => k.id)].filter((k) => !final.has(k)));
    const v: GrowView = {
      s, land: this.land, rules: this.rules, say: this.say, on: this.on, p, def: def!, g, parts, units, starting, ui,
      room,
      final,
      blocked: new Map([...this.blocks?.why ?? []].map(([kind, why]) => [kind, BLOCKED_TEXT[why]])),
      fits: this.blocks?.fits ?? null,
      picked: this.picked,
      redraw: () => this.redraw(),
      close: () => this.close(),
    };
    const list = growTabs(v, {
      choice: this.choice, flag: this.flag, wait: this.wait,
      trains: () => trainsHost({
        station: this.station, on: this.on, look: (x, y) => this.look(x, y), trains: (at) => this.openTrains(at), close: () => this.close(),
        refused: (no) => {
          this.failed = no, this.key = "";
          if (no) this.redraw();
        },
      }),
      routeLimit: (of) => this.limit(of),
    });
    if (this.reveal) ui.tab = list.find((t) => t.body().some((e) => holds(e, this.picked!)))?.id ?? ui.tab;
    frame.root.classList.toggle("is-picking", picking);
    // the map must be in sight to choose a place on it
    frame.root.classList.toggle("is-aiming", this.flag?.waiting === p.id);
    const stuck = this.blocks?.start;
    const said = [this.failed, stuck ? `Pas encore de place pour sa cour (7 × 7 cases environ, au même niveau). ${BLOCKED_TEXT[stuck]}.` : ""];
    const failed = said.filter(Boolean).map((text) => h("p", { class: "bw-failed warn", attrs: { role: "alert" } }, text));
    this.tabs.draw(frame.body, list, ui, () => this.redraw(), failed, () => morph(frame.foot, [...waitLine(this.wait, () => this.redraw()), ...cutLines(v, this.choice), ...foot(v)]));
    this.pop.update(s);
    if (this.reveal) {
      frame.body.querySelector<HTMLElement>(`.bw-row[data-kind="${this.picked}"]`)?.scrollIntoView({ block: "nearest" });
      this.reveal = false;
    }
  }
}

const holds = (e: HTMLElement, kind: string): boolean => e.dataset?.kind === kind || [...e.children ?? []].some((c) => typeof c !== "string" && holds(c as HTMLElement, kind));
