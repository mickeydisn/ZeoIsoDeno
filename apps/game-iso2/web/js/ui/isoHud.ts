/// <reference lib="dom" />
/**
 * The screen of a game in Iso game 2: head tabs, bottom strip, floating settings, cards of information, dialogs.
 * The play controller speaks to it by `HudFace` (libs/web/gameUi/play). It only shows what it is given and calls back what the player asks. What only this screen can ask comes by `shell` (types.ts).
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { GameState, Rules, WorldView } from "@iso-engine/game/types.ts";
import { stockOf } from "@iso-engine/game/roads/roads.ts";
import type { HudFace, HudHandlers, Tip } from "../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { PinnedGoal } from "../../../../../libs/web/gameUi/windows/pinned.ts";
import { keyName } from "../../../../../libs/web/gameUi/games/settings.ts";
import { mapOpen } from "../../../../../libs/web/gameUi/map/mapWindow.ts";
import { turns } from "../../../../../libs/web/gameUi/play/screen/turns.ts";
import type { WindowDef } from "../../../../../libs/web/gameUi/dock/windows.ts";
import type { TownWindow } from "./town/townWindow.ts";
import type { BagDialog } from "./bag/bagDialog.ts";
import type { BuildingDialog } from "./building/buildingDialog.ts";
import type { GrowDialog } from "./quarter/growDialog.ts";
import type { OutpostDialog } from "./outpost/outpostDialog.ts";
import type { ChoiceWindow } from "./story/choiceWindow.ts";
import type { MonoWindow } from "./trains/trainsWindow.ts";
import type { GrowBlocks } from "../play/growing/growBlocks.ts";
import type { GrowChoice } from "../play/growing/growChoice.ts";
import type { GrowFlag } from "../../../../../iso-game/page/growFlag.ts";
import type { StationPlace } from "../play/things/stationPlace.ts";
import { usePictures } from "../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { CraftQueue } from "./hud/craftQueue.ts";
import { DayCard } from "./hud/dayCard.ts";
import { DayWindow } from "./hud/dayView.ts";
import { PeopleCard } from "./hud/peopleCard.ts";
import { StockCard } from "./hud/stockCard.ts";
import { AimCard, Messages } from "./hud/messages.ts";
import { type ColumnSources, LeftColumn } from "./hud/leftColumn.ts";
import { icon, type IconName, picture } from "../../../../../libs/web/gameUi/kit/icons.ts";
import { button } from "../../../../../libs/web/gameUi/kit/pieces.ts";
import { HandParams } from "./shell/params.ts";
import { Strip, type StripDef } from "./shell/strip.ts";
import { openTabs, TAB_DEFS, Tabs } from "./shell/tabs.ts";
import { HudActions } from "./actions.ts";
import { makeDialogs } from "./dialogs.ts";
import { BuildStrip } from "./strips/buildStrip.ts";
import { groundStrip, pathStrip } from "./strips/toolStrips.ts";
import { monoStrip } from "./strips/monoStrip.ts";
import type { Say, ShellHost, StripView, TrainsShown } from "./types.ts";
import { Frames } from "./shell/frames.ts";
import { PHONE } from "./shell/place.ts";
import type { PerfSample } from "../play/speed/perfSpikes.ts";
import type { IsoWindows } from "./shell/isoWindows.ts";
import { emit, listen } from "../../../../../libs/web/gameUi/events.ts";

/** Where the pieces the controller adds to `root` go: in a column, so that nothing covers anything. */
const COLUMN: Record<string, "left" | "right" | "top" | "todo"> = { "outing": "todo", "rank-banner": "top", "minimap": "right" };
/** The alerts and the slow panels are read again this often (seconds). */
const SLOW = 0.25;
const CHEER_MS = 2500;
/** Px between the bars and the windows. */
const GAP = 12;
/** Px round a window on a phone: its edge and its shadow stay on the screen. */
const EDGE = 4;
/** From this width of the page, the windows keep clear of the left column. */
const WIDE = 1280;

