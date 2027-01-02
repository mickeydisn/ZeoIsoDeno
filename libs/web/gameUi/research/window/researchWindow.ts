/// <reference lib="dom" />
/**
 * The research window (key T), "Savoir": on top the state of the age (research/ageProgress.ts), then the tree of the
 * researches (research/map.ts) beside the panel of the one chosen (research/side.ts), under them what the marks mean.
 * It shows the state of the game and asks for actions; it changes nothing itself. Drawing it again keeps the zoom, the
 * scroll and the choice.
 */
import { ageGoal } from "@iso-engine/game/goals/ageGoal.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../dom.ts";
import { picturesStamp } from "../../pictures/buildPictures.ts";
import { icon } from "../../kit/icons.ts";
import { closeButton } from "../../kit/pieces.ts";
import { pixelText } from "../../kit/pixelText.ts";
import { nextUseful, runningProgress } from "./researchTree.ts";
import { ageProgress } from "../ageProgress.ts";
import { nodeAge } from "../groups.ts";
import { SavoirMap } from "../map.ts";
import { found } from "../mapOver.ts";
import { sidePanel } from "../side.ts";
import { researchAge, statusOf } from "../status.ts";
import { emit } from "../../events.ts";

/** Ms between two looks at the pictures that arrived: for the side panel, for the tiles of the tree. */
const PICTURES_EVERY = 1000, TILES_EVERY = 150;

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
  readonly win = h("div", { class: "ui kn-place", hidden: true });
  readonly map: SavoirMap;
  private count = h("small", {});
  private strip = h("div", { class: "kn-striphost" });
  private note = h("p", { class: "dim kn-note", hidden: true, attrs: { role: "status" } });
  private scroll = h("div", { class: "kn-scroll ui-scroll" });
  private foot = h("div", { class: "kn-acts ui-row wrap" });
  private sheet = h("div", { class: "kn-sheet ui-scroll", hidden: true });
  private selected = "";
  private detail = false;
  private sign = "";
  private treeSign = "";
  private scale = 1;
  /** The panel's fold, as the player left it. */
  private folded = { open: false };
  /** A button or a finger is down: nothing is drawn under it. */
  private pressed = false;
  private looked = { at: -Infinity, stamp: 0 };
  private tiles = { at: -Infinity, stamp: -1 };
  /** The state of each research when the tree was drawn. */
  private drawn = "";

  constructor(host: HTMLElement, private d: ResearchDeps) {
    this.map = new SavoirMap({ rules: () => d.rules(), state: () => d.state(), pick: (id) => this.pick(id) });
    this.win.append(h("section", { class: "kn-win ui-box", attrs: { role: "dialog", "aria-label": "Savoir" } },
      h("header", { class: "ui-head" }, icon("know"), pixelText("Savoir"), h("div", { class: "said" }, this.count), closeButton(() => this.close())),
      this.strip, this.note,
      h("div", { class: "kn-body" }, this.map.el, h("aside", { class: "kn-side" }, this.scroll, this.foot), this.sheet),
      h("footer", { class: "ui-foot" }, this.map.legend)));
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
    host.append(this.win);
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
    emit("zeoiso-research-shown", true);
    this.detail = false;
    this.say("");
    this.selected = id ?? s.research?.unlock ?? ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ??
      nextUseful(s, rules, (c, v) => say(rules, c, v))?.id ?? rules.unlocks[0]?.id ?? "";
    // drawn once first, so the tree has the room left to it
    this.pressed = false;
    this.sign = "";
    this.draw(rules, s);
    const age = id ? nodeAge(rules, id, researchAge(rules)) ?? s.age : s.age;
    const drawn = this.stateOf(rules, s), same = this.treeSign !== "" && drawn === this.drawn;
    this.drawn = drawn;
    this.treeSign = this.treeOf(rules, s);
    // the tree lights only what the player asked for: the one proposed in the panel dims nothing
    this.map.open(age, id ?? "", same);
    this.scroll.scrollTop = 0;
    this.update();
  }

  close(): void {
    this.win.hidden = true;
    emit("zeoiso-research-shown", false);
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

  /** The stamp of the pictures, looked at once a second: each would make the side panel again. */
  private pictures(): number {
    const now = performance.now();
    if (now - this.looked.at >= PICTURES_EVERY) this.looked = { at: now, stamp: picturesStamp() };
    return this.looked.stamp;
  }

  private treeOf(rules: Rules, s: GameState): string {
    return JSON.stringify([s.unlocks, s.research?.unlock, s.studies, s.age, rules.unlocks.map((u) => u.id), this.scale]);
  }

  /** All that a tile says: opened again with the same, the tree is not made again. */
  private stateOf(rules: Rules, s: GameState): string {
    return JSON.stringify([this.treeOf(rules, s), rules.unlocks.map((u) => {
      const st = statusOf(s, rules, u);
      return [st.kind, st.kind === "line" ? st.line : 0];
    })]);
  }

  /** Once per frame: the window when what it shows has changed. */
  update(): void {
    const rules = this.d.rules(), s = this.d.state();
    if (!this.isOpen || !rules || !s || this.pressed) return;
    this.map.resized();
    const tree = this.treeOf(rules, s);
    if (tree !== this.treeSign) {
      this.treeSign = tree;
      this.drawn = this.stateOf(rules, s);
      this.map.draw();
    }
    const now = performance.now();
    if (now - this.tiles.at >= TILES_EVERY && this.tiles.stamp !== picturesStamp()) {
      this.tiles = { at: now, stamp: picturesStamp() };
      this.map.pictures();
    }
    if (this.signOf(rules, s) !== this.sign) this.draw(rules, s);
    // what moves all the time: only the width of the bars, nothing is made again
    const run = runningProgress(s, rules);
    this.win.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
      el.style.width = `${Math.round((run?.progress ?? 0) * 100)}%`;
    });
  }

  /** The texts are looked at once a second of game, and when the research, the bag or the choice changes. */
  private signOf(rules: Rules, s: GameState): string {
    return JSON.stringify([Math.floor(s.time), s.research?.unlock, s.research?.fed, s.studies, s.unlocks, s.age, s.inventory, s.kept, s.placed.length, this.selected, this.detail, this.pictures(), this.treeOf(rules, s)]);
  }

  private draw(rules: Rules, s: GameState): void {
    this.sign = this.signOf(rules, s);
    this.count.textContent = `${found(rules, s).join(" / ")} trouvées`;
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
      ? [h("div", { class: "ui-box" }, closeButton(() => this.back()), ageProgress(s, rules, "full", on))]
      : []));
    this.sheet.scrollTop = inner;
  }
}
