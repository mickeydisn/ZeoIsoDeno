/// <reference lib="dom" />
/**
 * The middle of the page and the state of the Grow list. A research quarter is drawn in 2D, grown by its action list (one
 * unit per action, each with an optional place). An outpost or a dungeon is drawn as the game draws it, step by step, grown
 * from its actions too. The list is a try: it is not saved, and another building starts from its preset.
 */
import { seeIn, thingLinks } from "../../../../libs/web/view/links.ts";
import { assembleBuilding } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { normalizeConfig } from "@iso-engine/generator/building/config/normalize.ts";
import { FAMILIES, familyOf, type QuarterName } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { GrowsDef } from "@iso-engine/game/growing/types.ts";
import { type ConfigUse, exampleOrder } from "@iso-engine/registry/saveBuildings.ts";
import { h } from "../../../../libs/web/dom.ts";
import { badge, button, number } from "../../../../libs/web/ui/controls.ts";
import type { Studio } from "../../../../libs/web/studio/studio.ts";
import { BuildingView2d } from "../../../../libs/web/studio/view2d.ts";
import { type Action, allPlaces, type PlaceRef, type PlanStep, presetActions, runPlace, wordsOf } from "./actions.ts";
import { growSection, label } from "./growList.ts";
import { GrowPlayer, groundOf } from "./growPlay.ts";
import { construction, type GrowStep, growSteps, overOf } from "./growSteps.ts";
import { PlaceView } from "./place.ts";

/** Seconds a unit waits before it grows, in the 2D picture. */
const WAIT = 0.8;
/** Milliseconds a step of a place stays on the plan. */
const STEP_MS = 700;

/** What the open building or place grows to, and what the Grow section says about it in one line. */
export type Outcome =
  | { kind: "none" }
  | { kind: "quarter"; name: string; steps: GrowStep[] | null; text: string }
  | { kind: "place"; steps: PlanStep[]; text: string };

