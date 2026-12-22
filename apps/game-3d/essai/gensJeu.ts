/**
 * Three lumberjacks in the real page of the game, by the hut, the fire and the wood pile, at the normal zoom and closer.
 *   ZEO_ENTRY=apps/game-3d/essai/gensGame.ts deno run -A serveur.ts <worktree> <port>   (started by this script)
 *   deno run -A --no-lock gensJeu.ts <worktree> <port> <out.png>
 */
import { launch, wait } from "./lib.ts";

const [root, port, out] = Deno.args;
const server = new Deno.Command("deno", {
  args: ["run", "-A", "--no-lock", "--config", `${root}/deno.json`, `${root}/apps/game-3d/essai/serveur.ts`, root, port],
  env: { ZEO_ENTRY: "apps/game-3d/essai/gensGame.ts" },
}).spawn();
const browser = await launch();
try {
  for (let i = 0; i < 120; i++) {
    if (await fetch(`http://127.0.0.1:${port}/atelier/`).then((r) => r.ok).catch(() => false)) break;
    await wait(500);
  }
  const p = await browser.newPage();
  await p.setViewport({ width: 1100, height: 760 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 300)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(2500);
  await p.evaluate(async () => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const spots = [["hutte", -4, -3, 2], ["feu_de_camp", -1, -2, 1], ["tas_de_bois", 2, -2, 1]] as const;
    spots.forEach(([piece, x, y, w], i) => {
      const def = S.rules.builds.find((d: any) => d.id === (piece === "hutte" ? "hut" : null) || d.building === piece);
      const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + x + (k % w), y: Y + y + Math.floor(k / w) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: piece === "tas_de_bois" ? [{ id: "wood", n: 999 }] : [], input: [], worker: null, supply: null });
    });
    s.nextId = 1000;
    s.time = 3 / 24 * 24 * 60; // noon
    S.dispatch({ type: "tick", dt: 0.1 });
    await (globalThis as any).__gens([
      { x: X - 1.4, y: Y - 0.2, turn: 0.5, clip: "walk", time: 0.33, log: true },
      { x: X + 0.9, y: Y - 0.6, turn: 1.4, clip: "chop", time: 0.3, axe: true },
      { x: X + 1.8, y: Y + 0.3, turn: -0.4, clip: "idle", time: 0.2 },
    ]);
  });
  await p.waitForFunction(() => [900, 901, 902].every((id) => (globalThis as any).__jeu.works.shown.has(id)), { timeout: 60000, polling: 500 }).catch(() => console.log("RATE not all drawn"));
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  await wait(4000);
  const full = await p.screenshot({ encoding: "base64" }) as string;
  // the same place twice as large, under the first picture
  const url = await p.evaluate(async (data: string) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = document.createElement("canvas"), ctx = c.getContext("2d")!;
    c.width = image.width;
    c.height = image.height * 2;
    ctx.drawImage(image, 0, 0);
    ctx.drawImage(image, image.width / 4, image.height / 4, image.width / 2, image.height / 2, 0, image.height, image.width, image.height);
    return c.toDataURL("image/png").split(",")[1];
  }, full);
  await Deno.writeFile(out, Uint8Array.from(atob(url), (c) => c.charCodeAt(0)));
  console.log("picture written:", out);
} finally {
  await browser.close();
  server.kill();
}
