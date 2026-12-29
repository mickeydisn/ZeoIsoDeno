/**
 * The drawing order round a high bridge: water, boat, deck, then who passes on the deck. The deck of a high bridge is a
 * sprite sorted a little farther than it is, so what passes on it stays over it; a boat that is under it is sorted farther still.
 * Pure.
 */
import type { SceneGround, SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import { key } from "./geo.ts";
import { turnPoint } from "../../../../../../libs/engine/iso/turn.ts";

/** Quarter turns of the view: which side of a deck is the near one. */
export const deckView = { turn: 0 };

/** Tiles: half a car on the deck, half a boat under it. */
export const DECK_BACK = 2;
const HULL = 1.7;
/** The pillars stand behind a boat that passes under. */
const FOOT_BACK = 2 * DECK_BACK + 1;

/** The ways, with as sprites the high decks and those so far over their ground that they are raised (`beyond`, in levels). */
export const liftDecks = (ways: SceneGround[], decks: GameState["decks"], beyond: (x: number, y: number) => number = () => 0): (SceneGround | SceneSprite)[] =>
  ways.map((t) => {
    if (!t.label?.startsWith("bridge_")) return t;
    const lift = beyond(t.x, t.y);
    if (!lift && decks?.[key(t.x, t.y)] === undefined) return t;
    return { kind: "sprite", id: t.id, label: t.label, x: t.x, y: t.y, w: 1, h: 1, dir: t.dir as SceneSprite["dir"], behind: t.label.includes("_foot_") ? FOOT_BACK : DECK_BACK, ...(lift ? { lift } : {}) };
  });

/** How much farther a boat at (x, y) is sorted: under a high deck until its stern is out on the near side. */
export function underDeck(decks: GameState["decks"], x: number, y: number): number {
  if (!decks) return 0;
  const i = Math.round(x), j = Math.round(y);
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      if (decks[key(i + dx, j + dy)] === undefined) continue;
      const [u, v] = turnPoint(deckView.turn, x - i - dx, y - j - dy), out = u + v; // negative: nearer to the viewer than this tile of the deck
      if (out > -HULL) return 2 * DECK_BACK;
    }
  }
  return 0;
}
