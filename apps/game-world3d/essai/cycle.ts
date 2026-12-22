/**
 * Day, night and seasons in the real page: the same small camp at 6 moments, shots + images per second.
 *   deno run -A --no-lock cycle.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 300)));
  await p.goto(`http://127.0.0.1:${port}/game-world3d/?jeu&direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 60000 });
  await wait(3200);
  // the same small camp as machines.ts, with a fire
  await p.evaluate(() => {
    const S = (globalThis as any).__jeu.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const put = (id: number, build: string, x: number, y: number) => s.placed.push({ id, build, x: X + x, y: Y + y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: X + x + a, y: Y + y + b })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    s.nextId = 500; s.age = 2;
    put(100, "hut", -5, -3); put(101, "campfire", -1, -3); put(103, "woodpile", 1, 1);
    for (let x = -5; x < 6; x++) s.paths[`${X + x},${Y - 1}`] = true;
    S.dispatch({ type: "tick", dt: 0.1 });
  });
  await wait(1200);
  // [name, hour, season (0..3), day in the season]
  const views: [string, number, number][] = [["1-aube", 6.6, 0], ["2-midi", 13, 1], ["3-crepuscule", 19.2, 1], ["4-nuit", 23.5, 1], ["5-automne", 15.5, 2], ["6-hiver", 14.5, 3]];
  for (const [name, hour, season] of views) {
    // time that gives this hour on day 2 of the season (the clock is worked out from state.time alone)
    await p.evaluate((hour: number, season: number) => {
      const g = globalThis as any, st = g.__jeu.session.state, c = st.__c ?? (st.__c = { day: 12 * 60, start: 16 });
      const days = season * 4 + 1 + hour / 24; // in days since the very start of the year
      st.time = (days - c.start / 24) * c.day;
    }, hour, season);
    await wait(2500);
    const fps = await p.evaluate(() => new Promise<number>((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 1500 ? requestAnimationFrame(f) : res(n / 1.5); }; requestAnimationFrame(f); }));
    const plate = await p.evaluate(() => document.querySelector(".jeu-clock")?.textContent ?? "");
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("OK  ", name, `${fps.toFixed(0)} images/s`, plate);
  }
} finally { await b.close(); }
