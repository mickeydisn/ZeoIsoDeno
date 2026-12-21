/// <reference lib="dom" />
/**
 * La fenêtre de recherche (touche T) et la petite barre de la recherche en cours, en haut de l'écran de jeu.
 * L'arbre est dessiné à partir des données (`rules.unlocks`) : le placement vient de researchTree.ts.
 * Elle montre l'état du jeu et demande l'action `research` ; elle ne change rien elle-même.
 */
import { h } from "../../../../libs/web/dom.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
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
/** Taille d'une carte et espace entre cartes, en pixels, pour un texte à 100 %. */
const CARD_W = 262, CARD_H = 150, GAP_X = 52, GAP_Y = 18;

export class ResearchUi {
  readonly win = h("div", { class: "zm-research zm-modal-layer", hidden: true });
  readonly mini = h("div", { class: "zm-mini", hidden: true });
  private tree = h("div", { class: "zr-tree" });
  private detail = h("div", { class: "zr-detail" });
  private note = h("div", { class: "zr-note" });
  private selected = "";
  private sign = "";
  private miniSign = "";
  private scale = 1;

  constructor(host: HTMLElement, private d: ResearchDeps) {
    const close = h("button", { type: "button", class: "zm-btn small", dataset: { close: "1" } }, "Fermer (T)");
    this.win.append(h("section", { class: "zm-panel zr-panel", attrs: { role: "dialog", "aria-label": "Recherche" } },
      h("header", { class: "zr-head" }, h("h2", {}, "Recherche"), h("p", {}, "Les pièces sont prises dans ton sac, une par une. Tu peux changer de recherche : rien n'est perdu."), close),
      h("div", { class: "zr-scroll" }, this.tree),
      this.detail, this.note));
    this.win.addEventListener("click", (e) => this.click(e.target as HTMLElement));
    this.win.addEventListener("pointerover", (e) => this.hover(e.target as HTMLElement));
    this.win.addEventListener("focusin", (e) => this.hover(e.target as HTMLElement));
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
    if (!this.d.rules() || !this.d.state()) return;
    this.win.hidden = false;
    this.note.textContent = "";
    this.sign = "";
    this.update();
    this.win.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
  }

