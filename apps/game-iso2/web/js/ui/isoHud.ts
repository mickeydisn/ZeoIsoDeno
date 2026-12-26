/// <reference lib="dom" />
/**
 * The screen of a game in Iso game 2: head tabs, bottom strip, floating settings, cards of information, dialogs.
 * It has the public face of `Hud` of libs/web/gameUi: the play controller takes one or the other. It only shows what
 * it is given and calls back what the player asks. What only this screen can ask comes by `shell` (types.ts).
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { stockOf } from "@iso-engine/game/roads.ts";
import type { Hud, HudHandlers, Tip } from "../../../../../libs/web/gameUi/hud.ts";
import { PinnedGoal } from "../../../../../libs/web/gameUi/pinned.ts";
import { ACTIONS, keyName } from "../../../../../libs/web/gameUi/settings.ts";
import { mapOpen } from "../../../../../libs/web/gameUi/map/mapWindow.ts";
import type { WindowDef } from "../../../../../libs/web/gameUi/dock/windows.ts";
import { offeredPlans, openOrders } from "@iso-engine/game/objectives.ts";
import { TownWindow, type TownTab } from "./town/townWindow.ts";
import { BagDialog } from "./dialogs/bagDialog.ts";
import { BuildingDialog } from "./dialogs/buildingDialog.ts";
import { GrowDialog } from "./dialogs/growDialog.ts";
import type { GrowBlocks } from "../play/growBlocks.ts";
import type { GrowChoice } from "../play/growChoice.ts";
import { QuestDialog } from "./dialogs/questDialog.ts";
import { usePictures } from "./buildPictures.ts";
import { type Card, CardStack } from "./hud/cardStack.ts";
import { AlertCards } from "./hud/alertCards.ts";
import { CraftQueue } from "./hud/craftQueue.ts";
import { DayCard } from "./hud/dayCard.ts";
import { PeopleCard } from "./hud/peopleCard.ts";
import { StockCard } from "./hud/stockCard.ts";
import { AimCard, Messages } from "./hud/messages.ts";
import { QuestCard } from "./hud/questCard.ts";
import { icon, type IconName, picture } from "./icons.ts";
import { HandParams } from "./shell/params.ts";
import { Strip, type StripDef } from "./shell/strip.ts";
import { openTabs, TAB_DEFS, Tabs } from "./shell/tabs.ts";
import { BuildStrip } from "./strips/buildStrip.ts";
import { viewStrip } from "./strips/otherStrips.ts";
import { groundStrip, pathStrip } from "./strips/toolStrips.ts";
import type { Say, ShellHost, StripView } from "./types.ts";
import { Frames } from "./windows/frames.ts";
import type { IsoWindows } from "./windows/isoWindows.ts";

/** What the controller calls. */
export type HudFace = Pick<Hud, keyof Hud>;

/** Where the pieces the controller adds to `root` go: in a column, so that nothing covers anything. */
const COLUMN: Record<string, "left" | "right" | "top"> = { "jeu-outing": "top", "jeu-rank": "top", "jeu-tuto": "left", "jeu-visit": "left", "dk-card": "left", "hp-card": "left", "mp-mini": "right" };
/** The alerts and the slow panels are read again this often (seconds). */
const SLOW = 0.25;
const CHEER_MS = 2500;
/** The cards of the left column made by the shared code, the most important first. */
const STACK: { id: string; cls: string; name: string; icon: IconName }[] = [
  { id: "todo", cls: "jeu-tuto", name: "À faire", icon: "build" },
  { id: "advice", cls: "dk-card", name: "Conseil", icon: "town" },
  { id: "help", cls: "hp-card", name: "Aide", icon: "help" },
];
/** A phone lying down: room for one card. */
const LOW = "(max-height: 520px)";
/** Px kept for "Vue du ciel" at the right edge. */
const SKY_WIDE = 250;

