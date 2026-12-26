/// <reference lib="dom" />
/**
 * La fenêtre de recherche (touche T) et la petite barre de la recherche en cours, en haut de l'écran de jeu.
 * L'arbre est dessiné à partir des données (`rules.unlocks`) : le placement vient de researchTree.ts.
 * Elle montre l'état du jeu et demande l'action `research` ; elle ne change rien elle-même.
 */
import { missingBuilds } from "@iso-engine/game/research.ts";
import { buildPicture, picturesStamp } from "./buildPictures.ts";
import { h } from "../dom.ts";
import { lessonSeconds } from "@iso-engine/game/research.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { researchWait } from "@iso-engine/game/researchWait.ts";
import { goalLine, goalRows, goalTitle, waitText } from "./researchPanel.ts";
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import type { BuildDef, GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { clampView, fitZoom, lookAt, type View, zoomAt } from "./treeView.ts";
import { ageOf, ancestorsOf, boxOf, partWait, cardStatus, type BoxPart, type CardKind, type CardStatus, type Rect, type TreeNode, firstToDo, layoutTree, TREE_SIZES, looseBuilds, boxCount, type Box, choiceCount, groupText, isGroup, piecesOf, frameRole, ROLE_WORD, nextUseful, opensNext, placeTree, runningProgress, unlockedBy } from "./researchTree.ts";

/** Ce que la fenêtre demande au jeu. */
export interface ResearchDeps {
  rules(): Rules | null;
  state(): GameState | null;
  /** Lance la recherche ; rend le texte du refus, ou "" si c'est parti. */
  start(id: string): string;
  /** Takes this build in hand, as the build menu does. */
  build(id: string): void;
}

const KIND_NAME: Record<CardKind, string> = { known: "Découverte", running: "En cours", possible: "Possible", blocked: "Bloquée" };

/** The picture of a research: what it opens (its first building, else its first ore), else the research's own. */
export function unlockPicture(rules: Rules, u: UnlockDef): string {
  const b = rules.builds.find((x) => x.id === u.effects.builds?.[0]), ore = u.effects.ores?.[0];
  return b ? (b.grows ? buildPicture(b) : buildIconUrl(b)) : iconUrl(ore ?? u.id);
}
/** A tile of the tree and the room between two tiles, in pixels, for a text at 100 %. */
const { w: TILE_W, h: TILE_H, gx: GAP_X, gy: GAP_Y, title: BAND_TITLE } = TREE_SIZES;

/**
 * The window of the researches (key T). It opens on the one research to do next: the picture of what it opens, its
 * price in pictures, one button. "Tout voir" shows the tree beside it, one square tile per research.
 */
export class ResearchUi {
  readonly win = h("div", { class: "zm-research zm-modal-layer", hidden: true });
  readonly mini = h("div", { class: "zm-mini", hidden: true });
  private now = h("div", { class: "zr-now" });
  private tree = h("div", { class: "zr-tree" });
  private scroll = h("div", { class: "zr-scroll" }, this.tree,
    h("div", { class: "zr-zoom" }, ...([["+", "in", "Zoomer"], ["−", "out", "Dézoomer"], ["⤢", "fit", "Voir tout l’arbre"]] as const).map(([text, zoom, label]) =>
      h("button", { type: "button", dataset: { zoom }, title: label, attrs: { "aria-label": label } }, text))));
  /** Where the tree is looked at: kept for the session (undefined: not looked at yet). */
  private view?: View;
  private size = { w: 0, h: 0 };
  /** A drag just moved the view: its click selects nothing. */
  private dragged = false;
  private detail = h("div", { class: "zr-detail" });
  private note = h("div", { class: "zr-note" });
  /** Why the research running waits, and the vials of each colour. */
  private wait = h("div", { class: "zr-wait", hidden: true });
  private waitSign = "";
  /** The way to the next age, one line until it is opened (the same part as in a school's window). */
  private goal = h("details", { class: "zr-goal", hidden: true });
  private selected = "";
  private all = false;
  private more = false;
  private allButton = h("button", { type: "button", class: "zr-all", dataset: { all: "1" } });
  private sign = "";
  private miniSign = "";
  private scale = 1;

  constructor(host: HTMLElement, private d: ResearchDeps) {
    const close = h("button", { type: "button", class: "zr-x", dataset: { close: "1" }, attrs: { "aria-label": "Fermer" } }, "✕");
    this.win.append(h("section", { class: "zm-panel zr-panel", attrs: { role: "dialog", "aria-label": "Recherche" } },
      h("header", { class: "zr-head" }, h("h2", {}, "Recherche"), h("u", {}), this.allButton, close),
      h("div", { class: "zr-body" }, h("div", { class: "zr-side" }, this.now, this.wait, this.goal, this.detail, this.note), this.scroll)));
    this.win.addEventListener("click", (e) => this.click(e.target as HTMLElement));
    this.win.addEventListener("dblclick", (e) => {
      const t = e.target as HTMLElement;
      const id = t.closest(".zr-part.no") ? undefined : t.closest<HTMLElement>(".zr-card.possible")?.dataset.id;
      if (id) this.launch(id);
    });
    // hovering a tile shows what comes before it; leaving it gives the chosen one back
    this.tree.addEventListener("mouseover", (e) => this.highlight((e.target as HTMLElement).closest<HTMLElement>(".zr-card")?.dataset.id ?? this.selected));
    this.tree.addEventListener("mouseleave", () => this.highlight(this.selected));
    this.win.addEventListener("focusin", (e) => this.pick(e.target as HTMLElement));
    this.listen();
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

  /** `id`: opened on this research (from a building's window). */
  open(id?: string): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    this.win.hidden = false;
    // a page whose tabs show what is open listens
    globalThis.dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: true }));
    this.note.textContent = "";
    this.sign = this.waitSign = "";
    this.all = false;
    this.selected = id ?? nextUseful(s, rules, (c, v) => say(rules, c, v))?.id ?? this.selected;
    this.update();
  }

  close(): void {
    this.win.hidden = true;
    globalThis.dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: false }));
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** The wheel and a pinch zoom round the pointer, a drag moves the tree; the map behind hears none of it. */
  private listen(): void {
    this.win.addEventListener("wheel", (e) => {
      e.stopPropagation();
      if (!this.all || !this.scroll.contains(e.target as Node)) return;
      e.preventDefault();
      const r = this.scroll.getBoundingClientRect();
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 16 : 1) * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    const fingers = new Map<number, { x: number; y: number }>();
    let from = { x: 0, y: 0 };
    this.scroll.addEventListener("pointerdown", (e) => {
      this.dragged = false;
      if ((e.target as HTMLElement).closest(".zr-zoom")) return;
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      from = { x: e.clientX, y: e.clientY };
    });
    this.scroll.addEventListener("pointermove", (e) => {
      const last = fingers.get(e.pointerId);
      if (!last || !this.view) return;
      if (!this.dragged && fingers.size === 1 && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return;
      if (!this.dragged) this.scroll.setPointerCapture(e.pointerId);
      this.dragged = true;
      const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!other) return this.show({ ...this.view, x: this.view.x + e.clientX - last.x, y: this.view.y + e.clientY - last.y });
      const r = this.scroll.getBoundingClientRect();
      this.zoom(Math.hypot(e.clientX - other.x, e.clientY - other.y) / (Math.hypot(last.x - other.x, last.y - other.y) || 1), (e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top);
    });
    for (const type of ["pointerup", "pointercancel"] as const) this.scroll.addEventListener(type, (e) => fingers.delete(e.pointerId));
    // pressing on the tree neither focuses a tile (which would choose it) nor selects text: the click chooses
    this.scroll.addEventListener("mousedown", (e) => e.preventDefault());
    // a focused tile must not scroll the viewport: the view is the transform alone
    this.scroll.addEventListener("scroll", () => (this.scroll.scrollLeft = this.scroll.scrollTop = 0));
    globalThis.addEventListener("keydown", (e: KeyboardEvent) => {
      const factor = e.key === "+" || e.key === "=" ? 1.25 : e.key === "-" ? 0.8 : 0;
      if (!factor || e.ctrlKey || e.metaKey || !this.isOpen || !this.all) return;
      e.preventDefault();
      e.stopPropagation();
      this.zoom(factor);
    }, { capture: true });
  }

  private get port() {
    return { w: this.scroll.clientWidth, h: this.scroll.clientHeight };
  }

  private show(v: View): void {
    this.view = clampView(v, this.size, this.port);
    this.tree.style.transform = `translate(${this.view.x}px, ${this.view.y}px) scale(${this.view.z})`;
  }

  /** Zooms round a point of the viewport (its middle by default). */
  private zoom(factor: number, x = this.port.w / 2, y = this.port.h / 2): void {
    if (this.view) this.show(zoomAt(this.view, factor, x, y, this.size, this.port));
  }

  /** The tree as it was left; the first time, at reading size on the research chosen. */
  private look(): void {
    if (!this.all) return;
    const card = this.tree.querySelector<HTMLElement>(".zr-card.sel");
    this.show(this.view ?? lookAt(card ? card.offsetLeft + card.offsetWidth / 2 : 0, card ? card.offsetTop + card.offsetHeight / 2 : 0, 1, this.size, this.port));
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
    if (this.dragged && this.scroll.contains(t)) return void (this.dragged = false);
    if (t.closest("[data-close]")) return this.close();
    if (t.closest("[data-all]")) {
      this.all = !this.all;
      this.sign = "";
      this.update();
      return;
    }
    const zoom = t.closest<HTMLElement>("[data-zoom]")?.dataset.zoom;
    if (zoom === "fit") return this.show({ x: 0, y: 0, z: fitZoom(this.size, this.port) });
    if (zoom) return this.zoom(zoom === "in" ? 1.25 : 0.8);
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
    this.drawLive(rules, s);
    const sign = JSON.stringify([s.inventory, s.unlocks, s.research?.unlock, s.research?.fed, s.kept, rules.unlocks.map((u) => u.id), this.scale, this.all, s.age, picturesStamp()]);
    if (sign !== this.sign) {
      this.sign = sign;
      this.draw(rules, s);
    }
    // what moves all the time: only the width of the bars, the tiles are not made again
    this.win.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
      el.style.width = `${Math.round((run?.progress ?? 0) * 100)}%`;
    });
  }

  /** Looked at once a second of game, and when the research or the bag changes: not each frame. */
  private drawLive(rules: Rules, s: GameState): void {
    const sign = JSON.stringify([Math.floor(s.time), s.research?.unlock, s.research?.fed, s.studies, s.unlocks, s.age, s.inventory]);
    // a button being pressed is not taken away from under the pointer
    if (sign === this.waitSign || this.goal.querySelector("button:active")) return;
    this.waitSign = sign;
    this.drawGoal(rules, s);
    const w = researchWait(s, rules);
    this.wait.hidden = !w;
    if (!w) return this.wait.replaceChildren();
    const { text, bad } = waitText(w);
    this.wait.replaceChildren(
      h("p", { class: bad ? "zr-note bad" : "zr-note" }, text),
      ...w.colours.map((c) => h("p", { class: "zr-note" }, `${c.name} ${c.used} / ${c.need} · études ${c.school} · sac ${c.bag} · réserves ${c.depot}`)),
    );
  }

  private drawGoal(rules: Rules, s: GameState): void {
    const g = ageGoal(s, rules);
    this.goal.hidden = !g;
    if (!g) return this.goal.replaceChildren();
    const place = (build: string) => {
      this.close();
      this.d.build(build);
    };
    this.goal.replaceChildren(h("summary", {}, goalLine(g)), h("h3", {}, goalTitle(g)), ...goalRows(s, rules, g, place));
  }

  private icon(id: string, cls: string): HTMLElement {
    return h("i", { class: cls, style: { "background-image": `url(${iconUrl(id)})` } });
  }

  private draw(rules: Rules, s: GameState): void {
    this.win.classList.toggle("one", !this.all);
    this.allButton.textContent = this.all ? "Retour" : "Tout voir";
    const k = this.scale;
    const w = TILE_W * k, ht = TILE_H * k;
    const lay = layoutTree(rules);
    const at = placeTree(lay, { w, h: ht, gx: GAP_X * k, gy: GAP_Y * k, title: BAND_TITLE * k });
    const kinds = new Map<string, CardKind>();
    const tiles = lay.nodes.map((n) => {
      const p = at.pos.get(n.id)!;
      if (n.build) return this.plainTile(s, rules.builds.find((b) => b.id === n.build)!, p, n.frame!);
      const u = rules.unlocks.find((x) => x.id === n.id)!, st = cardStatus(s, rules, u, (c, v) => say(rules, c, v));
      kinds.set(u.id, st.kind);
      const refs = at.paths.filter((l) => l.tag && l.to === u.id).map((l) => rules.unlocks.find((x) => x.id === l.from)!);
      return this.tile(s, u, st, p, ageOf(rules, u) > s.age, n, refs);
    });
    const blocks = [
      ...at.frames.map((f) => h("div", { class: `zr-frame ${kinds.get(f.id) === "known" ? "known" : kinds.get(f.id) === "possible" || kinds.get(f.id) === "running" ? "ready" : ""}`, style: { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` } })),
      ...at.others.map((f) => h("div", { class: "zr-others", style: { left: `${f.x}px`, top: `${f.y - 8 * k}px`, width: `${f.w}px` } }, h("span", {}, "Améliorations et autres"))),
    ];
    const frames = at.bands.map((b) => h("div", { class: `zr-band${b.age === s.age ? " now" : b.age > s.age ? " later" : ""}`, style: { top: `${b.y}px`, width: `${at.width}px`, height: `${b.height}px` } }));
    const titles = at.bands.map((b) => {
      const name = rules.ages.find((a) => a.id === b.age)?.name.replace(" : ", " · ") ?? `Âge ${b.age}`;
      const note = b.age === s.age ? "Tu es ici" : b.age > s.age ? say(rules, "ui_opens_age", { n: b.age }) : "";
      return h("div", { class: `zr-age${b.age === s.age ? " now" : ""}`, style: { top: `${b.y + 4 * k}px` } }, h("b", {}, name), note ? h("span", {}, note) : null);
    });
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "zr-links");
    svg.setAttribute("width", String(at.width));
    svg.setAttribute("height", String(at.height));
    // the ties already open are drawn last, over the others
    for (const l of [...at.paths].sort((a, b) => Number(kinds.get(a.from) === "known") - Number(kinds.get(b.from) === "known"))) {
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", l.d);
      p.setAttribute("class", `zr-link ${kinds.get(l.from) === "known" ? "on" : ""}${l.tag ? " ref" : ""}`);
      p.setAttribute("data-from", l.from);
      p.setAttribute("data-to", l.to);
      svg.append(p);
    }
    this.tree.style.width = `${at.width}px`;
    this.tree.style.height = `${at.height}px`;
    this.tree.replaceChildren(...frames, ...blocks, svg, ...titles, ...tiles);
    this.size = { w: at.width, h: at.height };
    if (!rules.unlocks.some((u) => u.id === this.selected)) this.selected = (rules.unlocks.find((u) => s.research?.unlock === u.id) ?? rules.unlocks[0])?.id ?? "";
    const run = runningProgress(s, rules);
    this.now.hidden = !run;
    this.now.dataset.id = run?.id ?? "";
    this.now.replaceChildren(...(run
      ? [this.icon(run.id, "zr-pic"), h("div", {}, h("b", {}, run.name), h("span", { class: "zm-bar" }, h("i", { dataset: { live: "1" } })), h("span", {}, `${run.fed} / ${run.need}`))]
      : []));
    this.drawDetail();
    this.look();
  }

  private picture(u: UnlockDef, cls: string): HTMLElement {
    return h("i", { class: cls, style: { "background-image": `url(${unlockPicture(this.d.rules()!, u)})` } });
  }

  private tile(s: GameState, u: UnlockDef, st: CardStatus, p: Rect, later: boolean, n: TreeNode, refs: UnlockDef[]): HTMLElement {
    const rules = this.d.rules()!, box = boxOf(rules, u), kind = st.kind;
    // in a frame, the big one is the wide tile; the others say which of the needed buildings they open
    const big = box && n.frame === u.id;
    const asks = box ? [] : looseBuilds(rules, u).map((id) => rules.builds.find((b) => b.id === id)).filter((b) => !!b);
    const asked = asks.length ? `Demande : ${asks.map((b) => b.name).join(", ")}` : "";
    const which = (n.opens?.length ?? 0) > 1 ? n.opens!.join(", ") : "";
    // a group counts what was chosen in it, never as something asked for
    const got = !big ? undefined : isGroup(u) ? choiceCount(s, box) : boxCount(s, u, box), count = got?.total ? `${got.done} / ${got.total}${isGroup(u) ? " au choix" : ""}` : "";
    const role = frameRole(rules, n);
    // a research that opens no building in a frame: it is of the big one
    const holder = n.frame && !big && !n.opens?.length ? rules.unlocks.find((x) => x.id === n.frame) : undefined;
    const title = u.auto && kind !== "known" ? `${u.name} · vient toute seule` : `${u.name} · ${KIND_NAME[kind]}`;
    return h("article", { class: `zr-card ${kind}${big ? " zr-big-one" : ""}${later && kind !== "known" ? " later" : ""}${u.id === this.selected ? " sel" : ""}`, dataset: { id: u.id }, tabIndex: 0,
      title: [title, which && `Ouvre : ${which}`, refs.length && `Après : ${refs.map((x) => x.name).join(", ")}`, holder && (role === "any" ? `Au choix dans ${holder.name}` : `Demandée par ${holder.name}`), big && kind === "blocked" ? st.reason : ""].filter(Boolean).join(" · "),
      style: { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` } },
      h("div", { class: "zr-face" },
        // a parent too far for a line is named here
        refs.length ? h("div", { class: "zr-refs" }, ...refs.map((x) => h("span", { title: `Après : ${x.name}` }, this.picture(x, "zr-ref"), refs.length > 1 ? null : x.name))) : null,
        this.picture(u, "zr-icon"),
        asks.length ? h("div", { class: "zr-asks", title: asked }, ...asks.map((b) => h("i", { style: { "background-image": `url(${b.grows ? buildPicture(b) : buildIconUrl(b)})` } }))) : null,
        which ? h("span", { class: "zr-which" }, which) : null,
        count ? h("span", { class: "zr-count" }, count) : null,
        role ? h("span", { class: `zr-role ${role}` }, ROLE_WORD[role]) : null,
        kind === "known" ? h("em", {}, "✓") : null, kind === "running" ? h("span", { class: "zm-bar" }, h("i", { dataset: { live: "1" } })) : null),
      h("div", { class: "zr-name" }, u.name),
      h("div", { class: "zr-pay" }, ...u.cost.map((c) => this.icon(c.id, "zr-in"))));
  }

  /** A needed building that no research opens: a tile with no price. */
  private plainTile(s: GameState, b: BuildDef, p: Rect, frame: string): HTMLElement {
    const open = b.age <= s.age, state = open ? "Déjà ouvert" : `Âge ${b.age}`;
    const role = frameRole(this.d.rules()!, { id: `${frame}:${b.id}`, frame, build: b.id });
    return h("article", { class: `zr-card plain ${open ? "known" : "blocked"}`, dataset: { part: frame }, title: `${b.name} · ${state}`, style: { left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` } },
      h("div", { class: "zr-face" }, h("i", { class: "zr-icon", style: { "background-image": `url(${buildIconUrl(b)})` } }), open ? h("em", {}, "✓") : null, role ? h("span", { class: `zr-role ${role}` }, ROLE_WORD[role]) : null),
      h("div", { class: "zr-name" }, b.name),
      h("div", { class: "zr-pay" }, h("small", {}, state)));
  }

  /** The conditions of a big research. A group says its rule, what it does need, and what is a choice. */
  private boxed(s: GameState, u: UnlockDef, box: Box): HTMLElement {
    if (!isGroup(u)) {
      const { done, total } = boxCount(s, u, box);
      return h("div", { class: "zr-builds" }, h("p", {}, `${box.build.name} · ${done} / ${total}`), this.parts(s, box.parts, box.needs));
    }
    const { done, total } = choiceCount(s, box);
    return h("div", { class: "zr-builds" }, h("p", {}, box.build.name), h("p", { class: "zr-rule" }, groupText(s, this.d.rules()!, u, box)),
      ...(box.needs.length ? [h("p", { class: "zr-sub" }, "Il faut d’abord"), this.parts(s, [], box.needs)] : []),
      h("p", { class: "zr-sub" }, `Au choix${total ? ` : ${done} / ${total}` : ""}`), this.parts(s, box.parts, box.group));
  }

  /** What a big building asks for, in the detail pane. One not open yet is dimmed, and a click shows its research. */
  private parts(s: GameState, parts: BoxPart[], needs: UnlockDef[]): HTMLElement {
    const researches = needs.map((u) => {
      const wait = !s.unlocks.includes(u.id);
      return h("div", { class: wait ? "zr-part no" : "zr-part", title: wait ? `${u.name} · Recherche à faire` : u.name, dataset: wait ? { id: u.id } : {} },
        this.picture(u, "zr-pic"), h("span", {}, u.name));
    });
    return h("div", { class: "zr-parts" }, ...researches, ...parts.map((x) => {
      const wait = partWait(s, x);
      return h("div", { class: wait ? "zr-part no" : "zr-part", title: wait ? `${x.name} · ${wait}` : x.name, dataset: wait && x.gate ? { id: x.gate.id } : {} },
        h("i", { style: { "background-image": `url(${buildIconUrl(x.build)})` } }), h("span", {}, x.name));
    }));
  }

  /** Lights a research, all that comes before it, what comes right after and their links; the rest is dimmed. */
  private highlight(id: string): void {
    const rules = this.d.rules(), u = rules?.unlocks.find((x) => x.id === id);
    const way = rules && u ? ancestorsOf(rules, u) : new Set<string>();
    const next = new Set(rules && u ? opensNext(rules, u.id).map((x) => x.id) : []);
    // what a group holds is lit with it, asked for or not
    const inside = new Set(rules ? layoutTree(rules).nodes.filter((n) => n.frame === id && !n.build).map((n) => n.id) : []);
    this.tree.classList.toggle("focus", way.size > 0 || next.size > 0 || !!(rules && u && boxOf(rules, u)));
    this.tree.querySelectorAll<HTMLElement>(".zr-card").forEach((c) => {
      // the plain tiles of a frame are on the way when the big one is
      c.classList.toggle("anc", way.has(c.dataset.id!) || next.has(c.dataset.id!) || c.dataset.part === id || way.has(c.dataset.part!) || inside.has(c.dataset.id!));
      c.classList.toggle("lit", c.dataset.id === id);
    });
    this.tree.querySelectorAll(".zr-link").forEach((p) => {
      p.classList.toggle("near", p.getAttribute("data-from") === id || p.getAttribute("data-to") === id);
      p.classList.toggle("anc", way.has(p.getAttribute("data-from")!) && (way.has(p.getAttribute("data-to")!) || p.getAttribute("data-to") === id));
    });
  }

  /** The research chosen: what it opens, its price in pictures, one button. Its words are behind "Plus". */
  private drawDetail(): void {
    const rules = this.d.rules(), s = this.d.state(), u = rules?.unlocks.find((x) => x.id === this.selected);
    this.win.querySelectorAll<HTMLElement>(".zr-card").forEach((c) => c.classList.toggle("sel", c.dataset.id === this.selected));
    this.highlight(this.selected);
    if (!rules || !s || !u) return this.detail.replaceChildren();
    const st = cardStatus(s, rules, u, (c, v) => say(rules, c, v)), fed = (s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id]) ?? {};
    const builds = (u.effects.builds ?? []).map((id) => rules.builds.find((b) => b.id === id)).filter((b) => !!b);
    const lack = missingBuilds(s, rules, u), box = boxOf(rules, u);
    const next = opensNext(rules, u.id), pic = (url: string, cls: string, title: string) => h("i", { class: cls, title, style: { "background-image": `url(${url})` } });
    const price = u.cost.map((c, i) => {
      const got = Math.min(c.n, st.kind === "known" ? c.n : st.have[i] + (fed[c.id] ?? 0));
      return h("span", { class: got >= c.n ? "ok" : "no", title: nameOf(rules, c.id) }, pic(iconUrl(c.id), "zr-pic", nameOf(rules, c.id)), h("b", {}, `${got} / ${c.n}`));
    });
    const later = st.kind === "blocked" && ageOf(rules, u) > s.age;
    const need = later ? undefined : firstToDo(s, rules, u);
    const go = st.kind === "possible" ? [h("button", { type: "button", dataset: { start: u.id } }, "Chercher")]
      : st.kind === "running" ? [h("p", {}, "Ça prend dans ton sac.")]
      : st.kind === "known" ? [h("p", {}, "Tu sais déjà.")]
      : need && !u.auto ? [h("button", { type: "button", dataset: { id: need.id }, title: st.reason }, "Voir d'abord ça"), this.picture(need, "zr-pic")]
      : [h("p", { title: st.reason }, later ? st.reason : u.auto ? "Elle vient toute seule." : box && lack.length ? st.reason : lack.length ? "Ouvre d’abord ces bâtiments." : "Pas encore possible.")];
    const more = h("details", { class: "zr-more", open: this.more }, h("summary", {}, "Plus"),
      h("p", {}, u.text), ...unlockedBy(rules, u).map((t) => h("p", {}, t)), ...piecesOf(rules, u).map((t) => h("p", {}, `Morceaux en plus, ${t}`)), u.auto && st.reason ? h("p", {}, st.reason) : null);
    more.addEventListener("toggle", () => (this.more = more.open));
    this.detail.replaceChildren(
      h("h3", { class: st.kind, title: KIND_NAME[st.kind] }, u.name),
      h("div", { class: "zr-opens" }, ...(builds.length ? builds.map((b) => pic(b.grows ? buildPicture(b) : buildIconUrl(b), "zr-big", b.name)) : [this.picture(u, "zr-big")])),
      h("div", { class: "zr-price" }, ...price, h("span", {}, pic(iconUrl("ui_time"), "zr-pic", "Temps"), h("b", {}, `${Math.ceil(lessonSeconds(s, rules, u))} s`))),
      // the single buildings it is made of: each one done or still to open
      ...(box ? [this.boxed(s, u, box)]
        : (u.needsBuilds?.length || u.needs?.length) && st.kind !== "known" ? [h("div", { class: "zr-builds" }, h("p", {}, "Il faut d’abord :"), ...(u.needs ?? []).map((id) => {
        const ok = s.unlocks.includes(id);
        return h("p", { class: ok ? "ok" : "no" }, `${ok ? "✓" : "✗"} ${rules.unlocks.find((x) => x.id === id)?.name ?? id}`);
      }), ...(u.needsBuilds ?? []).map((id) => {
        const b = rules.builds.find((x) => x.id === id), no = lack.includes(id);
        const gate = no ? rules.unlocks.find((x) => x.effects.builds?.includes(id) && !s.unlocks.includes(x.id)) : undefined;
        return h("p", { class: no ? "no" : "ok" }, `${no ? "✗" : "✓"} ${b?.name ?? id}`, gate ? ` (recherche : ${gate.name})` : no && b && b.age > s.age ? ` (âge ${b.age})` : "");
      }))] : []),
      h("div", { class: "zr-go" }, ...go),
      ...(next.length ? [h("div", { class: "zr-next" }, h("em", {}, "\u2192"), ...next.map((x) => h("button", { type: "button", dataset: { id: x.id }, title: x.name }, this.picture(x, "zr-pic"))))] : []),
      more,
    );
  }
}
