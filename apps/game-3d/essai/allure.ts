// Proof that the paint linked aside gives the same look as the paint given at once: same land, place, hour and zoom,
// "before" (the driver extension hidden: painted at once) | "after". Also times how long the plain ground is seen,
// on a new game and on "Continuer". Writes meme-allure.png.
// deno run -A allure.ts <port> <shots folder>
const { launch, wait } = await import("./lib.ts");
const [port = "8119", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const shots: [string, string][] = [];
/** Ms from the first frame of the game to the paint of the walls and of the ground. */
const PAINTED = "(() => { const w = globalThis.__w3d; return w && w.realMaterial.version > 0 && w.world.smoothGround.version > 0; })()";
async function open(before: boolean) {
  const p = await b.newPage();
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 400)));
  await p.setViewport({ width: 900, height: 560 });
  await p.evaluateOnNewDocument((hide: boolean) => {
    localStorage.setItem("zeoiso-tuto", "1");
    const G = WebGL2RenderingContext.prototype as any, ext = G.getExtension;
    if (hide) G.getExtension = function (n: string) { return n === "KHR_parallel_shader_compile" ? null : ext.call(this, n); };
  }, before);
  return p;
}
async function game(p: any, label: string, atOnce = false) {
  await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d?.mode === 'player'", { timeout: 150000, polling: 50 });
  if (atOnce) return;
  const t0 = Date.now();
  await p.waitForFunction(PAINTED, { timeout: 60000, polling: 50 });
  console.log(label, "plain ground and walls seen for", Date.now() - t0, "ms");
}
try {
  for (const before of [false, true]) {
    const p = await open(before), tag = before ? "avant" : "apres";
    await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
    await game(p, before ? "painted at once (old way):" : "new game, first visit:", before);
    await wait(4000);
    await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
    // a few buildings round the player, to see walls
    await p.evaluate(() => {
      const s = (globalThis as any).__jeu.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
      const put = (id: number, build: string, x: number, y: number) => s.placed.push({ id, build, x: X + x, y: Y + y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: X + x + a, y: Y + y + c })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
      s.nextId = 500;
      put(100, "hut", -4, -3); put(101, "campfire", -1, -3); put(103, "woodpile", 2, 1);
      (globalThis as any).__jeu.session.dispatch({ type: "tick", dt: 0.1 });
    });
    for (const zoom of ["near", "far"]) {
      if (zoom === "far") {
        await p.mouse.move(450, 280);
        for (let i = 0; i < 8; i++) await p.mouse.wheel({ deltaY: 400 });
      }
      for (const [when, hour] of [["day", 13], ["night", 23]] as const) {
        await p.evaluate((days: number) => ((globalThis as any).__jeu.session.state.time = days * 24 * 60), 3 + (hour - 9) / 24);
        await wait(3000);
        shots.push([`${tag} ${zoom} ${when}`, await p.screenshot({ encoding: "base64" }) as string]);
      }
    }
    if (!before) {
      await p.reload({ waitUntil: "domcontentloaded" });
      await game(p, "Continuer (same browser):");
    }
    await p.close();
  }
  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1800, height: 560 * 4 });
  const order = ["near day", "near night", "far day", "far night"];
  const cell = (tag: string, key: string) => `<figure><img src="data:image/png;base64,${shots.find((s) => s[0] === `${tag} ${key}`)![1]}"><figcaption>${tag === "avant" ? "AVANT" : "APRÈS"} · ${key}</figcaption></figure>`;
  await sheet.setContent(`<style>body{margin:0;display:grid;grid-template-columns:900px 900px}figure{margin:0;position:relative}img{display:block;width:900px}figcaption{position:absolute;top:0;left:0;background:#000;color:#fff;font:20px sans-serif;padding:4px 8px}</style>${order.map((k) => cell("avant", k) + cell("apres", k)).join("")}`);
  await sheet.screenshot({ path: `${out}/meme-allure.png` });
  console.log("written meme-allure.png");
} finally {
  await b.close();
}