export class IsoHud extends HudActions implements HudFace {
  readonly root = h("div", { class: "hud ui", hidden: true });
  private people = new PeopleCard(() => this.openTown("habitants"));
  readonly day = new DayCard(this.people.root);
  readonly frames = new Frames(() => this.room());
  private dayWindow = new DayWindow(this.frames);
  /** Set by the page: what the strips can ask besides the handlers. */
  shell: ShellHost = {};
  private top = h("div", { class: "hud-top" });
  private left = h("div", { class: "hud-left" });
  private right = h("div", { class: "hud-right" });
  private bottom = h("div", { class: "hud-bottom" });
  private prompt_ = h("div", { class: "prompt ui-box", hidden: true });
  /** The land under the town: a mine is offered only where it has its deposit. */
  set land(view: WorldView) {
    this.grow.land = this.outpost.land = view;
  }
  readonly tabs: Tabs;
  private strip = new Strip(() => this.nav.closeTab());
  private strips: Record<string, StripDef>;
  private params = new HandParams(() => this.shell);
  private messages: Messages;
  private aim = new AimCard();
  private queue: CraftQueue;
  private column: LeftColumn;
  private stock = new StockCard((item) => (this.openTown("production"), this.town.pickGood(item)));
  readonly bag: BagDialog;
  readonly building: BuildingDialog;
  readonly grow: GrowDialog;
  private choices: ChoiceWindow;
  readonly outpost: OutpostDialog;
  readonly trains: MonoWindow;
  readonly town: TownWindow;
  private pinned = new PinnedGoal();
  windows: IsoWindows | null = null;
  private journalButton = this.side("quest", "quest", "Journal", "journal", () => this.toggleJournal());
  /** The journal on its finds. */
  private civButton = button({ text: "Livre", icon: "book", mini: true, data: { lead: "civ" }, key: keyName("livre"), press: () => emit("zeoiso-book") });
  state: GameState | null = null;
  private lastT = performance.now();
  private slowT = SLOW;

  constructor(host: HTMLElement, readonly rules: Rules, readonly say: Say, readonly on: HudHandlers) {
    super();
    usePictures(() => this.state?.age ?? 1);
    this.messages = new Messages(rules, say);
    ({ bag: this.bag, building: this.building, grow: this.grow, choices: this.choices, trains: this.trains, outpost: this.outpost, town: this.town } = makeDialogs(this, this.pinned));
    this.day.asks = { explain: (d) => this.dayWindow.toggle(d), need: () => this.openTown("habitants") };
    this.queue = new CraftQueue(rules, (i) => on.cancel(i));
    this.column = new LeftColumn(say, { goTo: (id) => on.goTo(id), send: (ids) => this.sendPeople(ids), decline: (n) => on.act({ type: "declineVisit", n }), all: () => this.openTown("apercu"), give: (give) => void on.act({ type: "city", give }), mayor: { act: (a) => on.act(a), look: (x, y) => this.shell?.look?.(x, y), goes: () => this.shell?.mayorGoes?.() ?? false } });
    this.tabs = new Tabs(TAB_DEFS, (id) => this.toggleTab(id));
    this.strips = { build: new BuildStrip(), path: pathStrip, mono: monoStrip, ground: groundStrip };
    this.frames.changed = (id, open) => {
      this.nav.shown(id, open);
      // (one that takes the place of another keeps the view as it is)
      if (!open) queueMicrotask(() => ["building", "grow", "outpost"].some((w) => this.frames.has(w)) || this.shell.windowClosed?.());
    };
    this.frames.snapshot = (id) => this.reopener(id);
    listen("zeoiso-research-shown", (on) => this.nav.shown("research", !!on));
    this.top.append(this.tabs.root, this.messages.message);
    this.column.foot.append(this.journalButton, this.civButton);
    this.left.append(...this.column.blocks, this.pinned.root);
    this.right.append(this.day.root, this.stock.root);
    this.bottom.append(this.messages.gains, this.queue.root, this.prompt_, this.params.root, this.strip.root);
    this.root.append(this.left, this.right, this.top, this.bottom, this.frames.root, this.aim.tip, this.aim.hold);
    host.append(this.root);
    // the dialogs follow the room the bars leave
    new ResizeObserver(() => (this.frames.fit(), this.tellLow())).observe(this.bottom);
    globalThis.addEventListener("resize", () => this.tellLow());
    // the page clicks the ground: not through a card
    for (const type of ["pointerdown", "mousedown", "wheel"]) for (const el of [this.top, this.left, this.right, this.bottom]) el.addEventListener(type, (e) => e.target !== el && e.stopPropagation());
  }

