/**
 * The buildings with the worked-iron look beside the age 1 hut, in the real page, all at work:
 * normal zoom and a closer crop, by day and by night.
 *   deno run -A --no-lock usines.ts <port> <folder of the pictures> <prefix> [set: premier | a]
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out, prefix = "usines", which = "premier"] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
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
  await p.evaluate((which) => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    // [piece, tile from the player (east, south), width]
    const sets: Record<string, [string, number, number, number][]> = {
      premier: [["hutte", -3, 1, 2], ["charpentier", -7, -3, 3], ["forge", -2, -3, 3], ["machine_vapeur", 3, -3, 3], ["centrale", -7, 1, 4]],
      a: [["hutte", -3, 1, 2], ["mine_fer", -6, -3, 3], ["poste_pierres", -2, -3, 2], ["bas_fourneau", 1, -3, 2], ["four_briques", 4, -3, 2]],
    };
    (sets[which] ?? sets.premier).forEach(([piece, x, y, w], i) => {
      const def = S.rules.builds.find((d: any) => d.id === (piece === "hutte" ? "hut" : null) || d.building === piece);
      if (!def) return console.error("no build for " + piece);
      const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + x + (k % w), y: Y + y + Math.floor(k / w) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    s.nextId = 1000;
    // for the picture every building works
    const m = j.works.moving, set = m.setWorking.bind(m);
    m.setWorking = () => set(() => true);
    S.dispatch({ type: "tick", dt: 0.1 });
  }, which);
  await p.waitForFunction(() => !(globalThis as any).__jeu.works.pending, { timeout: 60000, polling: 500 }).catch(() => console.log("RATE not all drawn"));
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  for (const [name, hour] of [["jour", 12], ["nuit", 23]] as const) {
    await p.evaluate((h) => {
      const j = (globalThis as any).__jeu, S = j.session;
      j.works.workingFrom = null;
      S.state.time = ((h - 9 + 24) % 24) / 24 * 24 * 60;
      S.dispatch({ type: "tick", dt: 0.1 });
    }, hour);
    await wait(2500);
    await p.screenshot({ path: `${out}/${prefix}-${name}.png` as any });
    await p.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2.4 });
    await wait(1500);
    await p.screenshot({ path: `${out}/${prefix}-${name}-pres.png` as any, clip: { x: 80, y: 70, width: 1000, height: 560 } });
    await p.setViewport({ width: 1200, height: 800 });
    await wait(500);
    if (name === "jour") console.log(await p.evaluate(() => {
      const w = (globalThis as any).__jeu.works, v = (globalThis as any).__w3d, f = w.fires.fires[0], cam = v.camera;
      const at = f && cam && new (cam.position.constructor)(f.x, f.y, f.z).project(cam);
      return JSON.stringify({ at, f, inScene: !!w.fires.mesh?.parent, visible: w.group.visible, ground: v.player?.pos });
    }));
    console.log("OK", name, await p.evaluate(() => {
      const w = (globalThis as any).__jeu.works;
      return JSON.stringify({ smoke: w.moving.smoke().slice(0, 3), n: w.moving.smoke().length, fires: w.fires.fires.length });
    }));
  }
} finally { await b.close(); }
