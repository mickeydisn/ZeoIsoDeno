/// <reference lib="dom" />
/** After the launch: the figures of the game, the timelapse from the snapshots (`film`), and "continue". */
import { h } from "../../dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Snapshot } from "@iso-engine/game/worldTypes.ts";
import { duration, figureLines } from "./launchData.ts";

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

export class EndScreen {
  readonly root = h("div", { class: "ln-end", hidden: true });
  private timer = 0;

  constructor() {
    for (const type of ["pointerdown", "wheel", "keydown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
  }

  /** Shows the screen once for each ended game. */
  update(s: GameState, rules: Rules): void {
    if (!s.ended || !this.root.hidden) return;
    const seen = `${s.world.id}:${s.seed}:${s.ended.time}`;
    if (localStorage.getItem(END_KEY) === seen) return;
    this.show(s, rules, () => localStorage.setItem(END_KEY, seen));
  }

  private show(s: GameState, rules: Rules, done: () => void): void {
    const film = (s.film ?? []).filter((f) => f.builds.length);
    const canvas = h("canvas", { width: 340, height: 340 }) as HTMLCanvasElement;
    const when = h("p", {});
    let at = 0;
    const step = () => {
      if (!film.length) return;
      drawSnapshot(canvas.getContext("2d")!, 340, film, at);
      when.textContent = `${duration(film[at].t)} · âge ${film[at].age} · ${film[at].builds.length} bâtiment${film[at].builds.length > 1 ? "s" : ""}`;
      at = (at + 1) % film.length;
    };
    this.root.replaceChildren(h("section", { class: "ln-box" },
      h("h2", {}, "La capsule est partie !"),
      h("div", { class: "ln-cols" },
        h("table", {}, ...figureLines(s.ended!.figures, s.towns?.length ?? 0, rules).map(([k, v]) => h("tr", {}, h("th", {}, k), h("td", {}, v)))),
        film.length ? h("div", {}, canvas, when) : null),
      h("button", { type: "button", class: "ln-continue", onclick: () => {
        clearInterval(this.timer);
        this.root.hidden = true;
        done();
      } }, "Continuer la partie")));
    this.root.hidden = false;
    step();
    // reduced motion: the last image only
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      at = Math.max(0, film.length - 1);
      step();
    } else this.timer = window.setInterval(step, 500);
  }
}
