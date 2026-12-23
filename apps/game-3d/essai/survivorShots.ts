/**
 * Pictures of the survivor: close views and the game's camera, beside the lumberjack, or his gestures.
 * serveur.ts runs with ZEO_ENTRY=apps/game-3d/essai/survivorPage.ts.
 *   deno run -A --no-lock survivorShots.ts <port> <folder> [suit,head,gestures] [male|female]
 */
import { launch } from "./lib.ts";

const [port = "8121", out = ".", board = "suit", sex = "male"] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const me = { sex, trade: "survivor", age: 1, v: 0 };
const her = { ...me, sex: "female" };
const jack = { sex: "male", trade: "farmer", age: 1, v: 0 };
const cell = (look: object, turn: number, tilt: number, word = "", clip = "idle", cycle = 0.2) => ({ look, turn, tilt, word, clip, cycle, lod: 0 });
const TURNS: [number, string][] = [[0, "face"], [0.7, "trois quarts"], [Math.PI / 2, "profil"], [Math.PI, "dos"]];
const BOARDS: Record<string, [unknown[][], number, number?, number?, number?]> = {
  suit: [[
    [...TURNS.map(([t, w]) => cell(me, t, 0.12, w)), cell({ ...me, hung: true }, 2.5, 0.12, "casque ôté"), cell(jack, 0.35, 0.12, "bûcheron")],
    [...TURNS.map(([t]) => cell(me, t, 0.9, "caméra du jeu")), cell({ ...me, hung: true }, 0.5, 0.9, "casque ôté"), cell(jack, 0.35, 0.9, "bûcheron")],
  ], 300],
  head: [[
    [...[0, 0.6, Math.PI / 2].map((t) => cell(me, t, 0.1)), cell({ ...me, hung: true }, 2.6, 0.1)],
    [...[0, 0.6, Math.PI / 2].map((t) => cell(me, t, 0.9)), cell({ ...me, hung: true }, 2.6, 0.9)],
  ], 520, 0.75, 0.75, 1.45],
  woman: [[
    [...TURNS.map(([t, w]) => cell(her, t, 0.12, w)), cell({ ...her, hung: true }, 0.4, 0.12, "casque ôté"), cell(me, 0, 0.12, "lui")],
  ], 300],
  gestures: [[
    ["walk", "run", "swing", "swing", "swing"].map((c, i) => cell(i < 2 ? me : { ...me, tool: "axe" }, i < 2 ? 0.9 : 0.6, 0.6, c, c, [0.3, 0.2, 0, 0.3, 0.55][i])),
    ["hammer", "gather", "sit", "carry", "jump"].map((c) => ({ ...cell(c === "hammer" ? { ...me, tool: "hammer" } : me, 0.7, 0.6, c, c, 0.45), load: c === "carry" ? 1 : 0 })),
  ], 230, 1.5, 2.3],
};
const b = await launch();
try {
  const p = await b.newPage();
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !m.text().includes("404") && console.log("CONSOLE", m.text().slice(0, 900)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await p.waitForFunction(() => (globalThis as any).__cells, { timeout: 150000, polling: 300 });
  for (const name of board.split(",")) {
    const [rows, pixels, wide, high, mid] = BOARDS[name];
    const data = await p.evaluate((...a: any[]) => (globalThis as any).__cells(...a), rows, pixels, wide, high, mid) as string;
    await Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    console.log("written", `${out}/${name}.png`);
  }
} finally {
  await b.close();
}
