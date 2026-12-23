/**
 * One message at a time. The "to do" line stays; beside it only the most important box is shown, the others
 * wait their turn (they keep their content, a rule of style hides them). A window open hides the rank banner.
 * `pickBox` does not depend on the page: it is tested alone.
 */

/** From the most important to the least: what runs out first comes first, help can wait. */
export const BOXES = ["rank", "outing", "visit", "alerts", "order", "help", "advice"] as const;
export type Box = typeof BOXES[number];

const SELECTOR: Record<Box, string> = {
  rank: ".jeu-rank",
  outing: ".jeu-outing",
  visit: ".jeu-tuto .visit",
  alerts: ".jeu-alerts",
  order: ".zo-mini",
  help: ".hp-card",
  advice: ".jeu-advice",
};

/** The one box to show among those that have something to say. During the first steps only a rank may speak. */
export function pickBox(wants: (b: Box) => boolean, learning = false): Box | null {
  return BOXES.find((b) => (!learning || b === "rank") && wants(b)) ?? null;
}

/** Once per frame: marks with "waiting" every box but the chosen one. */
export function oneBox(learning: boolean): void {
  const found = new Map<Box, HTMLElement>();
  for (const b of BOXES) {
    const el = document.querySelector<HTMLElement>(SELECTOR[b]);
    if (el) found.set(b, el);
  }
  const shown = pickBox((b) => {
    const el = found.get(b);
    return !!el && !el.hidden && !el.classList.contains("quiet");
  }, learning);
  for (const [b, el] of found) el.classList.toggle("waiting", b !== shown);
}