  /** The figures of the last second, for the first line of the left column. */
  perf(sample: PerfSample, detail: string[]): void { this.column.perf.hear(sample, detail); }
  /** The page hands over the cards this screen draws itself, in its left column. */
  takeCards(from: ColumnSources): void { this.column.take(from); }

  /** How high the bars of the bottom are: the columns that stand over them end there. */
  private tellLow(): void {
    document.documentElement.style.setProperty("--bottom-h", `${Math.round(this.bottom.getBoundingClientRect().height)}px`);
  }

  /** The boxes of the bars and the cards shown, and of the button of the page: no mark over them. */
  cards(): { x: number; y: number; w: number; h: number }[] {
    const all = [this.top, this.left, this.right, this.bottom].flatMap((bar) => [...bar.children]);
    return [...all, ...document.querySelectorAll(".sky, .win")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
  }

  /** The windows of the later systems: their tabs and buttons come with them. */
  useWindows(windows: IsoWindows): void { this.windows = windows; }
  /** The windows of the page, and the town's. */
  windowDefs(defs: WindowDef[]): WindowDef[] { return [...defs, this.town.def]; }

  /** The room of the windows: under the tabs, at the left of the day, over the bar when it is open. A phone: the whole screen. */
  private room(): { x: number; y: number; w: number; h: number; clear?: number; phone?: boolean } {
    if (globalThis.matchMedia?.(PHONE).matches) {
      // the trains are picked on their bar: it stays under their panel
      const end = this.frames.has("trains") ? this.bottom.getBoundingClientRect().top - GAP : innerHeight - EDGE;
      return { x: EDGE, y: EDGE, w: innerWidth - 2 * EDGE, h: Math.round(end) - EDGE, phone: true };
    }
    const right = this.right.getBoundingClientRect(), x = Math.round(this.left.getBoundingClientRect().left), y = Math.round(this.tabs.root.getBoundingClientRect().bottom) + GAP;
    const edge = right.width && right.left > innerWidth / 2 ? right.left - GAP : innerWidth - x, low = this.nav.state.bar ? this.bottom.getBoundingClientRect().top - GAP : innerHeight - GAP;
    // on a wide screen a new window leaves the left column (objective, alerts) in sight
    const clear = innerWidth >= WIDE ? Math.round(this.left.getBoundingClientRect().right) + GAP : undefined;
    return { x, y, w: Math.max(0, Math.round(edge) - x), h: Math.max(120, Math.round(low) - y), clear };
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) this.trains.close(), this.closeTop();
  }

  /** A button of the left column, under "À faire". */
  private side(lead: string, name: IconName, label: string, action: string, press: () => void): HTMLButtonElement {
    return button({ text: label, icon: name, key: keyName(action), wide: true, data: { lead }, press });
  }

  private view(s: GameState): StripView {
    return { s, rules: this.rules, say: this.say, on: this.on, shell: this.shell, tool: this.nav.state.tool, trains: {
      open: this.trains.isOpen,
      openPanel: () => this.openTrains(),
      fold: () => this.trains.close(),
    }, message: (text) => this.message(text, "bad"), makeTool: () => (this.bag.open("tools"), this.frames.unfold("bag")) };
  }

  /** The bar at the bottom (null: none). */
  protected drawBar(id: string | null): void {
    this.strip.show(id ? this.strips[id] : null);
    if (this.state) this.strip.render(this.view(this.state));
  }

  protected lightTab(id: string | null): void {
    this.tabs.light(id);
    this.journalButton.classList.toggle("on", this.frames.has("journal"));
  }