const sameRef = (a: PlaceRef, b: PlaceRef) => a.type === b.type && a.id === b.id;
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export class Builder {
  /** The places, over the list of buildings. */
  readonly places: HTMLElement;
  /** The actions of the open building or place, in order. */
  actions: Action[] = [];
  /** The action whose place a click on the picture sets. */
  placing: number | null = null;
  playing = false;
  playBtn: HTMLButtonElement | null = null;
  private place: PlaceRef | null = null;
  private placeName = "";
  private key = "";
  private memo: { id: string; out: Outcome } | null = null;
  /** The step of a place on the plan while it plays. */
  private playIndex: number | null = null;
  private timer = 0;
  private readonly places_: { ref: PlaceRef; el: HTMLElement }[] = [];
  private readonly view: BuildingView2d;
  private readonly plan: PlaceView;
  private readonly player: GrowPlayer;
  private readonly head = h("h2", null);
  private readonly msg = h("p", { class: "st-msg" });
  private readonly bar = h("div", { class: "st-bar" });
  /** Holds the picture: `.st-view` fills the pane it is in, without one it covers the whole page. */
  private readonly pane = h("div", { class: "st-pane" });
  private readonly pictures = h("div", { class: "st-views" }, this.pane);

  constructor(private readonly studio: Studio<BuildingRecipe>, private readonly uses: Map<string, ConfigUse[]>, private readonly rulesError: string) {
    this.view = new BuildingView2d(() => studio.images, (_, at) => this.pick(at.x, at.y));
    this.plan = new PlaceView((x, y) => this.pick(x, y));
    this.player = new GrowPlayer(this.view, () => studio.images, (now) => {
      if (!now) this.setPlaying(false);
    });
    studio.onImages(() => (this.view.redraw(), this.plan.redraw()));
    this.places = this.placesList();
  }

  /** The family of a research quarter (its group in the list, its age): null for another building. */
  family(name: string): { group: string; age: number } | null {
    const conf = this.studio.lib.recipes[name], graph = conf ? this.studio.lib.parts.graphs[conf.graph] : undefined;
    const found = graph ? familyOf(graph) : null;
    if (!found) return null;
    const key = (Object.keys(FAMILIES) as QuarterName[]).find((k) => FAMILIES[k].family === found.family) ?? "";
    return { group: cap(key.replace(/\d+$/, "")) || "Other", age: found.age };
  }

  /** The Grow section, on the right. */
  settings(): (Node | null)[] {
    const out = this.outcome();
    if (out.kind === "none") return [];
    const name = this.studio.current;
    const links = out.kind === "quarter" ? seeIn([["Le jeu, âge par âge", thingLinks.quarter(name)], ["Voxel Building", thingLinks.wave(name)]]) : null;
    return [links, growSection(this)];
  }

  /** The picture of the open building or place, with its one-line message. */
  stage(host: HTMLElement): void {
    const out = this.outcome();
    for (const p of this.places_) p.el.classList.toggle("is-active", !!this.place && sameRef(p.ref, this.place));
    if (out.kind === "none") {
      host.replaceChildren(h("p", { class: "empty" }, "Pick a building in the list, or a place under it."));
      return;
    }
    this.msg.textContent = this.placing === null ? "" : `Click the picture to place action ${this.placing + 1}.`;
    this.bar.replaceChildren(h("label", { title: "The same seed always gives the same picture" }, "Seed",
      number(this.seed, (v) => (this.studio.setPrefs({ seed: v }), this.studio.render()), { min: 0 })));
    if (out.kind === "quarter") {
      this.head.textContent = "";
      const last = out.steps?.at(-1);
      if (last) this.view.showTiles(last.tiles, `${out.name}|${this.seed}|${out.steps!.length}`, groundOf(last.tiles));
      else this.view.showTiles([], "");
      this.pane.replaceChildren(this.view.el, this.msg);
    } else {
      this.head.textContent = this.placeName;
      this.plan.show(out.steps, this.playIndex ?? out.steps.length - 1);
      this.pane.replaceChildren(this.plan.el, this.msg);
    }
    host.replaceChildren(this.head, this.bar, this.pictures);
  }

  /** The outcome of the actions as they are now; recomputed only when something it depends on changed. */
  outcome(): Outcome {
    this.sync();
    const id = JSON.stringify([this.key, this.seed, this.actions, this.studio.current ? this.studio.conf : null]);
    if (this.memo?.id !== id) {
      if (this.playing) this.stopPlay();
      this.memo = { id, out: this.compute() };
    }
    return this.memo.out;
  }

  /** The action list changes: the try is shown again. */
  edit(change: (list: Action[]) => void): void {
    change(this.actions);
    this.placing = null;
    this.studio.render();
  }

  add(): void {
    this.edit((list) => list.push({ units: this.place ? [] : this.kindChoices().slice(0, 1).map((k) => k.value) }));
  }

  move(i: number, by: number): void {
    const j = i + by;
    if (j < 0 || j >= this.actions.length) return;
    this.edit((list) => {
      [list[i], list[j]] = [list[j], list[i]];
    });
  }

  togglePlace(i: number): void {
    this.placing = this.placing === i ? null : i;
    this.studio.render();
  }

  reset(): void {
    this.actions = this.preset();
    this.placing = null;
    this.studio.render();
  }

  /** The units a building can grow, for the words of its Grow section. */
  kindChoices(): { value: string; label: string }[] {
    const grows = this.place ? undefined : this.growsOf(this.studio.current);
    return grows ? grows.kinds.map((k) => ({ value: k.id, label: k.name })) : [];
  }

  /** The words a place can grow; one may be said several times. */
  words(): string[] {
    return this.place ? wordsOf(this.place) : [];
  }

  /** The Play button of the Grow section: it says Stop while the growth plays. */
  playButton(out: Outcome): HTMLButtonElement {
    const steps = out.kind === "quarter" ? (out.steps?.length ?? 0) : out.kind === "place" ? out.steps.length : 0;
    const btn = button(this.playing ? "Stop" : "Play", () => this.play(), {
      title: out.kind === "place" ? "The steps of the place, one after the other" : "The building grows unit by unit, as in the game",
      disabled: steps < 2,
    });
    this.playBtn = btn;
    return btn;
  }

  private play(): void {
    if (this.playing) return this.stopPlay();
    const out = this.outcome();
    if (out.kind === "quarter" && out.steps) {
      this.setPlaying(true);
      this.player.play(construction(out.steps, 1), { seed: this.seed, wait: WAIT });
    } else if (out.kind === "place" && out.steps.length > 1) {
      const steps = out.steps;
      this.playIndex = 0;
      this.plan.show(steps, 0);
      this.setPlaying(true);
      this.timer = setInterval(() => {
        const i = (this.playIndex ?? 0) + 1;
        if (i >= steps.length) {
          this.stopPlay();
          this.studio.renderStage();
          return;
        }
        this.playIndex = i;
        this.plan.show(steps, i);
      }, STEP_MS);
    }
  }

  private stopPlay(): void {
    clearInterval(this.timer);
    this.timer = 0;
    this.playIndex = null;
    this.player.stop();
    this.setPlaying(false);
  }

  private setPlaying(on: boolean): void {
    this.playing = on;
    if (this.playBtn) this.playBtn.textContent = on ? "Stop" : "Play";
  }

  /** A click on the picture sets the place of the action being placed. */
  private pick(x: number, y: number): void {
    if (this.placing === null) return;
    const a = this.actions[this.placing];
    if (a) a.at = [x, y];
    this.placing = null;
    this.studio.render();
  }

  private get seed(): number {
    return Number(this.studio.prefs.seed ?? 1);
  }

  private growsOf(name: string): GrowsDef | undefined {
    return this.uses.get(name)?.[0]?.grows;
  }

  /** The open building or place: a new one starts from its preset. */
  private sync(): void {
    if (this.studio.current) this.place = null;
    const key = this.studio.current ? `b:${this.studio.current}` : this.place ? `p:${this.place.type}:${this.place.id}` : "";
    if (key === this.key) return;
    this.key = key;
    this.actions = this.preset();
    this.placing = null;
    this.stopPlay();
  }

  private preset(): Action[] {
    if (this.place) return presetActions(this.place);
    const grows = this.growsOf(this.studio.current);
    return grows ? exampleOrder(grows, 8).units.map((unit) => ({ units: [unit] })) : [];
  }

  private compute(): Outcome {
    if (this.place) {
      const run = runPlace(this.place, this.seed, this.actions);
      const skipped = run.steps.at(-1)?.skipped ?? [];
      const text = run.error ?? (skipped.length ? `Skipped: ${skipped.join(", ")}` : `${run.steps.length} steps`);
      return { kind: "place", steps: run.steps, text };
    }
    const { current, lib } = this.studio;
    if (!current) return { kind: "none" };
    const conf = this.studio.conf; // throws with no file open
    const grows = this.growsOf(current);
    if (!grows) return { kind: "quarter", name: current, steps: null, text: this.rulesError || "Not in the rules of Iso game 2: it does not grow" };
    const built = assembleBuilding(current, conf, lib.parts);
    if (!built.config) return { kind: "quarter", name: current, steps: null, text: built.problems[0] ?? "Nothing to draw" };
    const units = this.actions.map((a) => a.units[0] ?? ""), at = this.actions.map((a) => a.at);
    const steps = units.every(Boolean) ? growSteps(normalizeConfig(structuredClone(built.config)), grows, this.seed, units, [], at) : null;
    if (!steps) return { kind: "quarter", name: current, steps: null, text: "This config cannot grow with these actions" };
    const placed = steps.slice(1).filter((s) => s.added.length).length, over = overOf(grows, units), open = steps.at(-1)!.answer.unresolved;
    return {
      kind: "quarter",
      name: current,
      steps,
      text: `${placed}/${units.length} units found room${over ? `; ${over} beyond what the tiers allow` : ""}${open ? `; ${open} open ends` : ""}`,
    };
  }

  private pickPlace(ref: PlaceRef, name: string): void {
    this.place = ref;
    this.placeName = name;
    this.studio.open("");
  }

  /** Outposts and dungeons, a folder each, open, laid out as the folders of the quarters: each one a button. */
  private placesList(): HTMLElement {
    const all = allPlaces();
    const folder = (title: string, type: PlaceRef["type"]) => {
      const of = all.filter((p) => p.ref.type === type);
      return h("details", { class: "folder disclose", open: true },
        h("summary", null, title, h("span", { class: "count" }, of.length)),
        h("div", { class: "folder-items" }, ...of.map((p) => {
          const name = type === "outpost" ? label(p.name) : p.name;
          const el = h("button", { type: "button", class: "menu-item", title: name },
            h("span", { class: "name" }, name), badge(`Age ${p.age}`, "used", "Grows by its actions"));
          el.addEventListener("click", () => this.pickPlace(p.ref, name));
          this.places_.push({ ref: p.ref, el });
          return el;
        })));
    };
    return h("div", { class: "st-list" }, folder("Outposts", "outpost"), folder("Dungeons", "dungeon"));
  }
}
