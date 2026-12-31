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
import { ACTIONS, keyName } from "../../../../../libs/web/gameUi/games/settings.ts";
import { mapOpen } from "../../../../../libs/web/gameUi/map/mapWindow.ts";
import { turns } from "../../../../../libs/web/gameUi/play/screen/turns.ts";
import type { WindowDef } from "../../../../../libs/web/gameUi/dock/windows.ts";
import { offeredPlans, openOrders } from "@iso-engine/game/goals/objectives.ts";
import { TownWindow, type TownTab } from "./town/townWindow.ts";
import { BagDialog } from "./dialogs/bagDialog.ts";
import { BuildingDialog } from "./dialogs/buildingDialog.ts";
import { GrowDialog } from "./dialogs/growDialog.ts";
import { OutpostDialog } from "./dialogs/outpostDialog.ts";
import { villageDoor } from "@iso-engine/game/trade/path.ts";
import { ChoiceWindow } from "./dialogs/choiceWindow.ts";
import { MonoWindow, type TrainsAt } from "./trains/trainsWindow.ts";
import type { GrowBlocks } from "../play/growing/growBlocks.ts";
import type { GrowChoice } from "../play/growing/growChoice.ts";
import type { GrowFlag } from "../../../../../iso-game/page/growFlag.ts";
import type { StationPlace } from "../play/things/stationPlace.ts";
import { QuestDialog } from "./dialogs/questDialog.ts";
import { usePictures } from "../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { CraftQueue } from "./hud/craftQueue.ts";
import { DayCard } from "./hud/dayCard.ts";
import { DayWindow } from "./hud/dayView.ts";
import { PeopleCard } from "./hud/peopleCard.ts";
import { StockCard } from "./hud/stockCard.ts";
import { AimCard, Messages } from "./hud/messages.ts";
import { type ColumnSources, LeftColumn } from "./hud/leftColumn.ts";
import { icon, type IconName, picture } from "../../../../../libs/web/gameUi/kit/icons.ts";
import { button, facts } from "../../../../../libs/web/gameUi/kit/pieces.ts";
import { HandParams } from "./shell/params.ts";
import { Strip, type StripDef } from "./shell/strip.ts";
import { openTabs, TAB_DEFS, Tabs } from "./shell/tabs.ts";
import { BuildStrip } from "./strips/buildStrip.ts";
import { viewStrip } from "./strips/otherStrips.ts";
import { groundStrip, pathStrip } from "./strips/toolStrips.ts";
import { monoStrip } from "./strips/monoStrip.ts";
import type { Say, ShellHost, StripView, TrainsShown } from "./types.ts";
import { Frames } from "./windows/frames.ts";
import type { PerfSample } from "../play/speed/perfSpikes.ts";
import type { IsoWindows } from "./windows/isoWindows.ts";

/** Where the pieces the controller adds to `root` go: in a column, so that nothing covers anything. */
const COLUMN: Record<string, "left" | "right" | "top"> = { "outing": "top", "rank-banner": "top", "minimap": "right" };
/** The alerts and the slow panels are read again this often (seconds). */
const SLOW = 0.25;
const CHEER_MS = 2500;
/** Px between the bars and the windows. */
const GAP = 12;

