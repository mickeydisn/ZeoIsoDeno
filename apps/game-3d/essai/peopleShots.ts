/**
 * Pictures of the people: the trades and the ages on a board, the player's three bodies, and a busy village in the
 * normal game. serveur.ts must run with ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts.
 *   deno run -A --no-lock peopleShots.ts <port> <shots folder>
 */
import { launch, wait } from "./lib.ts";

const [port = "8112", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const TRADES = ["none", "miner", "carrier", "builder", "farmer", "cook", "smith", "scholar"];
const FRENCH = ["sans métier", "mineur", "porteur", "bâtisseur", "fermier", "cuisinier", "forgeron", "savant"];
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !m.text().includes("404") && console.log("CONSOLE", m.text().slice(0, 900)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__board && !(globalThis as any).__w3d.world.progress().busy, { timeout: 120000, polling: 500 });
  const board = async (name: string, rows: unknown[][], pixels: number, words: string[]) => {
    const data = await p.evaluate((r: any, px: number, w: string[]) => (globalThis as any).__board(r, px, w), rows, pixels, words) as string;
    await Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    console.log("written", name);
  };
  const row = (sex: string, age: number) => TRADES.map((trade, i) => ({ look: { sex, trade, age, v: i % 4 } }));
  await board("planche-metiers", [row("male", 1), row("female", 1), row("male", 5), row("female", 5)], 130, FRENCH);
  const ages = [1, 3, 5, 7, 9, 10];
  await board("planche-ages", ["male", "female"].map((sex) => ages.map((age, i) => ({ look: { sex, trade: "none", age, v: i % 4 } }))), 160, ages.map((a) => `âge ${a}`));
  const hero = (style: string, suit: number, accent: number) => ({ look: { sex: "male", trade: "none", age: 1, v: 0, hero: { style, suit, accent } } });
  const three = [hero("astronaut", 0xcbc3ae, 0xd9702a), hero("worker", 0x3d5e94, 0xe0b030), hero("mage", 0x5a3f7a, 0xc9a23a)];
  await board("joueur", [three, three.map((h) => ({ ...h, clip: "walk", cycle: 0.3 }))], 240, ["astronaute", "ouvrier", "magicien"]);
  await board("gestes", [["walk", "carry", "run", "swing", "hammer", "gather", "sit", "jump"].map((clip) => ({ look: { sex: "male", trade: "farmer", age: 1, v: 0 }, clip, cycle: 0.4 }))], 150, ["walk", "carry", "run", "swing", "hammer", "gather", "sit", "jump"]);
  // the village: buildings of each trade around the player, people at work, walking and resting
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const defs = S.rules.builds.filter((d: any) => d.age <= 1 && !d.salvage && !d.stages);
    const spots = [[-6, -4], [-2, -5], [3, -4], [-7, 1], [5, 1], [-4, 3], [2, 4], [7, -3]];
    spots.forEach(([x, y], i) => {
      const def = defs[i % defs.length], cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: X + x + a, y: Y + y + c }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    for (let i = 0; i < 36; i++) {
      s.citizens.push({ id: 5000 + i, name: "N" + i, home: 900, job: i % 3 ? 900 + (i % 8) : null, depot: null, phase: "idle", x: X - 5 + (i % 9) * 1.2 + Math.sin(i * 7) * 0.5, y: Y - 2 + Math.floor(i / 9) * 1.3 + Math.cos(i * 5) * 0.5, carry: i % 5 ? null : { id: i % 2 ? "wood" : "stone", n: 1 }, route: [], leg: 0, timer: 0, why: null });
    }
    s.nextId = 9000;
    s.time = 3 / 24 * 24 * 60;
  });
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  await wait(9000);
  await p.screenshot({ path: `${out}/village-jeu.png` as any });
  console.log("written village-jeu");
} finally {
  await b.close();
}
