/** What the electric line tool shows (libs/web/gameUi/play/tools/wireTool.ts), as things of the draw list. Pure. */
import type { SceneMark, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { WireShown } from "../../../../../../libs/web/gameUi/play/tools/wireTool.ts";
import { wireMarks, wireSpans } from "../network/wires.ts";

const BLUE = "#4aa8d8", BAD = "#d8503a", GOLD = "#ffd36b";
const FLAT = { level: () => 0, lift: () => 0 };

const tiles = (id: string, cells: Point[], color: string, alpha: number): SceneThing[] =>
  cells.length ? [{ kind: "mark", id, shape: "tiles", tiles: cells.map((c): [number, number] => [c.x, c.y]), color, alpha }] : [];

export function wireToolMarks({ state, steps, bad, red, aim }: WireShown): SceneThing[] {
  const wires = { ...state.wires };
  for (const { key, links } of steps) wires[key] = (wires[key] ?? 0) | links;
  const own = new Set(steps.map((x) => x.key));
  const spans = steps.length ? wireSpans({ ...state, wires }, FLAT).filter((s) => own.has(s.a) || own.has(s.b)) : [];
  const cells = [...own].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  return [
    ...tiles("wire-tool:aim", aim, GOLD, 0.35),
    ...tiles("wire-tool:red", red, BAD, 0.5),
    ...tiles("wire-tool:line", cells, bad ? BAD : BLUE, 0.3),
    ...wireMarks(spans, "wire-tool:wire", bad ? BAD : "#1d5f86") as SceneMark[],
  ];
}