  close(): void {
    this.win.hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private hover(t: HTMLElement): void {
    const id = t.closest<HTMLElement>(".zr-card")?.dataset.id;
    if (id && id !== this.selected) {
      this.selected = id;
      this.drawDetail();
    }
  }

  private click(t: HTMLElement): void {
    if (t.closest("[data-close]")) return this.close();
    const b = t.closest<HTMLElement>("[data-start]");
    if (b?.dataset.start) {
      this.note.textContent = this.d.start(b.dataset.start);
      this.note.className = this.note.textContent ? "zr-note bad" : "zr-note";
      this.sign = "";
      this.update();
    } else this.hover(t);
  }

  /** Une fois par image : la petite barre, et la fenêtre si ce qu'elle montre a changé. */
  update(): void {
    const rules = this.d.rules(), s = this.d.state();
    const run = rules && s ? runningProgress(s, rules) : null;
    const mini = JSON.stringify(run ? [run.id, Math.round(run.progress * 200), run.fed] : null);
    if (mini !== this.miniSign) {
      this.miniSign = mini;
      this.mini.hidden = !run;
      if (run) {
        this.mini.replaceChildren(
          h("span", { class: "zm-mini-t" }, `Recherche : ${run.name}`),
          h("span", { class: "zm-mini-n" }, `${run.fed} / ${run.need}`),
          h("span", { class: "zm-bar" }, h("i", { style: { width: `${Math.round(run.progress * 100)}%` } })),
        );
      }
    }
    if (!this.isOpen || !rules || !s) return;
    // les barres qui avancent à chaque instant : la largeur seule bouge, la carte n'est pas refaite
    const sign = JSON.stringify([s.inventory, s.unlocks, s.research?.unlock, s.research?.fed, s.kept, rules.unlocks.map((u) => u.id), this.scale]);
    if (sign !== this.sign) {
      this.sign = sign;
      this.draw(rules, s);
    }
    this.win.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
      el.style.width = `${Math.round((run?.progress ?? 0) * 100)}%`;
    });
  }

  private draw(rules: Rules, s: GameState): void {
    const lay = layoutTree(rules.unlocks), k = this.scale;
    // les cartes grandissent un peu plus vite que le texte (le texte passe à la ligne)
    const w = CARD_W * k, ht = CARD_H * (1 + 1.3 * (k - 1)), gx = GAP_X * k, gy = GAP_Y * k;
    const pos = new Map(lay.nodes.map((n) => [n.id, { x: n.col * (w + gx), y: n.row * (ht + gy) }]));
    const width = Math.max(1, lay.cols) * (w + gx) - gx, height = Math.max(1, lay.rows) * (ht + gy) - gy;
    const kinds = new Map<string, CardKind>();
    const cards = rules.unlocks.map((u) => {
      const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v));
      kinds.set(u.id, st.kind);
      return this.card(rules, s, u, st, pos.get(u.id)!, w, ht);
    });
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "zr-links");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    for (const l of lay.links) {
      const a = pos.get(l.from)!, b = pos.get(l.to)!;
      const x1 = a.x + w, y1 = a.y + ht / 2, x2 = b.x, y2 = b.y + ht / 2, mx = (x1 + x2) / 2;
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`);
      p.setAttribute("class", `zr-link ${kinds.get(l.from) === "known" ? "on" : ""}`);
      svg.append(p);
    }
    this.tree.style.width = `${width}px`;
    this.tree.style.height = `${height}px`;
    this.tree.replaceChildren(svg, ...cards);
    if (!rules.unlocks.some((u) => u.id === this.selected)) {
      this.selected = (rules.unlocks.find((u) => s.research?.unlock === u.id) ?? rules.unlocks[0])?.id ?? "";
    }
    this.drawDetail();
  }

  private chips(rules: Rules, s: GameState, u: UnlockDef, have: number[]): HTMLElement[] {
    const run = s.research?.unlock === u.id ? s.research : null;
    return u.cost.map((c, i) => {
      const got = have[i] + ((run?.fed ?? s.kept?.[u.id])?.[c.id] ?? 0);
      return h("span", { class: got >= c.n ? "ok" : "no", title: nameOf(rules, c.id) },
        h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }), `${got} / ${c.n}`);
    });
  }

  private card(rules: Rules, s: GameState, u: UnlockDef, st: ReturnType<typeof cardStatus>, p: { x: number; y: number }, w: number, ht: number): HTMLElement {
    const gives = unlockedBy(rules, u);
    let foot: HTMLElement;
    if (st.kind === "running") {
      foot = h("div", { class: "zr-foot" }, h("span", { class: "zm-bar" }, h("i", { dataset: { live: "1" }, style: { width: `${Math.round(st.progress * 100)}%` } })));
    } else if (st.kind === "known") foot = h("div", { class: "zr-foot ok" }, "Déjà apprise");
    else if (st.kind === "blocked") foot = h("div", { class: "zr-foot why" }, st.reason);
    else {
      foot = h("div", { class: "zr-foot" },
        h("button", { type: "button", class: "zm-btn small", dataset: { start: u.id }, disabled: !st.canStart, title: st.reason }, "Rechercher"),
        st.reason ? h("span", { class: "why" }, st.reason) : st.missing.length ? h("span", { class: "why" }, `Il manque : ${st.missing.map((m) => `${m.n} ${nameOf(rules, m.id)}`).join(", ")}`) : null);
    }
    return h("article", { class: `zr-card ${st.kind}${u.id === this.selected ? " sel" : ""}`, dataset: { id: u.id }, tabIndex: 0,
      style: { left: `${p.x}px`, top: `${p.y}px`, width: `${w}px`, height: `${ht}px` } },
      h("div", { class: "zr-top" }, h("i", { class: "zr-icon", style: { "background-image": `url(${iconUrl(u.id)})` } }),
        h("div", {}, h("b", {}, u.name), h("span", { class: "zr-kind" }, KIND_NAME[st.kind]))),
      h("div", { class: "zr-gives", title: gives.join(" · ") }, gives.length ? `Donne : ${gives.join(", ")}` : ""),
      h("div", { class: "zr-cost" }, ...this.chips(rules, s, u, st.have)),
      foot);
  }

  /** Le bandeau du bas : tout ce qu'on sait de la carte visée. */
  private drawDetail(): void {
    const rules = this.d.rules(), s = this.d.state();
    const u = rules?.unlocks.find((x) => x.id === this.selected);
    this.win.querySelectorAll(".zr-card").forEach((c) => c.classList.toggle("sel", (c as HTMLElement).dataset.id === this.selected));
    if (!rules || !s || !u) return this.detail.replaceChildren();
    const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v));
    const next = opensNext(rules, u.id).map((x) => x.name);
    this.detail.replaceChildren(
      h("b", {}, u.name), h("span", { class: "zr-kind" }, KIND_NAME[st.kind]),
      h("p", {}, u.text),
      h("p", { class: "dim" },
        `Temps : ${u.seconds} s par pièce.`,
        next.length ? ` Ouvre ensuite : ${next.join(", ")}.` : "",
        st.kind === "blocked" ? ` ${st.reason}` : "",
        st.kind === "possible" && st.missing.length ? ` Il manque : ${st.missing.map((m) => `${m.n} ${nameOf(rules, m.id)}`).join(", ")}.` : ""),
    );
  }
}
