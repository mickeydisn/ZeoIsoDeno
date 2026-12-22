/**
 * The trades of the people: a close board (men, women, builds and the survivor) and a village of 30 at the game's zoom.
 * serveur.ts runs with ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts.
 *   deno run -A --no-lock peopleTrades.ts <port> <folder>
 */
import { launch, wait } from "./lib.ts";

const [port = "8112", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const TRADES = ["farmer", "farmer", "miner", "carrier", "builder", "cook", "smith", "scholar", "fisher", "none"];
const WORDS = ["bûcheron", "fermier", "mineur", "porteur", "bâtisseur", "cuisinier", "forgeron", "savant", "pêcheur", "sans métier"];
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !m.text().includes("404") && console.log("CONSOLE", m.text().slice(0, 900)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__board && !(globalThis as any).__w3d.world.progress().busy, { timeout: 120000, polling: 500 });
  // the second farmer of the men is the straw hat; the women's first farmer is the gatherer
  const one = (sex: string, i: number, more = 0) => ({ look: { sex, trade: TRADES[i], age: 1, v: (i === 1 ? 1 : 0) + more * 2 }, load: i === 0 && sex === "male" ? 1 : 0 });
  const survivor = { look: { sex: "male", trade: "survivor", age: 1, v: 0 } };
  const rows = [
    [survivor, ...[1, 2, 3].map((v) => ({ look: { sex: "male", trade: "miner", age: 1, v } })), ...[1, 2, 3].map((v) => ({ look: { sex: "female", trade: "cook", age: 1, v } }))],
    TRADES.map((_, i) => one("male", i)),
    TRADES.map((_, i) => one("female", i)),
  ];
  const data = await p.evaluate((r: any, w: string[]) => (globalThis as any).__board(r, 150, w), rows, WORDS) as string;
  await Deno.writeFile(`${out}/metiers-2.png`, Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
  console.log("written metiers-2");
  const shapes = [TRADES.map((_, i) => one("male", i)), TRADES.map((_, i) => one("female", i))];
  const black = await p.evaluate((r: any, w: string[]) => (globalThis as any).__board(r, 130, w, true), shapes, WORDS) as string;
  await Deno.writeFile(`${out}/metiers-silhouettes.png`, Uint8Array.from(atob(black), (c) => c.charCodeAt(0)));
  console.log("written metiers-silhouettes");
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const all = S.rules.builds, foods = S.rules.settings.foods ?? [];
    const defs = [
      all.find((d: any) => d.role === "relay"),
      all.find((d: any) => d.role === "school"),
      all.find((d: any) => d.extractor?.item === "wood"),
      all.find((d: any) => d.extractor?.item === "stone"),
      all.find((d: any) => d.extractor?.item === "fish"),
      all.find((d: any) => d.workshop?.out.some((o: any) => foods.includes(o.id))),
      all.find((d: any) => d.workshop && !d.workshop.out.some((o: any) => foods.includes(o.id))),
    ].filter(Boolean);
    defs.forEach((def: any, i: number) => {
      const x = X - 9 + i * 3, y = Y - 7, cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c }));
      s.placed.push({ id: 900 + i, build: def.id, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    for (let i = 0; i < 30; i++) {
      const job = i % (defs.length + 1);
      s.citizens.push({ id: 5000 + i, name: "N" + i, home: 900, job: job < defs.length ? 900 + job : null, depot: null, phase: "idle", x: X - 5 + (i % 6) * 1.9 + Math.sin(i * 7) * 0.4, y: Y - 3 + Math.floor(i / 6) * 1.5 + Math.cos(i * 5) * 0.4, carry: null, route: [], leg: 0, timer: 0, why: null });
    }
    s.nextId = 9000;
    s.time = 3 / 24 * 24 * 60;
  });
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  await wait(9000);
  await p.screenshot({ path: `${out}/village-2.png` as any });
  console.log("written village-2");
} finally {
  await b.close();
}
