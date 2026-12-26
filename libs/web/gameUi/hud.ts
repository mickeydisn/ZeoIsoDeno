/// <reference lib="dom" />
/**
 * The game's screen, in HTML over the 3D scene: the bag bar (bottom centre), the three objectives
 * (top right), the craft queue (bottom left), one message at a time (top centre), the gains
 * ("+3 Bois") and the bag and craft panel (key E). Dark and plain; the icons are drawn by code (icons.ts).
 * It only shows what it is given and calls back what the player asks: it never changes the game itself.
 * Texts come from the rules file (`say`), never from here.
 */
import { detailMode, ACTIONS, keyName } from "./settings.ts";
import { h } from "../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { Action, BuildConfSet, GameState, Rules } from "@iso-engine/game/types.ts";
import { colorOf, iconUrl } from "../itemIcons.ts";
import { Alerts } from "./alerts.ts";
import { BagWindow } from "./bagWindow.ts";
import { Journal } from "./journal.ts";
import type { Hotbar } from "./hotbar.ts";
import { HotbarView } from "./hotbarView.ts";
import { PinnedGoal } from "./pinned.ts";
import { stockOf } from "@iso-engine/game/roads.ts";
import { FlowsPanel } from "./flowsPanel.ts";

export type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface HudHandlers {
  act(a: Action): void;
  craft(recipe: string, n: number): void;
  /** Ranger le sac (bouton « Ranger »). */
  sort(): void;
  set(id: number, set: BuildConfSet): void;
  cancel(index: number): void;
  newGame(): void;
  build(id: string): void;
  /** Takes a built monument in hand, to set it elsewhere. */
  move?(id: number): void;
  /** Takes a monument down, the player having confirmed it. */
  remove?(id: number): void;
  path(): void;
  research(id: string): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  /** Un clic sur une alerte : la caméra va voir ce bâtiment. */
  goTo(id: number): void;
  /** Clic gauche, ou clic droit (vider), sur une case de la barre rapide. */
  slot(i: number): void;
  clearSlot(i: number): void;
}

/** What the tooltip shows. */
export interface Tip {
  name: string;
  /** "Donne 3 Bois" */
  gives: string;
  /** "Tenir le clic : couper", or "Trop loin". */
  hint: string;
  far: boolean;
  item: string | null;
  /** More lines: what the building reaches, the places to work. */
  more?: string[];
  /** `gives` said with a picture for each thing (a page that does not draw them shows `gives`). */
  goods?: { label: string; list: { id: string; text: string }[] };
  /** A short word said beside the name. */
  mark?: string;
  /** Nothing moves by itself: the lines of `more` say why, in the colour of a warning. */
  blocked?: boolean;
}

const MESSAGE_SECONDS = 4;

export class Hud {
  /** A click on a building site opens its window on this screen. */
  readonly opensSites?: boolean;
  readonly root = h("div", { class: "jeu-hud", hidden: true });
  private queue = h("div", { class: "jeu-queue", hidden: true });
  private msg = h("div", { class: "jeu-msg" });
  private gains = h("div", { class: "jeu-gains" });
  private tipEl = h("div", { class: "jeu-tip", hidden: true });
  /** The hour and the season: a small plate, a thin bar of the day under it. */
  private clockEl = h("div", { class: "jeu-clock" });
  private clockText = h("span", {});
  private clockMark = h("i", {});
  private clockShown = "";
  private hold = h("div", { class: "jeu-hold", hidden: true });
  private keys = h("div", { class: "jeu-keys" });
  private help = h("div", { class: "jeu-help", hidden: true });
  private promptEl = h("div", { class: "jeu-prompt", hidden: true });
  private tool: string | null = null;
  private signs = new Map<string, string>();
  private msgTimer = 0;
  private lastGain: { item: string; n: number; el: HTMLElement; text: HTMLElement; at: number } | null = null;
  private state: GameState | null = null;
  private alerts: Alerts;
  private bagWin: BagWindow;
  private journal: Journal;
  private hotbar: Hotbar | null = null;
  private hotbarView: HotbarView;
  private pinned = new PinnedGoal();
  private flowsPanel: FlowsPanel;
  private lastT = performance.now();
  private alertT = 1;

