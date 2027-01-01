/// <reference lib="dom" />
/** What lies over « Dernier métro »: the thin line at the top, what is said in the middle, and its cards: start, pause, end. */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import { METRO } from "./about.ts";
import type { BonusKind, Cue } from "./line.ts";
import { LASTS, type Run } from "./run.ts";
import { type Age, AGE_BEATS, ageAt } from "./score.ts";

const AGES: Record<Age, string> = { 4: "La ville des terrasses", 5: "La ville de brique", 7: "La ville du ciel" };
const FOUND: Record<BonusKind, [sign: string, says: string]> = { magnet: ["gem", "Aimant"], shield: ["shield", "Bouclier"], lights: ["star", "Ville allumée : points doublés"] };
const ASKS: Record<Cue["act"], string> = { jump: "Glisse vers le haut", slide: "Glisse vers le bas", side: "Glisse sur le côté" };
const meters = (n: number) => `${points(Math.floor(n))} m`;

export type Pick = "day" | "free";
export interface Acts { start(pick: Pick): void; again(): void; go(): void; hold(): void; leave(): void }
export interface End { run: Run; pick: Pick; was: number; record: boolean }

export class Hud {
  private score = h("b", {}, "0");
  private times = h("span", { class: "times" }, "×1");
  private points = h("div", { class: "score" }, this.score, this.times);
  private meters = h("span", {}, "0 m");
  private bar = h("i", {});
  private gauge = h("div", { class: "gauge" }, this.bar);
  private chain = h("span", { class: "chain" });
  private owns = h("div", { class: "owns" });
  private said = h("div", { class: "said", attrs: { "aria-live": "off" } });
  private large = h("div", { class: "large", attrs: { role: "status" } });
  private hint = h("div", { class: "hint-line" });
  private count = h("div", { class: "count" });
  private stop: HTMLElement;
  private line: HTMLElement;
  private veil = h("div", { class: "veil" });
  private tunes = h("span", {}, "L’orchestre s’accorde…");
  private shown: Record<string, string | number> = {};
  private hinted: Record<Cue["act"], number> = { jump: 0, slide: 0, side: 0 };

  constructor(root: HTMLElement, private act: Acts) {
    this.stop = h("button", { type: "button", class: "sq back", attrs: { "aria-label": "Pause" }, onclick: act.hold }, glyph("pause"));
    this.line = h("div", { class: "over" }, h("div", { class: "top-line" }, this.stop, this.points, h("div", { class: "fact far" }, glyph("fast"), this.meters)), h("div", { class: "under" }, this.gauge, this.chain, this.owns), this.said, this.large, this.hint, this.count);
    root.append(this.line, this.veil);
  }
  private once(key: string, value: string | number, set: () => void): void {
    if (this.shown[key] !== value) this.shown[key] = value, set();
  }
  private pops(el: HTMLElement, look: string, ...inside: (Node | string)[]): void {
    el.className = look.split(" ")[0], el.replaceChildren(...inside), void el.offsetWidth, el.className = `${look} on`;
  }

  /** Once a picture: only what changed is written. */
  draw(run: Run, waits: number): void {
    const { beat } = run, score = Math.floor(run.score), far = Math.floor(run.tiles), full = Math.round(run.full * 100);
    this.once("score", score, () => (this.score.textContent = points(score)));
    this.once("far", far, () => (this.meters.textContent = meters(far)));
    this.once("times", run.times, () => (this.times.textContent = `×${run.times}`, this.times.classList.toggle("top", run.times >= 8), this.points.classList.remove("up"), void this.points.offsetWidth, run.times > 1 && this.points.classList.add("up")));
    this.once("full", full, () => (this.bar.style.width = `${full}%`));
    this.once("chain", run.chain, () => (this.chain.textContent = run.chain > 2 ? `${run.chain} à la suite` : ""));
    const left = (to: number) => Math.max(0, Math.ceil((to - beat) / LASTS * 8)), magnet = left(run.magnet), lights = left(run.lights);
    this.once("owns", `${magnet} ${lights} ${run.shield}`, () => this.owns.replaceChildren(...([["magnet", magnet], ["lights", lights], ["shield", run.shield ? 8 : 0]] as [BonusKind, number][]).filter(([, n]) => n > 0).map(([k, n]) => h("span", { class: `own ${k}` }, glyph(FOUND[k][0]), h("i", { style: { width: `${n / 8 * 100}%` } })))));
    this.once("count", waits, () => { if (waits > 0) this.pops(this.count, "count", String(waits)); else this.count.className = "count", this.count.textContent = ""; });
    this.hints(run);
  }
  /** The first times, what to do is said in words too. */
  private hints(run: Run): void {
    let says = "";
    for (const p of run.pieces) for (const c of p.cues) if (!says && !c.answered && c.lane === run.lane && c.at > run.beat - 0.3 && c.at < run.beat + 2.2 && this.hinted[c.act] < 2) says = ASKS[c.act];
    this.once("hint", says, () => (this.hint.textContent = says, this.hint.classList.toggle("on", !!says)));
  }
  learnt(act: Cue["act"]): void {
    this.hinted[act]++;
  }
  judged(exact: boolean, chain: number): void {
    this.pops(this.said, exact ? "said exact" : "said good", exact ? "Parfait" : "Bien", ...(exact && chain > 4 ? [h("small", {}, `${chain} de suite`)] : []));
  }
  tells(what: string, small = "", look = ""): void {
    this.pops(this.large, `large ${look}`, what, ...(small ? [h("small", {}, small)] : []));
  }
  age(beat: number): void {
    const round = Math.floor(beat / (AGE_BEATS * 3)) + 1;
    this.tells(AGES[ageAt(beat)], round > 1 ? `Tour ${round} : plus vite !` : "Plus vite !", "age");
  }
  found(kind: BonusKind): void {
    this.tells(FOUND[kind][1], "", "found");
  }
  fresh(): void {
    this.shown = {}, this.said.className = "said", this.large.className = "large";
  }

