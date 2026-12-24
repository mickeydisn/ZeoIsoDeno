/// <reference lib="dom" />
/** After the launch: the figures of the game, the timelapse from the snapshots (`film`), and "continue". */
import { h } from "../../dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Snapshot } from "@iso-engine/game/worldTypes.ts";
import { duration, figureLines } from "./launchData.ts";
import { gameStore } from "../packedStore.ts";

export const END_KEY = "zeoiso-fin-vue";

/** One image of the timelapse: a square per building, framed on all the snapshots. */
export function drawSnapshot(ctx: CanvasRenderingContext2D, size: number, film: Snapshot[], at: number): void {
  const all = film.flatMap((s) => s.builds);
  const xs = all.map((b) => b[1]), ys = all.map((b) => b[2]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), span = Math.max(1, Math.max(...xs) - x0, Math.max(...ys) - y0) + 2;
  const k = size / span;
  ctx.fillStyle = "#2c3524";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#e0c496";
  for (const [, x, y] of film[at].builds) ctx.fillRect((x - x0 + 1) * k, (y - y0 + 1) * k, Math.max(3, k - 1), Math.max(3, k - 1));
}

/** The snapshots kept, and the village as it is now as the last picture. */
export function filmOf(s: GameState): Snapshot[] {
  const now: Snapshot = { t: s.ended?.time ?? s.time, age: s.age, builds: s.placed.filter((p) => p.built).map((p) => [p.build, p.x, p.y]) };
  return [...(s.film ?? []), now].filter((f) => f.builds.length);
}

export class EndScreen {
  readonly root = h("div", { class: "ln-end", hidden: true });
  private timer = 0;
  /** A real picture of the town, shown in the place of the little map and its timelapse (Iso game 2). */
  picture: (() => HTMLCanvasElement) | null = null;

  constructor(private travel: () => void = () => {}) {
    for (const type of ["pointerdown", "wheel", "keydown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
  }

  /** Shows the screen once for each ended game. */
  update(s: GameState, rules: Rules): void {
    if (this.root.parentElement !== document.body) document.body.append(this.root);
    if (!s.ended || !this.root.hidden) return;
    const seen = `${s.ended.time}:${s.ended.figures.made}`; // the same on every world
    if (gameStore().getItem(END_KEY) === seen) return;
    this.show(s, rules, () => gameStore().setItem(END_KEY, seen));
  }

  private show(s: GameState, rules: Rules, done: () => void): void {
    const shot = this.picture?.();
    const film = shot ? [] : filmOf(s);
    const canvas = h("canvas", { width: 520, height: 520 }) as HTMLCanvasElement;
    shot?.classList.add("ln-shot");
    const when = h("p", {});
    let at = 0;
    const step = () => {
      if (!film.length) return;
      drawSnapshot(canvas.getContext("2d")!, 520, film, at);
      const n = film[at].builds.length;
      when.textContent = `${duration(film[at].t)} · âge ${film[at].age} · ${n} bâtiment${n > 1 ? "s" : ""}`;
      at = (at + 1) % film.length;
    };
    const figures = figureLines(s.ended!.figures, s.towns?.length ?? 0, rules);
    const ages = Object.keys(s.ended!.figures.ages).length;
    const big = figures.slice(0, 4), small = figures.slice(4, figures.length - ages), line = figures.slice(figures.length - ages);
    const close = () => {
      clearInterval(this.timer);
      this.root.hidden = true;
      done();
    };
    this.root.replaceChildren(h("section", { class: "ln-box" },
      h("h1", {}, "La capsule est partie !"),
      shot ?? (film.length ? h("div", { class: "ln-film" }, canvas, when) : null),
      h("div", { class: "ln-big" }, ...big.map(([k, v]) => h("div", {}, h("b", {}, v), h("span", {}, k)))),
      h("table", {}, ...small.map(([k, v]) => h("tr", {}, h("th", {}, k), h("td", {}, v)))),
      h("p", { class: "ln-ages" }, line.map(([k, v]) => `${k} : ${v}`).join("  →  ")),
      h("div", { class: "ln-buttons" },
        h("button", { type: "button", class: "ln-continue", onclick: close }, "Continuer la partie"),
        rules.planets?.length ? h("button", { type: "button", class: "ln-travel", onclick: () => (close(), this.travel()) }, "Partir vers...") : null,
        shot || film.length ? h("button", { type: "button", class: "ln-keep", onclick: () => shot ? save(shot) : keepPicture(canvas, film) }, "Garder une image") : null)));
    this.root.hidden = false;
    step();
    // reduced motion: the last image only
    if (reducedMotion()) {
      at = Math.max(0, film.length - 1);
      step();
    } else this.timer = window.setInterval(step, 500);
  }
}

export const reducedMotion = (): boolean => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Saves the village as it is at the end, in a png file. */
function keepPicture(shown: HTMLCanvasElement, film: Snapshot[]): void {
  const picture = document.createElement("canvas");
  picture.width = picture.height = shown.width;
  drawSnapshot(picture.getContext("2d")!, picture.width, film, film.length - 1);
  save(picture);
}

function save(picture: HTMLCanvasElement): void {
  h("a", { href: picture.toDataURL("image/png"), attrs: { download: "zeoiso-village.png" } }).click();
}