export class IsoHud implements HudFace {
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
  private tabs: Tabs;
  private strip = new Strip(() => this.closeTab());
  private strips: Record<string, StripDef>;
  private params = new HandParams(() => this.shell);
  private messages: Messages;
  private aim = new AimCard();
  private queue: CraftQueue;
  private column: LeftColumn;
  private stock = new StockCard();
  private bag: BagDialog;
  private building: BuildingDialog;
  private journal: QuestDialog;
  private grow: GrowDialog;
  private choices: ChoiceWindow;
  private outpost: OutpostDialog;
  private trains: MonoWindow;
  /** The lines stay drawn on the map with the panel of the trains shut ("Voir les trajets"). */
  private showLines = false;
  private town: TownWindow;
  private pinned = new PinnedGoal();
  private windows: IsoWindows | null = null;
  private tool: string | null = null;
  /** The bar shown at the bottom, the bar the tool in hand belongs to, and the researches open. */
  private bar: string | null = null;
  private held: string | null = null;
  private research = false;
  private journalButton = this.side("quest", "quest", "Journal", "journal", () => this.journal.toggle());
  private bookButton = this.side("book", "book", "Livre", "livre", () => this.windows?.toggle("book"));
  private state: GameState | null = null;
  private lastT = performance.now();
  private slowT = SLOW;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    usePictures(() => this.state?.age ?? 1);
    this.messages = new Messages(rules, say);
    this.bag = new BagDialog(this.frames, rules, say, on, () => this.building.id);
    this.building = new BuildingDialog(this.frames, rules, say, on);
    this.building.onBuilt = (id) => this.openDepot(id);
    this.journal = new QuestDialog(this.frames, rules, say);
    this.grow = new GrowDialog(this.frames, rules, say, on);
    this.grow.look = (x, y) => this.shell.look?.(x, y);
    this.choices = new ChoiceWindow(this.frames, rules, (a) => on.act(a));
    this.trains = new MonoWindow(this.frames, rules, on, () => this.grow.station, (x, y) => this.shell.look?.(x, y));
    this.day.asks = { explain: (d) => this.dayWindow.toggle(d), need: () => this.openTown("habitants") };
    this.grow.openTrains = (at) => this.openTrains(at);
    this.outpost = new OutpostDialog(this.frames, rules, say, on);
    this.outpost.station = () => this.grow.station;
    this.outpost.openTrains = (at) => this.openTrains(at);
    globalThis.addEventListener("zeoiso-outpost", (e) => this.openOutpost((e as CustomEvent<string>).detail, true));
    globalThis.addEventListener("zeoiso-choice", (e) => this.choices.open((e as CustomEvent<string | undefined>).detail));
    globalThis.addEventListener("zeoiso-monument", (e) => this.openMonument((e as CustomEvent<string>).detail));
    this.queue = new CraftQueue(rules, (i) => on.cancel(i));
    this.column = new LeftColumn(say, { goTo: (id) => on.goTo(id), send: (ids) => this.sendPeople(ids), decline: (n) => on.act({ type: "declineVisit", n }) });
    this.town = new TownWindow({
      say,
      fixer: on,
      act: (a) => on.act(a),
      pin: (item, name) => this.pinned.pin(item, name, stockOf(this.state!, rules, item)),
      open: (what) => (what === "bag" ? this.togglePanel() : this.journal.toggle()),
      others: () => this.townOthers(),
      move: (id) => on.move?.(id),
      remove: (id) => on.remove?.(id),
      close: () => void this.frames.close("city"),
    });
    this.tabs = new Tabs(TAB_DEFS, (id) => this.toggleTab(id));
    this.strips = { build: new BuildStrip(), path: pathStrip, mono: monoStrip, ground: groundStrip, view: viewStrip(() => this.toggleHelp()) };
    this.frames.changed = (id, open) => this.shown(id, open);
    globalThis.addEventListener("zeoiso-research-shown", (e) => this.shown("research", !!(e as CustomEvent<boolean>).detail));
    globalThis.addEventListener("zeoiso-building", (e) => this.openDepot((e as CustomEvent<number>).detail));
    this.top.append(this.tabs.root, this.messages.message);
    this.bookButton.hidden = true;
    this.column.foot.append(this.journalButton, this.bookButton);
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
  perf(sample: PerfSample, detail: string[]): void {
    this.column.perf.hear(sample, detail);
  }

  /** The page hands over the cards this screen draws itself, in its left column. */
  takeCards(from: ColumnSources): void {
    this.column.take(from);
  }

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
  useWindows(windows: IsoWindows): void {
    this.windows = windows;
  }

  /** The windows of the page, and the town's. */
  windowDefs(defs: WindowDef[]): WindowDef[] {
    return [...defs, this.town.def];
  }

  /** What else the town opens: trains, travel, launch, and the orders of the capsule. */
  private townOthers(): { id: string; label: string; go(): void }[] {
    const s = this.state, rules = this.rules;
    const windows = (this.windows?.available() ?? []).filter((d) => !["city", "book", "map"].includes(d.id))
      .map((d) => ({ id: d.id, label: d.label, go: () => this.windows!.toggle(d.id) }));
    const orders = s && (s.order || openOrders(s, rules).length || offeredPlans(s, rules).length);
    return [...windows, ...(orders ? [{ id: "orders", label: "Commandes", go: () => void globalThis.dispatchEvent(new Event("zeoiso-orders")) }] : [])];
  }

  /** The window "Ville" on a tab; without one: opens on "Aperçu", or closes. */
  toggleTown(tab: TownTab = "apercu"): void {
    if (!this.windows) return;
    if (!this.windows.isShown("city")) {
      this.town.tab = tab;
      this.windows.toggle("city");
    } else this.windows.toggle("city");
  }

