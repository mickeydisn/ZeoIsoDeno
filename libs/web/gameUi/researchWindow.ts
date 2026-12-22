/// <reference lib="dom" />
/**
 * La fenêtre de recherche (touche T) et la petite barre de la recherche en cours, en haut de l'écran de jeu.
 * L'arbre est dessiné à partir des données (`rules.unlocks`) : le placement vient de researchTree.ts.
 * Elle montre l'état du jeu et demande l'action `research` ; elle ne change rien elle-même.
 */
import { h } from "../dom.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { cardStatus, type CardKind, layoutTree, opensNext, runningProgress, unlockedBy } from "./researchTree.ts";

/** Ce que la fenêtre demande au jeu. */
export interface ResearchDeps {
  rules(): Rules | null;
  state(): GameState | null;
  /** Lance la recherche ; rend le texte du refus, ou "" si c'est parti. */
  start(id: string): string;
}

const KIND_NAME: Record<CardKind, string> = { known: "Découverte", running: "En cours", possible: "Possible", blocked: "Bloquée" };
/** A tile of the tree and the room between two tiles, in pixels, for a text at 100 %. */
const TILE_W = 104, TILE_H = 124, GAP_X = 26, GAP_Y = 46;

/**
 * The window of the researches (key T). Left: the research chosen, its cost, what it gives, the button. Right: the
 * tree, from top to bottom, one square tile per research, tied to what it needs.
 */
export class ResearchUi {
  readonly win = h("div", { class: "zm-research zm-modal-layer", hidden: true });
  readonly mini = h("div", { class: "zm-mini", hidden: true });
  private now = h("div", { class: "zr-now" });
  private tree = h("div", { class: "zr-tree" });
  private scroll = h("div", { class: "zr-scroll" }, this.tree);
  private detail = h("div", { class: "zr-detail" });
  private note = h("div", { class: "zr-note" });
  private selected = "";
  private sign = "";
  private miniSign = "";
  private scale = 1;

  constructor(host: HTMLElement, private d: ResearchDeps) {
    const close = h("button", { type: "button", class: "zr-x", dataset: { close: "1" }, attrs: { "aria-label": "Fermer" } }, "✕");
    this.win.append(h("section", { class: "zm-panel zr-panel", attrs: { role: "dialog", "aria-label": "Recherche" } },
      h("header", { class: "zr-head" }, h("h2", {}, "Recherche"), h("u", {}), close),
      h("div", { class: "zr-body" }, h("div", { class: "zr-side" }, this.now, this.detail, this.note), this.scroll)));
    this.win.addEventListener("click", (e) => this.click(e.target as HTMLElement));
    this.win.addEventListener("dblclick", (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>(".zr-card.possible")?.dataset.id;
      if (id) this.launch(id);
    });
    this.win.addEventListener("focusin", (e) => this.pick(e.target as HTMLElement));
    host.append(this.win, this.mini);
    this.mini.addEventListener("click", () => this.open());
  }

  get isOpen(): boolean {
    return !this.win.hidden;
  }

  setScale(s: number): void {
    this.scale = s;
    this.sign = "";
  }

  open(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    this.win.hidden = false;
    this.note.textContent = "";
    this.sign = "";
    // what is running, else the first that can start
    const kind = (k: CardKind) => rules.unlocks.find((u) => cardStatus(s, rules, u, (c, v) => say(rules, c, v)).kind === k)?.id;
    this.selected = kind("running") ?? kind("possible") ?? this.selected;
    this.update();
    this.win.querySelector<HTMLElement>(".zr-card.sel")?.scrollIntoView({ block: "center", inline: "center" });
  }