export class IsoHud implements HudFace {
  readonly root = h("div", { class: "i2-hud", hidden: true });
  readonly day = new DayCard();
  readonly frames = new Frames(() => this.room(), () => [this.left.offsetWidth + 8, this.right.offsetWidth + 8]);
  /** Set by the page: what the strips can ask besides the handlers. */
  shell: ShellHost = {};
  private top = h("div", { class: "i2-top" });
  private left = h("div", { class: "i2-left" });
  private right = h("div", { class: "i2-right" });
  private bottom = h("div", { class: "i2-bottom" });
  private prompt_ = h("div", { class: "i2-prompt", hidden: true });
  private tabs: Tabs;
  private strip = new Strip();
  private strips: Record<string, StripDef>;
  private params = new HandParams(() => this.shell);
  private messages: Messages;
  private aim = new AimCard();
  private quest: QuestCard;
  private queue: CraftQueue;
  private alerts: AlertCards;
  private people = new PeopleCard(() => this.openTown("habitants"));
  private stock = new StockCard();
  private bag: BagDialog;
  private building: BuildingDialog;
  private journal: QuestDialog;
  private grow: GrowDialog;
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
  private books = h("div", { class: "i2-fold i2-books" }, this.journalButton, this.bookButton);
  private state: GameState | null = null;
  private lastT = performance.now();
  private slowT = SLOW;
  private found = new Map<string, HTMLElement>();
  private cardStack: CardStack | null = null;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    usePictures(() => this.state?.age ?? 1);
    this.messages = new Messages(rules, say);
    this.bag = new BagDialog(this.frames, rules, say, on, () => this.building.id);
    this.building = new BuildingDialog(this.frames, rules, say, on);
    this.journal = new QuestDialog(this.frames, rules, say);
    this.grow = new GrowDialog(this.frames, rules, say, on);
    this.quest = new QuestCard(() => this.journal.toggle());
    this.queue = new CraftQueue(rules, (i) => on.cancel(i));
    this.alerts = new AlertCards(say, (id) => on.goTo(id), (ids) => this.sendPeople(ids));
    this.town = new TownWindow({
      say,
      fixer: on,
      pin: (item, name) => this.pinned.pin(item, name, stockOf(this.state!, rules, item)),
      open: (what) => (what === "bag" ? this.togglePanel() : this.journal.toggle()),
      others: () => this.townOthers(),
      move: (id) => on.move?.(id),
      remove: (id) => on.remove?.(id),
      close: () => void this.frames.close("city"),
    });
    this.tabs = new Tabs(TAB_DEFS, (id) => this.toggleTab(id));
    this.strips = { build: new BuildStrip(), path: pathStrip, ground: groundStrip, view: viewStrip(() => this.toggleHelp()) };
    this.frames.changed = (id, open) => this.shown(id, open);
    globalThis.addEventListener("zeoiso-research-shown", (e) => this.shown("research", !!(e as CustomEvent<boolean>).detail));
    this.top.append(this.tabs.root, this.messages.message);
    this.bookButton.hidden = true;
    this.left.append(this.quest.root, this.alerts.root, this.books);
    this.right.append(this.day.root, this.people.root, this.stock.root);
    this.bottom.append(this.messages.gains, this.queue.root, this.prompt_, this.params.root, this.strip.root);
    this.root.append(this.left, this.right, this.top, this.bottom, this.frames.root, h("div", { class: "i2-flows iso-skin" }, this.pinned.root), this.aim.tip, this.aim.hold);
    host.append(this.root);
    // the dialogs follow the room the bars leave
    new ResizeObserver(() => (this.frames.fit(), this.tellLow())).observe(this.bottom);
    globalThis.addEventListener("resize", () => this.tellLow());
    // the page clicks the ground: not through a card
    for (const type of ["pointerdown", "mousedown", "wheel"]) for (const el of [this.top, this.left, this.right, this.bottom]) el.addEventListener(type, (e) => e.target !== el && e.stopPropagation());
  }

  /** The page adds its cards after the hud is made: two stay open, the rest is folded in a line. */
  private stackCards(): void {
    const says = (root: HTMLElement) => !root.hidden && !root.classList.contains("quiet"), quest = { id: "quest", name: "Quête", icon: "quest" as const, root: this.quest.root };
    const cards: Card[] = STACK.flatMap(({ id, name, icon }) => {
      const root = this.found.get(id);
      return root ? [{ id, name, icon, root, wants: () => says(root) }] : [];
    });
    // the first steps say the quest already
    cards.splice(2, 0, { ...quest, wants: () => says(quest.root) && !this.found.get("todo")?.querySelector("p") });
    this.cardStack = new CardStack(cards, () => (matchMedia(LOW).matches ? 1 : 2));
    this.left.append(this.cardStack.root);
  }

  /** How high the bars at the bottom reach at the right edge (the button of the page stands over them), and under each column. */
  private tellLow(): void {
    const shown = [...this.bottom.children].map((el) => el.getBoundingClientRect()).filter((r) => r.width);
    const high = (from: number) => Math.round(Math.max(0, ...shown.filter((r) => r.right > from).map((r) => innerHeight - r.top)));
    document.documentElement.style.setProperty("--i2-under", `${high(this.right.getBoundingClientRect().left)}px`);
    const edge = this.left.getBoundingClientRect().right;
    document.documentElement.style.setProperty("--i2-beside", `${Math.round(Math.max(0, ...shown.filter((r) => r.left < edge).map((r) => innerHeight - r.top)))}px`);
    document.documentElement.style.setProperty("--i2-bar", `${Math.round(this.bottom.getBoundingClientRect().height)}px`);
    document.documentElement.style.setProperty("--i2-low", `${high(innerWidth - SKY_WIDE)}px`);
  }

  /** The boxes of the bars and the cards shown, and of the button of the page: no mark over them. */
  cards(): { x: number; y: number; w: number; h: number }[] {
    const all = [this.top, this.left, this.right, this.bottom].flatMap((bar) => [...bar.children]);
    return [...all, ...document.querySelectorAll(".sky-button, .i2-dlg")].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height }));
  }

  /** The windows of the later systems: their tabs and buttons come with them. */
  useWindows(windows: IsoWindows): void {
    this.windows = windows;
  }

  /** The windows of the page, the town's own in the place of the shared one. */
  windowDefs(defs: WindowDef[]): WindowDef[] {
    return defs.map((d) => (d.id === "city" ? this.town.def : d));
  }

  /** What else the town opens: plans, trains, travel, launch, and the orders of the capsule. */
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

  /** The room between the bars, in the window. */
  private room(): { x: number; y: number; w: number; h: number } {
    const gap = 8, tabs = this.tabs.root.getBoundingClientRect(), y = Math.round(tabs.bottom) + gap, bottom = Math.round(this.bottom.getBoundingClientRect().top) - gap;
    return { x: gap, y, w: innerWidth - 2 * gap, h: Math.max(120, bottom - y) };
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) this.closeTop();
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
    this.strip.show(id ? this.strips[id] : null);
    this.root.classList.toggle("has-strip", !!id);
    if (this.state) this.strip.render(this.view(this.state));
    this.light();
  }

  /** The path and ground bars go with their tool: taken another way (pipette...) they open, put away they close. */
  private follow(): void {
    const held = this.tool === "path" ? (this.shell.pathKind?.() === "ground" ? "ground" : "path") : this.tool ? "build" : null;
    if (held === this.held) return;
    this.held = held;
    const tooled = this.bar === "path" || this.bar === "ground";
    if (held === "path" || held === "ground") {
      if (this.bar === held) return;
      this.only(held);
      this.showStrip(held);
    } else if (tooled) this.showStrip(null);
  }

  /** A button of the left column, under the quest. */
  private side(lead: string, name: IconName, label: string, key: string, press: () => void): HTMLButtonElement {
    return h("button", { type: "button", dataset: { lead }, attrs: { title: `${label} (${keyName(key)})` }, onclick: press }, icon(name), h("span", {}, label));
  }

  private view(s: GameState): StripView {
    return { s, rules: this.rules, say: this.say, on: this.on, shell: this.shell, tool: this.tool, message: (text) => this.message(text, "bad"), makeTool: () => this.bag.open("tools") };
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
    return this.bag.isOpen || this.building.id !== null || this.grow.id !== null;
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
  set growSide(side: (p: { x: number; y: number }) => "left" | "right") {
    this.grow.side = side;
  }
  set growChoice(choice: GrowChoice) {
    this.grow.choice = choice;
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
  closePanel(): void {
    this.bag.close();
    this.building.close();
    this.grow.close();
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
    const row = (key: string, what: string) => h("div", { class: "i2-stat" }, h("span", {}, what), h("kbd", {}, key));
    const frame = this.frames.open("help", { title: "Touches", icon: "help", width: 620, height: 470 });
    frame.body.classList.add("i2-keys");
    frame.body.append(
      row("Clic tenu", "Récolter, bâtir, poser"), row("Clic droit", "Retirer"), row("Molette", "Zoom"), row("Échap", "Fermer, pause"),
      ...ACTIONS.filter((a) => !/^case/.test(a.id)).map((a) => row(keyName(a.id), a.label)),
      ...(this.shell.keys ?? []).map(([key, what]) => row(key, what)));
  }

  /** A quest done is said two seconds in the middle of the screen. */
  celebrate(text: string, title = "Quête réussie", pictures: string[] = []): void {
    const cheer = h("div", { class: "i2-cheer" }, icon("quest"), h("div", {}, h("small", {}, title), h("b", {}, text)), ...pictures.map((url) => picture(url)));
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
  /** No quick bar on this screen. */
  aimTool(): void {}
  setHotbar(): void {}
  prompt(text: string): void {
    this.prompt_.hidden = !text;
    if (this.prompt_.textContent !== text) this.prompt_.textContent = text;
  }

  // ---------- what is said ----------

  setClock(_text: string, day: number, season: number, sun: string): void {
    this.day.setDay(day, season, sun);
  }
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
    for (const el of [...this.root.children, ...document.querySelectorAll("body > .jeu-rank")]) {
      const column = Object.keys(COLUMN).find((c) => el.classList.contains(c));
      if (column) this[COLUMN[column]].append(el);
      const card = STACK.find((c) => el.classList.contains(c.cls));
      if (card) this.found.set(card.id, el as HTMLElement);
    }
    if (!this.cardStack && this.found.size) this.stackCards();
    this.cardStack?.update();
    // the folded quest has its chip: not two buttons that say the same, "Livre" joins its line
    const chip = !!this.cardStack?.folded("quest"), line = chip ? this.cardStack!.root : this.books;
    this.journalButton.hidden = chip;
    if (!line.contains(this.bookButton)) line.append(this.bookButton);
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
    if (this.slowT < SLOW) return;
    this.slowT = 0;
    this.tabs.update(openTabs(s, this.rules, mapOpen(s, this.rules)));
    this.people.update(s);
    this.stock.update(s, this.rules);
    this.alerts.update(s, this.rules);
    this.quest.update(s, this.rules);
    this.bookButton.hidden = !this.windows?.available().some((d) => d.id === "book");
    this.books.hidden = chip || (this.journalButton.hidden && this.bookButton.hidden);
    this.journal.render(s);
    this.pinned.update((item) => stockOf(s, this.rules, item));
  }
}
