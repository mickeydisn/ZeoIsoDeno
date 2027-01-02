/**
 * The straps and belts: their pieces on the ground, the mouths where they go under, the arms the player placed, and
 * the goods that ride them (sent with their speed: the worker moves them alone between two sends). Pure.
 */
import { armLabel, beltLabel, goodLabel, TUNNEL_IN, TUNNEL_OUT } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import { ITEM_STRIDE, type SceneGround, type SceneItems, type SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { armEnds, armPower, armsOf } from "../../../../../../libs/engine/game/machines/arms.ts";
import { along } from "../../../../../../libs/engine/game/roads/pathCurve.ts";
import type { Belt, GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import { heading8, sideOf, SIDES, xy } from "./geo.ts";
import { type Land, steps } from "./paths.ts";

type Tile = SceneGround | SceneSprite;
const kindOfBelt = (s: GameState, b: Belt): "belt" | "strap" => s.paths[b.tiles[0]] === "strap" ? "strap" : "belt";

/** The pieces of the lines. */
export function beltThings(s: GameState, land: Land): Tile[] {
  const out: Tile[] = [], done = new Set<string>();
  for (const belt of s.belts ?? []) {
    const kind = kindOfBelt(s, belt), under = new Set(belt.under ?? []), at = belt.tiles.map(xy);
    at.forEach(([x, y], i) => {
      const k = belt.tiles[i], [px, py] = at[i - 1] ?? [2 * x - (at[i + 1]?.[0] ?? x + 1), 2 * y - (at[i + 1]?.[1] ?? y)];
      const [nx, ny] = at[i + 1] ?? [2 * x - px, 2 * y - py];
      const exit = sideOf(nx - x, ny - y), entry = sideOf(px - x, py - y), run = SIDES[exit].dir;
      if (under.has(k)) {
        // the mouths stand where the line dives and where it comes back up
        const mouth = (label: string, j: number) => {
          const [mx, my] = at[j];
          out.push({ kind: "sprite", id: `net:mouth:${belt.tiles[j]}`, label, x: mx, y: my, w: 1, h: 1, dir: run });
        };
        if (i > 0 && !under.has(belt.tiles[i - 1])) mouth(TUNNEL_IN, i - 1);
        if (i + 1 < at.length && !under.has(belt.tiles[i + 1])) mouth(TUNNEL_OUT, i + 1);
        return;
      }
      if (done.has(k)) return;
      done.add(k);
      const turn = entry === (exit + 1) % 4 ? "left" : entry === (exit + 3) % 4 ? "right" : "straight";
      const label = beltLabel(kind, turn);
      out.push({ kind: "ground", id: `net:${k}`, x, y, look: "belt", label, dir: run }, ...steps(s.paths, land, x, y, kind, label));
    });
  }
  return out;
}

/** The arms the player placed: the claw follows the rules (frame 0 at the source, 3 at the other end). */
export function armThings(s: GameState, rules: Rules): SceneSprite[] {
  return armsOf(s, rules).map((p) => {
    const { back, front } = armEnds(p), [bx, by] = xy(back), [fx, fy] = xy(front), cell = p.cells[0];
    const label = armLabel(armPower(s, rules, p) > 0);
    return { kind: "sprite", id: `net:arm:${p.id}`, label, x: cell.x, y: cell.y, w: 1, h: 1, dir: heading8(fx - bx, fy - by), frame: Math.round((p.arm?.k ?? 0) * 3) };
  });
}

/** Tiles a second the pieces make (beltRate x the gap of the rules, at the usual settings). */
const PACE = { strap: 0.5, belt: 2 };
/** Seconds between two sends of the goods. */
const SEND = 0.4;

export class BeltGoods {
  private labels: string[] = [];
  /** By line: the text of its pieces at the last send; the same again: the line is jammed. */
  private read = new Map<string, string>();
  private sent = -1;
  private last = "";

  /** The goods to send, or null when what the worker has is still right. `now` is real (ms), the game goes `speed` times as fast. */
  update(s: GameState, now: number, speed = 1): SceneItems | null {
    const belts = s.belts ?? [];
    if (this.sent >= 0 && now - this.sent < SEND * 1000) return null;
    const signature = belts.map((b) => b.line?.map((p) => `${p[0]}${p[1].toFixed(2)}`).join() ?? "").join("|");
    // nothing moves: the worker must still be told once that it stands still
    if (signature === this.last && !belts.some((b) => this.read.get(b.tiles[0]) !== "still")) return null;
    this.sent = now;
    this.last = signature;
    const at: number[] = [];
    for (const belt of belts) {
      const kind = kindOfBelt(s, belt), line = belt.line ?? [], text = line.map((p) => p[1].toFixed(2)).join();
      const before = this.read.get(belt.tiles[0]), jammed = before === text || before === "still";
      const stands = jammed && line.length > 0 && (before === "still" || before === text);
      this.read.set(belt.tiles[0], stands ? "still" : text);
      const under = new Set(belt.under ?? []), pace = stands ? 0 : PACE[kind] * speed;
      for (const [item, pos] of line) {
        const u = pos - 0.5;
        if (under.has(belt.tiles[Math.max(0, Math.round(u))])) continue;
        const p = along(belt.tiles, u), q = along(belt.tiles, u + 0.1);
        let label = this.labels.indexOf(goodLabel(item));
        if (label < 0) label = this.labels.push(goodLabel(item)) - 1;
        at.push(p.x, p.z, label, ((q.x - p.x) / 0.1) * pace, ((q.z - p.z) / 0.1) * pace);
      }
    }
    return { labels: [...this.labels], at: new Float32Array(at) };
  }

  /** How many pieces are in an array sent. */
  static count = (items: SceneItems): number => items.at.length / ITEM_STRIDE;
}
