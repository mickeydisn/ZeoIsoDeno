/// <reference lib="dom" />
/**
 * « La Fonderie », the four arrows that shape the next piece: left, right, up, down. A touch takes it, a second one makes
 * it stronger (long turn, steep slope), one more takes it away (up: a third one is the elevator first); a turn and a slope go together.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "./acts.ts";
import { type Pick, shaped, shapeOf } from "./drive.ts";
import { lineGlyph, saysOf, WAYS } from "./picks.ts";

/** How much the pick climbs (-2..2) and turns (-2..2, left below zero). */
function levels(pick: Pick): { rise: number; turn: number } {
  if (pick === "elevator") return { rise: 3, turn: 0 };
  if (pick === "lift" || pick === "drop") return { rise: pick === "lift" ? 2 : -2, turn: 0 };
  const s = shapeOf(pick);
  return { rise: s?.rise ?? 0, turn: s ? s.side * (s.wide ? 2 : 1) : 0 };
}
export const climbing = (pick: Pick): boolean => levels(pick).rise > 0;

/** Of one and the other, the piece: the steep ones go straight. */
function made(rise: number, turn: number): Pick {
  if (rise === 3) return "elevator";
  if (Math.abs(rise) === 2) return rise > 0 ? "lift" : "drop";
  return shaped(WAYS[turn + 2], rise as -1 | 0 | 1);
}
/** The level after a touch towards `to`: once, twice (up: thrice, the elevator), then none. */
const next = (now: number, to: -1 | 1, most: number): number => now * to <= 0 ? to : Math.abs(now) < most ? now + to : 0;

const NAMES = { left: ["Gauche", "Virage serré", "Long virage"], right: ["Droite", "Virage serré", "Long virage"], up: ["Monte", "Pente", "Raide", "Élévateur"], down: ["Descend", "Pente", "Raide"] } as const;

export function arrows(acts: Acts, looks: (b: HTMLButtonElement, pick: Pick, on: boolean, name: string) => HTMLButtonElement): HTMLElement {
  const { rise, turn } = levels(acts.drive.pick);
  const arrow = (way: keyof typeof NAMES) => {
    const slope = way === "up" || way === "down", to = way === "up" || way === "right" ? 1 : -1;
    const now = slope ? rise : turn, level = now * to > 0 ? Math.abs(now) : 0;
    // (what a touch would take, when it is not taken)
    const most = way === "up" ? 3 : 2, after = next(now, to, most), as = level ? acts.drive.pick : slope ? made(after, turn) : made(Math.max(-1, Math.min(1, rise)), after);
    const press = () => {
      const pick = slope ? made(after, turn) : made(Math.max(-1, Math.min(1, rise)), after);
      acts.pick(pick, saysOf(pick));
    };
    const shown = slope ? (level === 3 ? "elevator" : level === 2 ? (to > 0 ? "lift" : "drop") : to) : WAYS[2 + to * (level || 1)];
    const name = NAMES[way][0];
    const b = h("button", { type: "button", onclick: press }, lineGlyph(shown, 30), h("small", {}, name), h("i", {}, "●".repeat(level) + "○".repeat(most - level)));
    if (level === 3) b.querySelector("small")!.textContent = "Ascenseur";
    b.dataset.arrow = way;
    return looks(b, as, !!level, level ? `${name} : ${NAMES[way][level]}` : name);
  };
  return h("div", { class: "fpal" }, arrow("left"), arrow("right"), arrow("up"), arrow("down"));
}
