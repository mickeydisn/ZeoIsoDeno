/// <reference lib="dom" />
/**
 * The research window (key T), "Savoir", and the small bar of the running research at the top of the play screen.
 * On top the state of the age (research/ageProgress.ts), then the tree of the researches (research/map.ts) beside the
 * panel of the one chosen (research/side.ts). It shows the state of the game and asks for actions; it changes nothing
 * itself. Drawing it again keeps the zoom, the scroll and the choice.
 */
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../dom.ts";
import { picturesStamp } from "./buildPictures.ts";
import { iconUrl } from "../itemIcons.ts";
import { nextUseful, runningProgress } from "./researchTree.ts";
import { ageProgress } from "./research/ageProgress.ts";
import { nodeAge } from "./research/groups.ts";
import { SavoirMap } from "./research/map.ts";
import { unlockPicture } from "./research/pictures.ts";
import { sidePanel } from "./research/side.ts";
import { researchAge } from "./research/status.ts";

/** What the window asks of the game. */
export interface ResearchDeps {
  rules(): Rules | null;
  state(): GameState | null;
  /** Gives the action to the game; the text of a refusal, or "". */
  act(action: Action): string;
  /** Takes this build in hand, as the build menu does. */
  build(id: string): void;
}

export class ResearchUi {
  readonly win = h("div", { class: "zm-research zm-modal-layer", hidden: true });
  readonly mini = h("div", { class: "zm-mini", hidden: true });
  readonly map: SavoirMap;
  private count = h("small", {});
  private strip = h("div", { class: "sv-striphost" });
  private note = h("p", { class: "sv-alert sv-note", hidden: true });
  private scroll = h("div", { class: "sv-scroll" });
  private foot = h("div", { class: "sv-foot" });
  private sheet = h("div", { class: "sv-sheet", hidden: true });
  private selected = "";
  private detail = false;
  private sign = "";
  private treeSign = "";
  private miniSign = "";
  private scale = 1;
  /** The panel's fold, as the player left it. */
  private folded = { open: false };
  /** A button or a finger is down: nothing is drawn under it. */
  private pressed = false;

  constructor(host: HTMLElement, private d: ResearchDeps) {
    this.map = new SavoirMap({ rules: () => d.rules(), state: () => d.state(), pick: (id) => this.pick(id) });
    const close = h("button", { type: "button", class: "sv-x", attrs: { "aria-label": "Fermer" }, dataset: { close: "1" }, onclick: () => this.close() }, "✕");
    this.win.append(h("section", { class: "zm-panel sv sv-win", attrs: { role: "dialog", "aria-label": "Savoir" } },
      h("header", { class: "sv-headbar" }, h("h2", { class: "sv-h1" }, "Savoir"), this.count, h("span", { class: "sv-sp" }), close),
      this.strip, this.note,
      h("div", { class: "sv-body" }, this.map.el, h("aside", { class: "sv-side" }, this.scroll, this.foot), this.sheet)));
    // the map behind hears nothing
    this.win.addEventListener("wheel", (e) => e.stopPropagation(), { passive: false });
    this.win.addEventListener("pointerdown", () => (this.pressed = true), true);
    for (const type of ["pointerup", "pointercancel", "blur"]) globalThis.addEventListener(type, () => (this.pressed = false), true);
    globalThis.addEventListener("keydown", (e: KeyboardEvent) => {
      const dir = e.key === "+" || e.key === "=" ? 1 : e.key === "-" ? -1 : 0;
      if (!dir || e.ctrlKey || e.metaKey || !this.isOpen) return;
      e.preventDefault();
      e.stopPropagation();
      this.map.step(dir);
    }, { capture: true });
    host.append(this.win, this.mini);
    this.mini.addEventListener("click", () => this.open());
  }

  get isOpen(): boolean {
    return !this.win.hidden;
  }

  get chosen(): string {
    return this.selected;
  }

  setScale(s: number): void {
    this.scale = s;
    this.map.setScale(s);
    this.sign = this.treeSign = "";
  }