  openTown(tab: TownTab): void {
    if (!this.windows) return;
    if (this.windows.isShown("city")) return this.town.show(tab);
    this.toggleTown(tab);
  }

  /** The room of the windows: under the tabs, at the left of the day, over the bar when it is open. */
  private room(): { x: number; y: number; w: number; h: number } {
    const right = this.right.getBoundingClientRect(), x = Math.round(this.left.getBoundingClientRect().left), y = Math.round(this.tabs.root.getBoundingClientRect().bottom) + GAP;
    const edge = right.width && right.left > innerWidth / 2 ? right.left - GAP : innerWidth - x, low = this.bar ? this.bottom.getBoundingClientRect().top - GAP : innerHeight - GAP;
    return { x, y, w: Math.max(0, Math.round(edge) - x), h: Math.max(120, Math.round(low) - y) };
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) this.trains.close(), this.closeTop();
  }

  // ---------- one thing at a time (the rule: shell/tabs.ts) ----------

  /** The tab whose bar or window is open. */
  private openNow(): string | null {
    return TAB_DEFS.find((d) => d.window && (d.window === "research" ? this.research : this.frames.has(d.window)))?.id ?? this.bar;
  }

  /** A click on a tab, or its key: opens it, or closes it when it is the one open. */
  toggleTab(id: string): void {
    if (this.openNow() === id) return this.closeTab();
    if (id === "bag") return this.bag.open();
    if (id === "town") return this.toggleTown();
    if (id === "map") return void this.windows?.toggle("map");
    // the researches belong to the menus (menus.ts), which say when they show
    if (id === "know") return void globalThis.dispatchEvent(new Event("zeoiso-research"));
    // the trains: the bar and the panel, no tool in hand until one is taken
    if (id === "mono") return this.openTrains();
    this.only(id);
    this.showStrip(id);
    if (id === "path" || id === "ground") this.shell.take?.(id);
  }

  private closeTab(): void {
    const open = this.openNow(), window = TAB_DEFS.find((d) => d.id === open)?.window;
    if (window === "research") return void globalThis.dispatchEvent(new Event("zeoiso-research-close"));
    if (window) return void this.frames.close(window);
    this.showStrip(null);
    if (open && this.held === open) this.shell.drop?.();
  }

  /** Closes what another tab than `id` had opened, and puts its tool away. */
  private only(id: string): void {
    if (this.bar && this.bar !== id) this.showStrip(null);
    for (const d of TAB_DEFS) {
      if (!d.window || d.id === id) continue;
      if (d.window !== "research") this.frames.close(d.window);
      else if (this.research) globalThis.dispatchEvent(new Event("zeoiso-research-close"));
    }
    if (this.held && this.held !== id) this.shell.drop?.();
  }

  /** A dialog or the researches came or went: by a tab, a key, its cross, Escape, the tutorial... */
  private shown(window: string, open: boolean): void {
    if (open && window !== "trains") this.trains.close();
    if (window === "research") this.research = open;
    const tab = TAB_DEFS.find((d) => d.window === window);
    if (tab && open) this.only(tab.id);
    this.light();
  }

  private light(): void {
    this.tabs.light(this.openNow());
    this.journalButton.classList.toggle("on", this.frames.has("quests"));
    this.bookButton.classList.toggle("on", this.frames.has("book"));
  }

  private showStrip(id: string | null): void {
    this.bar = id;
    if (id !== "mono") this.trains.close();
    this.strip.show(id ? this.strips[id] : null);
    if (this.state) this.strip.render(this.view(this.state));
    this.light();
  }

  /** The path and ground bars go with their tool: taken another way (pipette...) they open, put away they close. */
  private follow(): void {
    const kind = this.tool === "path" ? this.shell.pathKind?.() : null;
    const held = this.tool === "path" ? (kind === "ground" || kind === "mono" ? kind : "path") : this.tool ? "build" : null;
    if (held === this.held) return;
    if (held === "mono") this.trains.close();
    this.held = held;
    const tooled = this.bar === "path" || this.bar === "ground" || this.bar === "mono";
    if (held === "path" || held === "ground" || held === "mono") {
      if (this.bar === held) return;
      this.only(held);
      this.showStrip(held);
    // the bar of the trains stays without a tool: its panel is opened from it
    } else if (tooled && !(this.bar === "mono" && !held)) this.showStrip(null);
  }

  /** A button of the left column, under "À faire". */
  private side(lead: string, name: IconName, label: string, action: string, press: () => void): HTMLButtonElement {
    return button({ text: label, icon: name, key: keyName(action), wide: true, data: { lead }, press });
  }

  private view(s: GameState): StripView {
    return { s, rules: this.rules, say: this.say, on: this.on, shell: this.shell, tool: this.tool, trains: {
      open: this.trains.isOpen,
      openPanel: () => this.openTrains(),
      fold: () => this.trains.close(),
      show: this.showLines,
      toggleShow: () => void (this.showLines = !this.showLines),
    }, message: (text) => this.message(text, "bad"), makeTool: () => this.bag.open("tools") };
  }

  /** "Envoyer": turns the switched off posts on, as many as there are people free; else shows one. */
  private sendPeople(ids: number[]): void {
    const s = this.state;
    if (!s) return;
    let free = s.citizens.filter((z) => z.job === null).length, sent = 0;
    for (const p of s.placed.filter((q) => ids.includes(q.id) && q.conf?.off)) {
      if (free-- <= 0) break;
      this.on.act({ type: "configure", id: p.id, set: { off: false } });
      sent++;
    }
    if (sent) return this.message(`${sent} postes rouverts`, "good");
    this.message(free > 0 ? "Trace un sentier jusqu'au poste" : "Personne de libre : ajoute une hutte", "bad");
    if (ids.length) this.on.goTo(ids[0]);
  }

  // ---------- dialogs ----------

  get panelOpen(): boolean {
    return this.bag.isOpen || this.building.id !== null || this.grow.id !== null || this.outpost.id !== null;
  }
  togglePanel(): void {
    if (this.bag.isOpen) this.bag.close();
    else this.bag.open();
  }
  toggleBuilds(): void {
    this.toggleTab("build");
  }
  togglePaths(): void {
    this.toggleTab("path");
  }
  toggleJournal(): void {
    this.journal.toggle();
  }
  closeJournal(): void {
    this.frames.close("quests");
  }
  toggleFlows(): void {
    if (this.town.tab === "production" && this.frames.close("city")) return;
    this.openTown("production");
  }
  closeFlows(): void {
    if (this.town.tab === "production") this.frames.close("city");
  }
  openDepot(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id);
    if (p?.built && this.rules.builds.find((b) => b.id === p.build)?.townHall) {
      this.closePanel();
      return this.openTown("apercu");
    }
    // a site not built yet, simple or composed: the window of the site
    if (p && !p.built && !p.part && !this.rules.builds.find((b) => b.id === p.build)?.salvage) {
      this.grow.close();
      return this.building.open(id);
    }
    if (p && this.rules.builds.find((b) => b.id === p.build)?.grows) {
      this.building.close();
      return this.grow.open(id);
    }
    // a part of a growing building: its building's window, that part picked
    if (p?.part) {
      this.building.close();
      return this.grow.open(p.part.of, p.part.kind);
    }
    this.grow.close();
    this.building.open(id);
  }
  /** The window of an outpost whose age is reached; `look`: asked from afar, the camera goes there. */
  openOutpost(id: string, look = false): void {
    if (this.state && (this.rules.neighbours?.find((v) => v.id === id)?.age ?? 1) > this.state.age) return;
    this.frames.close("map");
    this.outpost.open(id);
    const at = look && this.state && villageDoor(this.state, this.rules, id, this.outpost.land);
    if (at) this.shell.look?.(at.x, at.y);
  }
  /** From the researches: the window of the quarter that holds this monument. */
  openMonument(build: string): void {
    globalThis.dispatchEvent(new Event("zeoiso-research-close"));
    this.building.close();
    if (this.grow.openMonument(build)) return;
    const quarter = this.rules.builds.find((b) => b.grows?.kinds.some((k) => k.role === "monument" && k.gives?.work?.build === build));
    this.message(quarter ? `Bâtis d’abord « ${quarter.name} »` : "Ce monument se pose depuis Bâtir", "info");
  }
  set growSide(side: (p: { x: number; y: number }) => "left" | "right") {
    this.grow.side = side;
  }
  set growChoice(choice: GrowChoice) {
    this.grow.choice = choice;
  }
  set growStation(station: StationPlace) {
    this.grow.station = station;
  }
  set growFlag(flag: GrowFlag) {
    this.grow.flag = flag;
  }
  set growBlocks(blocks: GrowBlocks) {
    this.grow.blocks = blocks;
  }
  /** Units could not be taken down. */
  cutRefused(id: number, code: string, vars: Record<string, string | number> = {}): void {
    const text = this.say(code, vars);
    this.grow.refused(id, text);
    this.message(text, "bad");
  }
  growFocus(): { id: number; kind: string | null } | null {
    return this.grow.focus();
  }
  /** The routes of trade to show on the map. */
  tradeFocus(): { post: number; village: string | null } | null {
    return this.grow.trade();
  }
  closePanel(): void {
    this.bag.close();
    this.building.close();
    this.grow.close();
    this.outpost.close();
    this.trains.close();
  }
  /** The bar and the panel of the trains: on the depot, a train, a line or a station. The hand is emptied. */
  openTrains(at?: TrainsAt): void {
    this.closePanel();
    this.only("mono");
    if (this.bar !== "mono") this.showStrip("mono");
    if (this.held === "mono") this.shell.drop?.();
    this.grow.station?.drop();
    this.trains.open(at);
    if (this.state) this.trains.render(this.state);
  }
  /** What the map draws of the trains; null: nothing. */
  trainsShown(): TrainsShown | null {
    if (this.root.hidden) return null;
    return this.trains.shown() ?? (this.showLines ? { line: null, train: null, from: null, to: null, picking: false } : null);
  }
  /** A click on a station of the map. True: a line being made took it. */
  pickStation(id: number): boolean {
    return this.trains.pickStation(id);
  }
  /** Escape: the dialog in front, else the bar. False when nothing was open. */
  closeTop(): boolean {
    if (this.root.hidden) return this.frames.closeAll(), false;
    if (this.frames.closeTop()) return true;
    if (!this.bar) return false;
    this.closeTab();
    return true;
  }

  toggleHelp(): void {
    if (this.frames.close("help")) return;
    const keys: [string, string][] = [
      ["Récolter, bâtir, poser", "Clic tenu"], ["Retirer", "Clic droit"], ["Zoom", "Molette"], ["Fermer, pause", "Échap"],
      ...ACTIONS.map((a): [string, string] => [a.label, keyName(a.id)]),
      ...(this.shell.keys ?? []).map(([key, what]): [string, string] => [what, key]),
    ];
    this.frames.open("help", { title: "Touches", icon: "help", size: "s" }).body.append(facts(keys.map(([what, key]) => [what, h("kbd", {}, key)])));
  }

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
    this.tool = tool;
    this.follow();
    if (this.state) this.render(this.state);
  }
  prompt(text: string): void {
    this.prompt_.hidden = !text;
    if (this.prompt_.textContent !== text) this.prompt_.textContent = text;
  }

  // ---------- what is said ----------

  message(text: string, kind: "info" | "bad" | "good" = "info", item?: string): void {
    this.messages.show(text, kind, item);
  }
  gain(item: string, n: number): void {
    this.messages.gain(item, n);
  }
  tip(t: Tip | null, x = 0, y = 0): void {
    this.aim.show(t, x, y);
  }
  holding(part: number | null, x = 0, y = 0): void {
    this.aim.holding(part, x, y);
  }

  /** Draws again what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    // the banner of a rank is put on the page by the shared code
    for (const el of [...this.root.children, ...document.querySelectorAll("body > .rank-banner")]) {
      const column = Object.keys(COLUMN).find((c) => el.classList.contains(c));
      if (column) this[COLUMN[column]].append(el);
    }
    const now = performance.now(), dt = Math.min(1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.slowT += dt;
    this.queue.update(s);
    this.follow();
    this.strip.render(this.view(s));
    this.params.render();
    this.bag.render(s);
    this.building.render(s);
    this.grow.render(s);
    this.outpost.render(s);
    this.trains.render(s);
    this.choices.render(s);
    if (this.slowT < SLOW || !turns.may("hud")) return;
    this.slowT = 0;
    this.tabs.update(openTabs(s, this.rules, mapOpen(s, this.rules)));
    this.people.update(s);
    this.stock.update(s, this.rules);
    this.bookButton.hidden = !this.windows?.available().some((d) => d.id === "book");
    this.column.update(s, this.rules);
    this.journal.render(s);
    this.pinned.update((item) => stockOf(s, this.rules, item));
  }
}
