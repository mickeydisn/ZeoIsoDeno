/**
 * The first buildings in the real page, at the normal zoom, by day and by night.
 *   deno run -A --no-lock premiers.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 400)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 60000 });
  await wait(2500);
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const spots = [["hutte", -4, -3, 2], ["feu_de_camp", -1, -2, 1], ["tas_de_bois", 2, -2, 1]] as const;
    spots.forEach(([piece, x, y, w], i) => {
      const def = S.rules.builds.find((d: any) => d.id === (piece === "hutte" ? "hut" : null) || d.building === piece);
      const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + x + (k % w), y: Y + y + Math.floor(k / w) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: piece === "tas_de_bois" ? [{ id: "wood", n: 999 }] : [], input: [], worker: null, supply: null });
    });
    s.nextId = 1000;
    S.dispatch({ type: "tick", dt: 0.1 });
  });
  await p.waitForFunction(() => [900, 901, 902].every((id) => (globalThis as any).__jeu.works.shown.has(id)), { timeout: 60000, polling: 500 }).catch(() => console.log("RATE not all drawn"));
  // the hints and the panels out of the way
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  for (const [name, hour] of [["jour", 12], ["nuit", 23]] as const) {
    // the calendar starts at 9 h: state.time alone gives the hour
    await p.evaluate((h) => {
      const S = (globalThis as any).__jeu.session;
      S.state.time = ((h - 9 + 24) % 24) / 24 * 24 * 60;
      S.dispatch({ type: "tick", dt: 0.1 });
    }, hour);
    await wait(3000);
    await p.screenshot({ path: `${out}/jeu-${name}.png` as any });
    console.log("OK", name);
  }
} finally { await b.close(); }