  // ---------- what the quarters and the trains show on the map ----------

  set growChoice(choice: GrowChoice) { this.grow.choice = choice; }
  set growStation(station: StationPlace) { this.grow.station = station; }
  set growFlag(flag: GrowFlag) { this.grow.flag = flag; }
  set growBlocks(blocks: GrowBlocks) { this.grow.blocks = blocks; }
  /** Units could not be taken down. */
  cutRefused(id: number, code: string, vars: Record<string, string | number> = {}): void {
    const text = this.say(code, vars);
    this.grow.refused(id, text);
    this.message(text, "bad");
  }
  growFocus(): { id: number; kind: string | null } | null { return this.grow.focus(); }
  /** The routes of trade to show on the map. */
  tradeFocus(): { post: number; village: string | null } | null { return this.grow.trade(); }
  /** What the map draws of the trains; null: nothing. */
  trainsShown(): TrainsShown | null {
    if (this.root.hidden) return null;
    return this.trains.shown();
  }
  /** A click on a station of the map. True: a line being made took it. */
  pickStation(id: number): boolean { return this.trains.pickStation(id); }
  /** A quest done is said two seconds in the middle of the screen. */
  celebrate(text: string, title = "Quête réussie", pictures: string[] = []): void {
    const cheer = h("div", { class: "cheer ui-box ui-row" }, icon("quest"), h("div", {}, h("small", {}, title), h("b", {}, text)), ...pictures.map((url) => picture(url)));
    this.root.append(cheer);
    setTimeout(() => cheer.remove(), CHEER_MS);
  }

  /** A growing building could not take its order, or only a part of it (`units`: what found no room). */
  growRefused(id: number, units?: { kind: string; n: number }[]): void {
    const build = this.state?.placed.find((p) => p.id === id)?.build, kinds = this.rules.builds.find((b) => b.id === build)?.grows?.kinds;
    const text = units?.length
      ? `Pas de place pour ${units.map((u) => `${u.n} ${kinds?.find((k) => k.id === u.kind)?.name ?? u.kind}`).join(", ")} : ressources rendues.`
      : "Pas de place pour agrandir : libère du terrain autour. Les ressources sont rendues.";
    this.grow.refused(id, text);
    this.message(text, "bad");
  }

  // ---------- the hand ----------

  setTool(tool: string | null): void {
    this.nav.hold(tool);
    if (this.state) this.render(this.state);
  }
  prompt(text: string): void {
    this.prompt_.hidden = !text;
    if (this.prompt_.textContent !== text) this.prompt_.textContent = text;
  }

  // ---------- what is said ----------

  message(text: string, kind: "info" | "bad" | "good" = "info", item?: string): void { this.messages.show(text, kind, item); }
  gain(item: string, n: number): void { this.messages.gain(item, n); }
  tip(t: Tip | null, x = 0, y = 0): void { this.aim.show(t, x, y); }
  holding(part: number | null, x = 0, y = 0): void { this.aim.holding(part, x, y); }

  /** Draws again what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    // the banner of a rank is put on the page by the shared code
    for (const el of [...this.root.children, ...document.querySelectorAll("body > .rank-banner")]) {
      const column = Object.keys(COLUMN).find((c) => el.classList.contains(c));
      if (column) (COLUMN[column] === "todo" ? this.column.outing : this[COLUMN[column] as "left" | "right" | "top"]).append(el);
    }
    const now = performance.now(), dt = Math.min(1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.slowT += dt;
    this.queue.update(s);
    this.nav.follow();
    this.strip.render(this.view(s));
    this.params.render();
    for (const d of [this.bag, this.building, this.grow, this.outpost, this.trains, this.choices]) d.render(s);
    if (this.slowT < SLOW || !turns.may("hud")) return;
    this.slowT = 0;
    this.tabs.update(openTabs(s, this.rules, mapOpen(s, this.rules)));
    this.people.update(s);
    this.stock.update(s, this.rules);
    this.column.update(s, this.rules);
    this.pinned.update((item) => stockOf(s, this.rules, item));
  }
}
