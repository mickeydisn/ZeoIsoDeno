/**
 * Annuler et refaire (Ctrl+Z, Ctrl+Y) : les 20 dernières poses ou reprises.
 * Tout passe par les actions `place` et `dismantle` du moteur, qu'on n'a pas touché :
 * annuler une pose, c'est reprendre le bâtiment (le sac est rendu) ; annuler une reprise, c'est le reposer.
 * Une ligne tirée à la souris compte pour un seul geste.
 */
import type { Action, GameEvent, PathKind, Point } from "@iso-engine/game/types.ts";
import type { MonoStep } from "@iso-engine/game/mono/types.ts";
import type { WireStep } from "@iso-engine/game/current/wires.ts";
import { nextKey } from "@iso-engine/game/mono/net.ts";

export const HISTORY_SIZE = 20;

/** Un bâtiment, tel qu'il faut le reposer. `id` change quand on le repose (le moteur en donne un neuf). */
export interface Piece {
  id: number;
  build: string;
  x: number;
  y: number;
  r: number;
  cells: Point[];
  /** The ground the placing moved, as it was (a page that grades its land): undoing gives it back. */
  earth?: [number, number, number | null][];
}

/** The levels tiles had before an action changed the state's earth. */
export function earthBack(before: Record<string, number> | undefined, after: Record<string, number> | undefined): [number, number, number | null][] | undefined {
  if (after === before) return undefined;
  const out = Object.keys(after ?? {}).filter((k) => after![k] !== before?.[k]).map((k): [number, number, number | null] => {
    const [x, y] = k.split(",").map(Number);
    return [x, y, before?.[k] ?? null];
  });
  return out.length ? out : undefined;
}

/** [x, y, value], null: none (the `groundBack` action). */
export type GroundSteps = [number, number, number | null][];

/** A path or rail line that moved earth: its new tiles, and the level each moved tile had (null: the map's). */
export interface LaidLine {
  tiles: Point[];
  kind: PathKind;
  earth: [number, number, number | null][];
  /** Roads bettered (`repave`), not laid: the kind each of `tiles` had. */
  was?: PathKind[];
  /** Its bridges are high. */
  high?: boolean;
  /** Laid as works (engine/game/roads/works.ts): the order, and the line it was ordered with. */
  road?: { id: number; line: Point[]; width?: 1 | 2 };
  /** A stroke of a ground tool, not a line: the levels and paints before it and after it. */
  ground?: Record<"before" | "after", { earth: GroundSteps; paint: GroundSteps }>;
  /** Monorail track (play/tools/monoTool.ts): the plan laid, and its new tiles, erased to undo. */
  mono?: { steps: MonoStep[]; fresh: string[] };
  /** Electric line (play/tools/wireTool.ts): the plan laid, and the wires as they were before. */
  wire?: { steps: WireStep[]; before: Record<string, number> };
}

/** "made" : le joueur a posé ; "taken" : le joueur a repris. */
export interface Step {
  kind: "made" | "taken";
  pieces: Piece[];
  line?: LaidLine;
  /** A monument set elsewhere: undone, it goes back where it was. */
  move?: Move;
}

export interface Move {
  from: Piece;
  to: Piece;
}

export interface Outcome {
  /** Nombre de bâtiments défaits ou refaits. */
  done: number;
  /** Le texte du refus du moteur, s'il y en a un (ex. trop loin). */
  refused: string;
}

type Send = (a: Action) => GameEvent[];

export class History {
  private past: Step[] = [];
  private future: Step[] = [];

  constructor(private send: Send) {}

  get undoable(): number {
    return this.past.length;
  }
  get redoable(): number {
    return this.future.length;
  }

  /** Une pose ou une reprise du joueur vient d'avoir lieu. Ce qu'on avait à refaire est perdu. */
  record(step: Step): void {
    if (!step.pieces.length && !step.line && !step.move) return;
    this.past.push(step);
    if (this.past.length > HISTORY_SIZE) this.past.shift();
    this.future = [];
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }

  undo(): Outcome {
    return this.run(this.past, this.future);
  }

  redo(): Outcome {
    return this.run(this.future, this.past);
  }

  /** A line is taken off with its earth given back, or laid again (the rules grade it anew). */
  private line(kind: Step["kind"], line: LaidLine, from: Step[], to: Step[]): Outcome {
    const off = kind === "made";
    const high = line.high ? { high: true } : {};
    if (line.wire) return this.wire(kind, line, line.wire, from, to);
    if (line.road) return this.road(kind, line, line.road, from, to);
    const events = this.send(line.mono ? off ? { type: "mono", op: "erase", tiles: line.mono.fresh, earth: line.earth } : { type: "mono", op: "track", steps: line.mono.steps } : line.was ? { type: "repave", tiles: line.tiles, kind: line.kind, ...(off ? { back: line.was } : {}) } : line.ground ? { type: "groundBack", ...line.ground[off ? "before" : "after"] } : off ? { type: "path", tiles: line.tiles, on: false, earth: line.earth } : { type: "path", tiles: line.tiles, on: true, kind: line.kind, ...high });
    const no = events.find((e) => e.type === "refused");
    if (no?.type === "refused") {
      from.push({ kind, pieces: [], line });
      return { done: 0, refused: no.text };
    }
    to.push({ kind: off ? "taken" : "made", pieces: [], line });
    return { done: 1, refused: "" };
  }