  close(): void {
    this.win.hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private pick(t: HTMLElement): void {
    const id = t.closest<HTMLElement>("[data-id]")?.dataset.id;
    if (id && id !== this.selected) {
      this.selected = id;
      this.note.textContent = "";
      this.drawDetail();
    }
  }

  private launch(id: string): void {
    this.note.textContent = this.d.start(id);
    this.note.className = this.note.textContent ? "zr-note bad" : "zr-note";
    this.sign = "";
    this.update();
  }

  private click(t: HTMLElement): void {
    if (t.closest("[data-close]")) return this.close();
    const b = t.closest<HTMLElement>("[data-start]");
    if (b?.dataset.start) this.launch(b.dataset.start);
    else this.pick(t);
  }

  /** Once per frame: the small bar, and the window when what it shows has changed. */
  update(): void {
    const rules = this.d.rules(), s = this.d.state();
    const run = rules && s ? runningProgress(s, rules) : null;
    const mini = JSON.stringify(run ? [run.id, Math.round(run.progress * 200), run.fed] : null);
    if (mini !== this.miniSign) {
      this.miniSign = mini;
      this.mini.hidden = !run;
      if (run) {
        this.mini.replaceChildren(
          this.icon(run.id, "zr-pic"),
          h("span", { class: "zm-mini-t" }, run.name),
          h("span", { class: "zm-mini-n" }, `${run.fed} / ${run.need}`),
          h("span", { class: "zm-bar" }, h("i", { style: { width: `${Math.round(run.progress * 100)}%` } })),
        );
      }
    }
    if (!this.isOpen || !rules || !s) return;
    const sign = JSON.stringify([s.inventory, s.unlocks, s.research?.unlock, s.research?.fed, s.kept, rules.unlocks.map((u) => u.id), this.scale]);
    if (sign !== this.sign) {
      this.sign = sign;
      this.draw(rules, s);
    }
    // what moves all the time: only the width of the bars, the tiles are not made again
    this.win.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
      el.style.width = `${Math.round((run?.progress ?? 0) * 100)}%`;
    });
  }

  private icon(id: string, cls: string): HTMLElement {
    return h("i", { class: cls, style: { "background-image": `url(${iconUrl(id)})` } });
  }

  private draw(rules: Rules, s: GameState): void {
    const lay = layoutTree(rules.unlocks), k = this.scale;
    const w = TILE_W * k, ht = TILE_H * k, gx = GAP_X * k, gy = GAP_Y * k;
    // the columns of the layout go down the window, its rows across
    const pos = new Map(lay.nodes.map((n) => [n.id, { x: n.row * (w + gx), y: n.col * (ht + gy) }]));
    const width = Math.max(1, lay.rows) * (w + gx) - gx, height = Math.max(1, lay.cols) * (ht + gy) - gy;
    const kinds = new Map<string, CardKind>();
    const tiles = rules.unlocks.map((u) => {
      const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v));
      kinds.set(u.id, st.kind);
      return this.tile(u, st.kind, pos.get(u.id)!, w, ht);
    });
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "zr-links");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    // the ties already open are drawn last, over the others
    for (const l of [...lay.links].sort((a, b) => Number(kinds.get(a.from) === "known") - Number(kinds.get(b.from) === "known"))) {
      const a = pos.get(l.from)!, b = pos.get(l.to)!;
      const x1 = a.x + w / 2, y1 = a.y + ht, x2 = b.x + w / 2, y2 = b.y, my = y2 - gy / 2;
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", `M${x1},${y1} V${my} H${x2} V${y2}`);
      p.setAttribute("class", `zr-link ${kinds.get(l.from) === "known" ? "on" : ""}`);
      svg.append(p);
    }
    this.tree.style.width = `${width}px`;
    this.tree.style.height = `${height}px`;
    this.tree.replaceChildren(svg, ...tiles);
    if (!rules.unlocks.some((u) => u.id === this.selected)) this.selected = (rules.unlocks.find((u) => s.research?.unlock === u.id) ?? rules.unlocks[0])?.id ?? "";
    const run = runningProgress(s, rules);
    this.now.classList.toggle("none", !run);
    this.now.dataset.id = run?.id ?? "";
    this.now.replaceChildren(...(run
      ? [this.icon(run.id, "zr-pic"), h("div", {}, h("b", {}, run.name), h("span", { class: "zm-bar" }, h("i", { dataset: { live: "1" } })), h("span", {}, `${run.fed} / ${run.need}`))]
      : [h("span", {}, "Aucune recherche en cours")]));
    this.drawDetail();
  }

  private tile(u: UnlockDef, kind: CardKind, p: { x: number; y: number }, w: number, ht: number): HTMLElement {
    return h("article", { class: `zr-card ${kind}${u.id === this.selected ? " sel" : ""}`, dataset: { id: u.id }, tabIndex: 0, title: u.auto && kind !== "known" ? `${u.name} · vient toute seule` : `${u.name} · ${KIND_NAME[kind]}`,
      style: { left: `${p.x}px`, top: `${p.y}px`, width: `${w}px`, height: `${ht}px` } },
      h("div", { class: "zr-face" }, this.icon(u.id, "zr-icon"), kind === "known" ? h("em", {}, "✓") : null, kind === "running" ? h("span", { class: "zm-bar" }, h("i", { dataset: { live: "1" } })) : null),
      h("div", { class: "zr-pay" }, ...u.cost.map((c) => this.icon(c.id, "zr-in"))));
  }

  /** The left side: all that is known of the research chosen. */
  private drawDetail(): void {
    const rules = this.d.rules(), s = this.d.state(), u = rules?.unlocks.find((x) => x.id === this.selected);
    this.win.querySelectorAll<HTMLElement>(".zr-card").forEach((c) => c.classList.toggle("sel", c.dataset.id === this.selected));
    if (!rules || !s || !u) return this.detail.replaceChildren();
    const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v)), fed = (s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id]) ?? {};
    const builds = (u.effects.builds ?? []).map((id) => rules.builds.find((b) => b.id === id)).filter((b) => !!b);
    const texts = unlockedBy(rules, u).filter((t) => !builds.some((b) => b.name === t)), next = opensNext(rules, u.id);
    const line = (pic: string, text: string, n = "", cls = "") => h("div", { class: `zr-line ${cls}` }, h("i", { style: { "background-image": `url(${pic})` } }), h("span", {}, text), n ? h("b", {}, n) : null);
    this.detail.replaceChildren(
      h("h3", { class: st.kind }, u.name, h("span", { class: "zr-kind" }, KIND_NAME[st.kind])),
      h("div", { class: "zr-top" }, this.icon(u.id, `zr-big ${st.kind}`), h("p", {}, u.text)),
      h("h4", {}, "Coût"),
      ...u.cost.map((c, i) => {
        const got = Math.min(c.n, st.kind === "known" ? c.n : st.have[i] + (fed[c.id] ?? 0));
        return line(iconUrl(c.id), nameOf(rules, c.id), `${got} / ${c.n}`, got >= c.n ? "ok" : "no");
      }),
      line(iconUrl("ui_time"), "Temps", `${u.seconds * u.cost.reduce((n, c) => n + c.n, 0)} s`),
      h("h4", {}, "Effets"),
      ...builds.map((b) => line(buildIconUrl(b), b.name)),
      ...texts.map((t) => line(iconUrl(u.id), t)),
      ...(next.length ? [h("h4", {}, "Ouvre ensuite"), h("div", { class: "zr-next" }, ...next.map((x) => h("button", { type: "button", dataset: { id: x.id }, title: x.name }, this.icon(x.id, "zr-pic"))))] : []),
      h("div", { class: "zr-go" }, st.kind === "possible" ? h("button", { type: "button", dataset: { start: u.id } }, "Lancer la recherche") : h("p", {}, st.kind === "blocked" ? st.reason : st.kind === "running" ? "Les pièces sont prises dans ton sac." : "Déjà découverte.")),
    );
  }
}
