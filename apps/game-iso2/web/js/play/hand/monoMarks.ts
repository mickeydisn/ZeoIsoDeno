/** What the monorail tool shows (libs/web/gameUi/play/tools/monoTool.ts), as things of the draw list. Pure. */
import type { SceneMark, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { MonoShown } from "../../../../../../libs/web/gameUi/play/tools/monoTool.ts";
import { monoGhost, signalThings } from "../network/mono.ts";

/** The colours of the sections, one after the other. */
const SECTIONS = ["#4aa8d8", "#f2d15a", "#b56fd0", "#6cc9a0"], BAD = "#d8503a", GOLD = "#ffd36b";
/** A section a train holds; the arrow of a one-way signal. */
const HELD = "#f0622d", WAY = "#ffffff";

const tiles = (id: string, cells: Point[], color: string, alpha: number): SceneThing[] =>
  cells.length ? [{ kind: "mark", id, shape: "tiles", tiles: cells.map((c): [number, number] => [c.x, c.y]), color, alpha }] : [];

export function monoMarks(shown: MonoShown): SceneThing[] {
  const { state, ground, steps } = shown, land = { level: ground };
  const lamps = state.mono ? (shown.signals ?? []).flatMap(({ key, signal }) => signalThings(state, key, signal, ground(...key.split(",").map(Number) as [number, number]), true)) : [];
  return [
    ...shown.sections.flatMap((list, i) => tiles(`mono-tool:section:${i}`, list, SECTIONS[i % SECTIONS.length], 0.22)),
    ...tiles("mono-tool:held", shown.held, HELD, 0.45),
    ...shown.ways.map((way, i): SceneMark => ({ kind: "mark", id: `mono-tool:way:${i}`, shape: "route", tiles: way.map((c): [number, number] => [c.x, c.y]), color: WAY, arrow: true })),
    ...tiles("mono-tool:aim", shown.aim, GOLD, 0.35),
    ...tiles("mono-tool:red", shown.red, BAD, 0.5),
    ...(steps.length ? monoGhost(steps, shown.bad, land, state) : []),
    ...lamps.map((s, i): SceneMark => ({ kind: "mark", id: `mono-tool:signal:${i}`, shape: "ghost", label: s.label, x: s.x, y: s.y, w: 1, h: 1, dir: s.dir!, ok: true, up: (s.lift ?? 0) * LEVEL_PX })),
  ];
}