  /** Taken off: every tile of the plan, then those that were there are laid as they were. Or the plan is laid again. */
  private wire(kind: Step["kind"], line: LaidLine, { steps, before }: NonNullable<LaidLine["wire"]>, from: Step[], to: Step[]): Outcome {
    const off = kind === "made";
    const keys = steps.map((x) => x.key), beside = keys.flatMap((k) => ([0, 1, 2, 3] as const).map((side) => nextKey(k, side)));
    // erasing a tile takes the link its neighbours had towards it: they are laid again too
    const again = [...new Set([...keys, ...beside])].filter((k) => before[k]).map((key) => ({ key, links: before[key] }));
    const events = off
      ? [...this.send({ type: "wire", op: "erase", tiles: keys }), ...(again.length ? this.send({ type: "wire", op: "lay", steps: again }) : [])]
      : this.send({ type: "wire", op: "lay", steps });
    const no = events.find((e) => e.type === "refused");
    if (no?.type === "refused") {
      from.push({ kind, pieces: [], line });
      return { done: 0, refused: no.text };
    }
    to.push({ kind: off ? "taken" : "made", pieces: [], line });
    return { done: 1, refused: "" };
  }

  /** Road works are stopped and what they did is taken back; or they are ordered again. */
  private road(kind: Step["kind"], line: LaidLine, road: NonNullable<LaidLine["road"]>, from: Step[], to: Step[]): Outcome {
    const off = kind === "made";
    const events = this.send(off ? { type: "roadCancel", id: road.id, back: { tiles: line.tiles, earth: line.earth } } : { type: "road", tiles: road.line, width: road.width, kind: line.kind, flat: true });
    const no = events.find((e) => e.type === "refused");
    if (no?.type === "refused") {
      from.push({ kind, pieces: [], line });
      return { done: 0, refused: no.text };
    }
    const again = events.find((e) => e.type === "roadOrdered");
    to.push({ kind: off ? "taken" : "made", pieces: [], line: again?.type === "roadOrdered" ? { ...line, road: { ...road, id: again.id } } : line });
    return { done: 1, refused: "" };
  }

  /** Back where it was (or there again, redoing), with the earth the move dug. */
  private move(m: Move, from: Step[], to: Step[]): Outcome {
    const { id, x, y, r, cells } = m.from;
    const events = this.send({ type: "moveMonument", id, x, y, r, cells, back: true, ...(m.to.earth ? { earth: m.to.earth } : {}) });
    const no = events.find((e) => e.type === "refused");
    if (no?.type === "refused") {
      from.push({ kind: "made", pieces: [], move: m });
      return { done: 0, refused: no.text };
    }
    to.push({ kind: "made", pieces: [], move: { from: m.to, to: m.from } });
    return { done: 1, refused: "" };
  }

  /** Défait le dernier geste de `from` et le range dans `to`. Ce qui est refusé reste dans `from`. */
  private run(from: Step[], to: Step[]): Outcome {
    const step = from.pop();
    if (!step) return { done: 0, refused: "" };
    if (step.line) return this.line(step.kind, step.line, from, to);
    if (step.move) return this.move(step.move, from, to);
    // le geste contraire : une pose se défait en reprenant, une reprise en reposant
    const back: Piece[] = [], left: Piece[] = [];
    let refused = "";
    for (const piece of [...step.pieces].reverse()) {
      const events = step.kind === "made"
        ? this.send({ type: "dismantle", id: piece.id, ...(piece.earth ? { earth: piece.earth } : {}) })
        : this.send({ type: "place", build: piece.build, x: piece.x, y: piece.y, r: piece.r, cells: piece.cells });
      const placed = events.find((e) => e.type === "placed");
      if (events.some((e) => e.type === "dismantled" || e.type === "placed")) back.unshift({ ...piece, id: placed?.type === "placed" ? placed.id : piece.id });
      else {
        left.unshift(piece);
        const no = events.find((e) => e.type === "refused");
        if (no?.type === "refused") refused = no.text;
      }
    }
    // le geste contraire, une fois fait, devient le geste à refaire
    if (back.length) to.push({ kind: step.kind === "made" ? "taken" : "made", pieces: back });
    if (left.length) from.push({ kind: step.kind, pieces: left });
    return { done: back.length, refused };
  }
}