  private button = (look: string, sign: string, label: string, press: () => void, small = "") => h("button", { type: "button", class: look, onclick: press }, glyph(sign), h("span", {}, label, small ? h("small", {}, small) : null));
  private card(look: string, title: string, ...inside: (Node | null)[]): void {
    this.line.classList.toggle("quiet", look !== "none"), this.veil.hidden = false;
    this.veil.replaceChildren(h("div", { class: `final metro-card ${look}`, attrs: { role: "dialog", "aria-label": title } }, h("h1", {}, title), ...inside));
  }
  clear(): void {
    this.veil.hidden = true, this.veil.replaceChildren(), this.line.classList.remove("quiet");
  }
  start(ready: boolean, best: number, failed = ""): void {
    const day = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), off = (b: HTMLButtonElement) => (b.disabled = !ready, b);
    this.card("first", METRO.name, h("p", {}, "Les flèches au sol tombent sur le temps. Suis-les en rythme, et la ville s’allume."),
      failed ? h("p", { class: "wrong" }, `La ville n’a pas pu se lever : ${failed}`) : ready ? null : h("p", { class: "tunes" }, h("i", { class: "spin" }), this.tunes),
      h("small", {}, best ? `Record : ${points(best)}` : "Pas encore de record ici"),
      h("div", { class: "acts" }, off(this.button("main", "calendar", "La ligne du jour", () => this.act.start("day"), `La même pour tous, ${day}`)), off(this.button("", "fast", "Course libre", () => this.act.start("free"))), this.button("", "close", "Menu", this.act.leave)));
  }
  /** How far what one needs to start is made, 0 to 1. */
  loads(share: number): void {
    this.tunes.textContent = share < 0.6 ? `L’orchestre s’accorde… ${Math.round(share * 100)} %` : "La ville se lève…";
  }
  held(run: Run): void {
    this.card("rest", "Pause", h("p", {}, `${meters(run.tiles)}, ${points(run.score)} points. Trois temps, et ça repart.`), h("div", { class: "acts" }, this.button("main", "play", "Reprendre", this.act.go), this.button("", "redo", "Recommencer", this.act.again), this.button("", "close", "Menu", this.act.leave)));
  }
  end({ run, pick, was, record }: End): void {
    const fact = (sign: string, says: string, value: string) => h("li", { class: "sure" }, glyph(sign), h("span", {}, says), h("b", {}, value));
    this.card(record ? "won" : "lost", record ? "Nouveau record !" : "Terminus",
      h("div", { class: "sum" }, h("b", {}, points(run.score)), h("small", { class: record ? "new" : "" }, record ? was ? `Avant : ${points(was)}` : "Ton premier record" : `Record : ${points(was)}`)),
      h("ul", { class: "asks" }, fact("fast", "Distance", meters(run.tiles)), fact("star", "Parfaits", String(run.perfects)), fact("up", "Meilleure suite", String(run.best)), fact("sound", "Notes jouées", String(run.coins))),
      h("div", { class: "acts" }, this.button("main", "redo", "Rejouer", this.act.again, pick === "day" ? "La ligne du jour" : "Une nouvelle ligne"), this.button("", "close", "Menu", this.act.leave), pick === "day" ? this.button("", "fast", "Course libre", () => this.act.start("free")) : this.button("", "calendar", "Ligne du jour", () => this.act.start("day"))));
    (this.veil.querySelector(".main") as HTMLElement | null)?.focus({ preventScroll: true });
  }
}