  constructor(host: HTMLElement, private rules: Rules, private say: Say, private on: HudHandlers) {
    this.showHelpKey();
    this.bagWin = new BagWindow(rules, say, {
      build: (id) => this.on.build(id),
      path: () => this.on.path(),
      craft: (id, n) => this.on.craft(id, n),
      take: (id, item, n) => this.on.take(id, item, n),
      deposit: (id, item, n) => this.on.deposit(id, item, n),
      sort: () => this.on.sort(),
      set: (id, set) => this.on.set(id, set),
      act: (a) => this.on.act(a),
    });
    this.journal = new Journal(rules, say);
    globalThis.addEventListener("zeoiso-building", (e) => this.openDepot((e as CustomEvent<number>).detail));
    this.alerts = new Alerts(say, (id) => this.on.goTo(id), (ids) => this.sendPeople(ids));
    this.flowsPanel = new FlowsPanel(rules, say, (r) => this.pinned.pin(r.item, r.name, stockOf(this.state!, this.rules, r.item)), {
      build: (id) => this.on.build(id),
      path: () => this.on.path(),
      set: (id, set) => this.on.set(id, set),
      deposit: (id, item, n) => this.on.deposit(id, item, n),
    });
    this.hotbarView = new HotbarView(rules, say, { use: (i) => this.on.slot(i), clear: (i) => this.on.clearSlot(i) });
    this.clockEl.append(this.clockText, h("s", {}, this.clockMark));
    this.root.append(this.clockEl, this.alerts.root, this.flowsPanel.root, this.pinned.root, this.hotbarView.root, this.msg, this.queue, this.gains, this.keys, this.help, this.promptEl, this.bagWin.root, this.journal.root, this.journal.cheer, this.tipEl, this.hold);
    host.append(this.root);
    // la file de fabrication : clics délégués, pour survivre aux redessins
    this.queue.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-cancel]");
      if (b) this.on.cancel(Number(b.dataset.cancel));
    });
  }

  show(on: boolean): void {
    this.root.hidden = !on;
    if (!on) {
      this.closePanel();
      this.closeFlows();
      this.closeJournal();
    }
  }

  /** "Envoyer du monde": turns the switched off posts on, as many as there are people free; else shows one. */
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

  get panelOpen(): boolean {
    return this.bagWin.isOpen;
  }

  /** Ouvre ou ferme la grande fenêtre du sac (touche E). */
  togglePanel(): void {
    this.bagWin.toggle();
    if (this.state) this.bagWin.render(this.state);
  }

  /** Ouvre ou ferme le journal des quêtes (touche J). */
  toggleJournal(): void {
    this.journal.toggle();
  }

  closeJournal(): void {
    this.journal.close();
  }

  /** Une quête finie se fête deux secondes à l'écran. */
  celebrate(text: string, title?: string, pictures?: string[]): void {
    this.journal.celebrate(text, title, pictures);
  }

  /** Ouvre ou ferme le panneau de production (touche P). */
  toggleFlows(): void {
    this.flowsPanel.toggle(this.state);
  }

  closeFlows(): void {
    this.flowsPanel.close();
  }

  /** Key B: the inventory, on the buildings. */
  toggleBuilds(): void {
    if (this.bagWin.isOpen) this.bagWin.close();
    else this.bagWin.openBuilds();
  }

  /** Key H: the list of the keys. */
  toggleHelp(): void {
    this.help.hidden = !this.help.hidden;
    if (!this.help.hidden) this.drawHelp();
  }

  private showHelpKey(): void {
    this.keys.replaceChildren(h("b", {}, keyName("aide")), ` : ${this.say("ui_help")}`);
  }

  /** The list of the keys, as the player has set them. */
  private drawHelp(): void {
    const row = (key: string, what: string) => [h("kbd", {}, key), h("span", {}, what)];
    this.help.replaceChildren(
      ...ACTIONS.filter((a) => !/^case/.test(a.id)).flatMap((a) => row(keyName(a.id), a.label)),
      ...row(`${keyName("case1")} à ${keyName("case9")}`, "Barre rapide (Maj : y ranger l'outil)"),
      ...row("Clic tenu", "Récolter, bâtir, poser"),
      ...row("Clic droit", "Retirer"),
      ...row("Ctrl + clic", "Remplir ou vider un bâtiment"),
      ...row(detailMode.stays ? "Alt" : "Alt tenu", detailMode.stays ? "Un appui : contenu des réserves ; un autre : fabrications, ouvriers, lits, porteurs, et en haut les places de construction et les améliorations ; un troisième : rien" : "Voir ce que trie et fabrique chaque bâtiment"),
      ...row("Molette", "Zoom"),
      ...row("Échap", "Fermer, pause"),
    );
  }

  /** The tool in the player's hand: a building's id, "path", or null. */
  setTool(tool: string | null): void {
    this.tool = tool;
    if (tool === null) this.showHelpKey();
    else this.keys.textContent = this.say(tool === "path" ? "ui_path_help2" : "ui_build_help");
    if (this.state) {
      this.hotbarView.render(this.hotbar, this.tool, this.state);
    }
  }

  /** The tool of the aimed plant, lit in the belt. */
  aimTool(tool: string | undefined): void {
    this.hotbarView.aim(tool);
  }

  /** La barre rapide du monde en cours (null : aucune). */
  setHotbar(bar: Hotbar | null): void {
    this.hotbar = bar;
    if (this.state) this.hotbarView.render(bar, this.tool, this.state);
  }

  openDepot(id: number): void {
    const p = this.state?.placed.find((q) => q.id === id);
    // the town hall opens the window of the town (pageScreen.ts listens)
    if (p?.built && this.rules.builds.find((b) => b.id === p.build)?.townHall) return void globalThis.dispatchEvent(new Event("zeoiso-town"));
    this.bagWin.open(id);
  }

  /** What E does here ("" : nothing). */
  prompt(text: string): void {
    this.promptEl.hidden = !text;
    if (this.promptEl.textContent !== text) this.promptEl.textContent = text;
  }

  closePanel(): void {
    this.bagWin.close();
  }

  /** Closes every window of the game that is open; false when there was none. */
  closeTop(): boolean {
    const open = [this.bagWin.root, this.journal.root, this.flowsPanel.root, this.help].some((w) => !w.hidden);
    this.closePanel();
    this.closeJournal();
    this.closeFlows();
    this.help.hidden = true;
    return open;
  }

  /** The plate of the clock (text from `clockText`, `day` 0 to 1 for the bar, `season` 0 to 3, `sun` shown on hover); redrawn only when the text changes. */
  setClock(text: string, day: number, season: number, sun: string): void {
    if (this.clockEl.title !== sun) this.clockEl.title = sun;
    if (text === this.clockShown) return;
    this.clockShown = text;
    this.clockText.textContent = text;
    this.clockMark.style.left = `${Math.round(day * 100)}%`;
    this.clockEl.dataset.season = String(season);
  }

  /** Redraws what changed in the state (cheap when nothing did). */
  render(s: GameState): void {
    this.state = s;
    this.drawQueue(s);
    this.hotbarView.render(this.hotbar, this.tool, s);
    this.bagWin.render(s);
    this.journal.render(s);
    // les alertes quatre fois par seconde, le panneau de production une fois
    const now = performance.now(), dt = Math.min(1, (now - this.lastT) / 1000);
    this.lastT = now;
    this.alertT += dt;
    if (this.alertT >= 0.25) {
      this.alertT = 0;
      this.alerts.update(s, this.rules);
    }
    this.flowsPanel.update(dt, s);
    this.pinned.update((item) => stockOf(s, this.rules, item));
  }

  private changed(key: string, sign: unknown): boolean {
    const text = JSON.stringify(sign);
    if (this.signs.get(key) === text) return false;
    this.signs.set(key, text);
    return true;
  }

  private slot(item: string | null, n: number | null, extra = ""): HTMLElement {
    const el = h("div", { class: `jeu-slot${item ? "" : " empty"} ${extra}` });
    if (item) {
      el.title = nameOf(this.rules, item);
      el.style.setProperty("--c", colorOf(item));
      el.append(h("i", { style: { "background-image": `url(${iconUrl(item)})` } }));
      if (n !== null && n > 1) el.append(h("b", {}, n));
    }
    return el;
  }

  private drawQueue(s: GameState): void {
    const ids = s.queue.map((j) => j.recipe);
    if (this.changed("queue", ids)) {
      this.queue.hidden = !ids.length;
      this.queue.replaceChildren(
        h("h3", {}, this.say("ui_craft")),
        ...s.queue.map((j, i) => {
          const rec = this.rules.recipes.find((r) => r.id === j.recipe);
          const item = rec?.out.id ?? j.recipe;
          return h("div", { class: "jeu-job", title: `${this.say("ui_cancel")} : ${rec?.name ?? j.recipe}` },
            this.slot(item, null),
            h("span", { class: "bar" }, h("i", {})),
            h("button", { type: "button", class: "x", dataset: { cancel: String(i) }, attrs: { "aria-label": this.say("ui_cancel") } }, "✕"),
          );
        }),
      );
    }
    // the running craft's bar moves at every tick
    const first = s.queue[0];
    const rec = first && this.rules.recipes.find((r) => r.id === first.recipe);
    const bar = this.queue.querySelector<HTMLElement>(".jeu-job .bar i");
    if (bar && rec) bar.style.width = `${Math.min(100, (100 * first.t) / rec.seconds)}%`;
  }

  /** One message at a time: a new one replaces the one shown. */
  message(text: string, kind: "info" | "bad" | "good" = "info"): void {
    if (!text) return;
    this.msg.textContent = text;
    this.msg.className = `jeu-msg show ${kind}`;
    clearTimeout(this.msgTimer);
    this.msgTimer = window.setTimeout(() => (this.msg.className = "jeu-msg"), MESSAGE_SECONDS * 1000);
  }

  /** "+3 Bois" rises over the bar; gains of the same item in a row add up. */
  gain(item: string, n: number): void {
    const now = performance.now();
    const g = this.lastGain;
    if (g && g.item === item && now - g.at < 900 && g.el.isConnected) {
      g.n += n;
      g.at = now;
      g.text.textContent = this.say("ui_gain", { n: g.n, item: nameOf(this.rules, item) });
      g.el.style.animation = "none";
      void g.el.offsetWidth; // restarts the rise
      g.el.style.animation = "";
      return;
    }
    const text = h("span", {}, this.say("ui_gain", { n, item: nameOf(this.rules, item) }));
    const el = h("div", { class: "jeu-gain", style: { "--c": colorOf(item) } }, h("i", { style: { "background-image": `url(${iconUrl(item)})` } }), text);
    this.gains.append(el);
    this.lastGain = { item, n, el, text, at: now };
    setTimeout(() => el.remove(), 1700);
  }

  /** The tooltip near the cursor (null: hidden). */
  tip(t: Tip | null, x = 0, y = 0): void {
    this.tipEl.hidden = !t;
    if (!t) return;
    const key = JSON.stringify(t);
    if (this.signs.get("tip") !== key) {
      this.signs.set("tip", key);
      this.tipEl.className = `jeu-tip${t.far ? " far" : ""}`;
      this.tipEl.replaceChildren(h("b", {}, t.mark ? `${t.name} · ${t.mark}` : t.name), h("span", {}, t.gives), ...(t.more ?? []).map((line) => h("span", { class: "more" }, line)), h("em", {}, t.hint));
    }
    this.tipEl.style.transform = `translate(${Math.round(x + 18)}px, ${Math.round(y + 18)}px)`;
  }

  /** The bar that fills while a gesture is made (null: hidden). */
  holding(frac: number | null, x = 0, y = 0): void {
    this.hold.hidden = frac === null;
    if (frac === null) return;
    // une barre sous la souris (pas de rond)
    this.hold.style.transform = `translate(${Math.round(x - 22)}px, ${Math.round(y + 22)}px)`;
    this.hold.style.setProperty("--w", `${Math.round(frac * 100)}%`);
  }
}
