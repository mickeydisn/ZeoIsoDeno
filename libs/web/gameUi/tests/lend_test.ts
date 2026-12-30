/** The button on a workshop: a click opens its window, held it makes the workshop go faster, in a game that has it. */
import { assertEquals } from "@std/assert";
import { withHandHelp } from "@iso-engine/game/work/handHelp.ts";
import type { Action, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import type { PlayContext } from "../play/context.ts";
import { Gather } from "../play/tools/gather.ts";
import type { GameSession } from "../games/session.ts";

const plain = { settings: { workReach: 5 }, builds: [{ id: "oven", workshop: { in: [], out: [], seconds: 4 } }, { id: "hut" }] } as unknown as Rules;
const oven = { id: 7, build: "oven", x: 0, y: 0, cells: [{ x: 0, y: 0 }], built: true, cycle: 1 } as unknown as Placed;

function hands(rules: Rules, me = { x: 2, y: 0 }) {
  const sent: Action[] = [], said: string[] = [], rings: (number | null)[] = [];
  const session = { state: { player: me, placed: [oven] } as unknown as GameState, dispatch: (a: Action) => void sent.push(a) } as unknown as GameSession;
  const play = { rules, session, pointer: { x: 0, y: 0 }, screen: { hud: { holding: (n: number | null) => rings.push(n), message: (t: string) => said.push(t) } } } as unknown as PlayContext;
  const gather = new Gather(play);
  return { gather, sent, said, rings, hold: (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) gather.help(0.05, session, rules); } };
}

Deno.test("a short click opens the window, a held one helps and opens nothing", () => {
  const g = hands(withHandHelp(plain));
  assertEquals(g.gather.lend(oven), true);
  g.hold(0.1);
  assertEquals([g.gather.clicked(), g.sent], [7, []]);
  g.gather.lend(oven), g.hold(1);
  assertEquals([g.sent.length > 4, g.sent[0], g.rings.at(-1)], [true, { type: "work", id: 7, dt: 0 }, 0.25]);
  assertEquals([g.gather.clicked(), g.rings.at(-1)], [null, null]);
});

Deno.test("too far it says so once; a hut, a workshop switched off, another game: the window as before", () => {
  const far = hands(withHandHelp(plain), { x: 30, y: 0 });
  far.gather.lend(oven), far.hold(1);
  assertEquals([far.sent, far.said], [[], ["Approche-toi pour aider."]]);
  const g = hands(withHandHelp(plain));
  assertEquals([{ ...oven, build: "hut" }, { ...oven, conf: { off: true } }].map((p) => g.gather.lend(p as Placed)), [false, false]);
  assertEquals(hands(plain).gather.lend(oven), false);
});
