/// <reference lib="dom" />
/** "Tout voir": every age on one screen, a dot for each research, panel by panel. */
import { ageOf } from "@iso-engine/game/research/research.ts";
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { shortName } from "./mapTiles.ts";
import { PANEL_NAME } from "./panels.ts";
import { pieceOf } from "./pieces.ts";
import { KIND_NAME, statusOf } from "./status.ts";
import type { Box, Cards } from "./treeLayout.ts";
import { pickButton } from "../kit/pieces.ts";

export const ageName = (rules: Rules, age: number): string =>
  (rules.ages.find((a) => a.id === age)?.name.replace(/^Âge \d+ : /, "") ?? "").replace(/^./, (c) => c.toUpperCase());

/** The researches of an age (none: of all): found, and in all. What is known from the start is not counted. */
export function found(rules: Rules, s: GameState, age?: number): [number, number] {
  const list = rules.unlocks.filter((u) => !u.start && (age === undefined || ageOf(rules, u) === age));
  return [list.filter((u) => s.unlocks.includes(u.id)).length, list.length];
}

const inside = (n: Box, p: Box) => n.x >= p.x && n.x + n.w <= p.x + p.w && n.y >= p.y && n.y + n.h <= p.y + p.h;

export function overview(rules: Rules, s: GameState, tree: Cards, open: (age: number) => void, dots: Map<string, HTMLElement>): HTMLElement[] {
  dots.clear();
  const dot = (id: string) => {
    const piece = pieceOf(rules, id), u = piece ? undefined : unlockOf(rules, id)!;
    const kind = u ? statusOf(s, rules, u).kind : s.unlocks.includes(piece!.quarter.id) ? "known" : "blocked";
    const el = h("i", { class: `st-${kind}`, dataset: { dot: id }, title: `${u ? shortName(u.name) : piece!.kind.name} · ${KIND_NAME[kind]}` });
    dots.set(id, el);
    return el;
  };
  return tree.bands.map((b) => {
    const [have, all] = found(rules, s, b.age);
    return pickButton({ class: b.age === s.age ? "on" : "", dataset: { over: String(b.age) }, onclick: () => open(b.age) },
      h("b", {}, `Âge ${b.age}`), h("small", {}, ageName(rules, b.age)), h("b", {}, `${have} / ${all}`),
      ...b.panels.filter((p) => !p.empty).flatMap((p) => [
        h("small", {}, PANEL_NAME[p.id]),
        h("span", { class: "dots" }, ...Object.entries(tree.nodes).filter(([, n]) => inside(n, p)).map(([id]) => dot(id))),
      ]));
  });
}
