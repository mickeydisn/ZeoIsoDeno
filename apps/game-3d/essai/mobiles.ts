/**
 * The moving parts in the real page: a mill, gears, a steam engine and an oil pump put near
 * the player and told to work; two pictures a moment apart show what turned.
 *   deno run -A --no-lock mobiles.ts <port> <folder of the pictures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const check = (n: string, ok: boolean, info: unknown = "") => console.log(ok ? "OK  " : "RATE", n, ok ? "" : JSON.stringify(info));
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 60000 });
  await wait(3500);
  await p.evaluate(() => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const spots = [["moulin_vent", -5, -5], ["taillerie_engrenages", -1, -5], ["machine_vapeur", 3, -5], ["puits_petrole", -3, -1]] as const;
    spots.forEach(([piece, x, y], i) => {
      const def = S.rules.builds.find((d: any) => d.building === piece);
      const cells = Array.from({ length: 9 }, (_, k) => ({ x: X + x + (k % 3), y: Y + y + Math.floor(k / 3) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    s.nextId = 1000;
    S.dispatch({ type: "tick", dt: 0.1 });
  });
  // a drawing not made yet waits for a later frame: wait until the four are there
  await p.waitForFunction(() => [900, 901, 902, 903].every((id) => (globalThis as any).__jeu.works.shown.has(id)), { timeout: 60000, polling: 500 }).catch(async () => {
    console.log("RATE not all drawn", await p.evaluate(() => JSON.stringify([(globalThis as any).__jeu.works.pending, (globalThis as any).__jeu.session.state.placed.map((q: any) => [q.id, q.build, q.x, q.y])])));
  });
  await wait(1000);
  // told to work: the trial has no crew nor stock (the rule of "at work" has its own test)
  const kinds = await p.evaluate(() => {
    const m = (globalThis as any).__jeu.works.moving;
    m.setWorking(() => true);
    m.setWorking = () => false;
    return m.group.children.length;
  });
  check("moving parts are in the scene", kinds >= 6, kinds);
  const pose = () => p.evaluate(() => (globalThis as any).__jeu.works.moving.group.children.map((c: any) => Array.from(c.instanceMatrix.array).slice(0, 12)));
  await wait(500);
  const first = await pose();
  await p.screenshot({ path: `${out}/mobiles-1.png` as any });
  await wait(700);
  const second = await pose();
  await p.screenshot({ path: `${out}/mobiles-2.png` as any });
  check("they turned between the two pictures", JSON.stringify(first) !== JSON.stringify(second));
} finally { await b.close(); }