  /** `id`: opened on this research (from a building's window); else on the current age. */
  open(id?: string): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!rules || !s) return;
    this.win.hidden = false;
    // a page whose tabs show what is open listens
    globalThis.dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: true }));
    this.detail = false;
    this.say("");
    this.selected = id ?? s.research?.unlock ?? ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ??
      nextUseful(s, rules, (c, v) => say(rules, c, v))?.id ?? rules.unlocks[0]?.id ?? "";
    // drawn once first, so the tree has the room left to it
    this.pressed = false;
    this.sign = "";
    this.draw(rules, s);
    const age = id ? nodeAge(rules, id, researchAge(rules)) ?? s.age : s.age;
    this.treeSign = this.treeOf(rules, s);
    // the tree lights only what the player asked for: the one proposed in the panel dims nothing
    this.map.open(age, id ?? "");
    this.scroll.scrollTop = 0;
    this.update();
  }

  close(): void {
    this.win.hidden = true;
    globalThis.dispatchEvent(new CustomEvent("zeoiso-research-shown", { detail: false }));
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Escape: closes what lies over the window; false when there is nothing. */
  back(): boolean {
    if (!this.detail) return false;
    this.detail = false;
    this.redraw();
    return true;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  private say(text: string): void {
    this.note.textContent = text;
    this.note.hidden = !text;
  }

  private pick(id: string): void {
    this.detail = false;
    if (id !== this.selected) {
      this.selected = id;
      this.say("");
      this.scroll.scrollTop = 0;
    }
    this.redraw();
    this.map.light(id);
    this.map.reveal(id);
  }

  private send(action: Action): void {
    this.say(this.d.act(action));
    this.redraw();
    this.update();
  }

  private redraw(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (rules && s) this.draw(rules, s);
  }

  private build(id: string): void {
    this.close();
    this.d.build(id);
  }

  private treeOf(rules: Rules, s: GameState): string {
    return JSON.stringify([s.unlocks, s.research?.unlock, s.studies, s.age, rules.unlocks.map((u) => u.id), this.scale, picturesStamp()]);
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
        const u = rules!.unlocks.find((x) => x.id === run.id);
        this.mini.replaceChildren(
          h("i", { class: "zr-pic", style: { "background-image": `url("${u ? unlockPicture(rules!, u) : iconUrl(run.id)}")` } }),
          h("span", { class: "zm-mini-t" }, run.name),
          h("span", { class: "zm-mini-n" }, `${run.fed} / ${run.need}`),
          h("span", { class: "zm-bar" }, h("i", { style: { width: `${Math.round(run.progress * 100)}%` } })),
        );
      }
    }
    if (!this.isOpen || !rules || !s || this.pressed) return;
    this.map.resized();
    const tree = this.treeOf(rules, s);
    if (tree !== this.treeSign) {
      this.treeSign = tree;
      this.map.draw();
    }
    if (this.signOf(rules, s) !== this.sign) this.draw(rules, s);
    // what moves all the time: only the width of the bars, nothing is made again
    this.win.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
      el.style.width = `${Math.round((run?.progress ?? 0) * 100)}%`;
    });
  }

  /** The texts are looked at once a second of game, and when the research, the bag or the choice changes. */
  private signOf(rules: Rules, s: GameState): string {
    return JSON.stringify([Math.floor(s.time), s.research?.unlock, s.research?.fed, s.studies, s.unlocks, s.age, s.inventory, s.kept, s.placed.length, this.selected, this.detail, this.treeOf(rules, s)]);
  }

  private draw(rules: Rules, s: GameState): void {
    this.sign = this.signOf(rules, s);
    this.count.textContent = `${rules.unlocks.filter((u) => !u.start && s.unlocks.includes(u.id)).length} / ${rules.unlocks.filter((u) => !u.start).length} connues`;
    const on = {
      open: (id: string) => this.pick(id),
      build: (id: string) => this.build(id),
      send: (a: Action) => this.send(a),
    };
    this.strip.replaceChildren(ageProgress(s, rules, "compact", { ...on, shown: this.selected, detail: () => (this.detail = true, this.redraw()) }));
    const side = sidePanel(s, rules, this.selected, { pick: on.open, send: on.send, build: on.build, folded: this.folded });
    const top = this.scroll.scrollTop;
    this.scroll.replaceChildren(...side.body);
    this.scroll.scrollTop = top;
    this.foot.replaceChildren(...side.foot);
    this.foot.hidden = !side.foot.length;
    this.sheet.hidden = !this.detail;
    const inner = this.sheet.scrollTop;
    this.sheet.replaceChildren(...(this.detail
      ? [h("div", {}, h("button", { type: "button", class: "sv-x", attrs: { "aria-label": "Fermer le détail" }, dataset: { nodetail: "1" }, onclick: () => this.back() }, "✕"), ageProgress(s, rules, "full", on))]
      : []));
    this.sheet.scrollTop = inner;
  }
}
