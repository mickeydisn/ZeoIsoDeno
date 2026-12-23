/**
 * The eight animals in the real game: the normal view beside a near one (huit-jeu.png), shown through the rules' API
 * (pens, a cart, a fallen one), and what 40 of them cost against none.
 *   deno run -A --no-lock huit.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8124", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("huit");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (fail(), console.log("RATE page", e.message)));
  let warnings = 0;
  p.on("console", (m: any) => /deleted object/.test(m.text()) ? warnings++ : m.type() === "warn" && /animals|sheep|shader/i.test(m.text()) && console.log("console", m.text().slice(0, 200)));
  p.on("response", (r: any) => r.status() >= 400 && console.log("MISSING", r.status(), r.url()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  const run = <T>(code: string) => p.evaluate(`(() => { const w = __w3d, C = w.scene.children.find((o) => o.userData.flocks), F = C.userData.flocks, S = C.userData.shown; ${code} })()`) as Promise<T>;
  check("the animals are loaded", await run<boolean>(`return !!S;`));
  const wild = await run<string[]>(`return [...F.values()].filter(Boolean).map((f) => f.file.herd.where + " " + f.file.height + " m x" + f.list.length);`);
  console.log("wild flocks at the start", JSON.stringify(wild));
  check("no animal of a pen lives wild", wild.every((f) => !f.startsWith("pen")));
  // an open grass spot: no trunk round it; the wild flocks leave the stage
  await run(`for (const k of [...F.keys()]) F.set(k, null);
    const p = w.player.pos; let best = [p.x, p.z];
    search: for (let d = 0; d < 30; d += 1) for (let a = 0; a < 6.3; a += 0.25) {
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, g = w.world.groundAt(x, z), c = w.world.colorAt(x, z);
      if (g && g.dry && c && c[1] >= c[0] && !w.world.trunksNear(x, z, 4).length && !w.world.trunksNear(x, z + 3, 3).length) { best = [x, z]; break search; }
    }
    window.__spot = best; const [x, z] = best;
    ["cow", "horse", "deer", "sheep"].forEach((k, i) => S.cart("a" + k, k, x + (i - 1.5) * 1.05, z - 0.6, Math.PI / 2 - 0.3));
    ["boar", "wolf", "hen", "rabbit"].forEach((k, i) => S.cart("a" + k, k, x + (i - 1.5) * 0.9, z + 0.55, Math.PI / 2 - 0.3));
    w.player.spawn(x, z + 3);`);
  await wait(6000);
  await run(`const c = w.renderer.domElement; for (const el of document.body.querySelectorAll("*")) if (el !== c && !el.contains(c)) el.style.visibility = "hidden";`);
  const screen = () => run<{ x: number; y: number }>(`const [x, z] = __spot, v = new (w.camera.position.constructor)(x, w.world.groundAt(x, z).y, z); w.camera.updateMatrixWorld(); v.project(w.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };`);
  const shots: Record<string, string> = {};
  const shoot = async (name: string, width: number, height: number) => {
    const m = await screen();
    const clip = { x: Math.max(0, Math.min(1280 - width, m.x - width / 2)), y: Math.max(0, Math.min(720 - height, m.y - height / 2)), width, height };
    shots[name] = `data:image/png;base64,${await p.screenshot({ encoding: "base64", clip })}`;
  };
  await shoot("normal", 640, 360);
  await p.evaluate(() => (globalThis as any).__w3d.leave());
  await wait(8000);
  await run(`w.controls.minDistance = 0.3; const [x, z] = __spot, y = w.world.groundAt(x, z).y; w.controls.target.set(x, y + 0.1, z); w.camera.position.set(x, y + 2.1, z + 3.1); w.controls.update();`);
  await wait(2500);
  await shoot("near", 1280, 600);
  // what the rules ask for: a pen, one pulling, one fallen
  await run(`const [x, z] = __spot, t = (i, j) => ({ x: Math.floor(x) + i, y: Math.floor(z) + j });
    for (const k of ["cow", "horse", "deer", "sheep", "boar", "wolf", "hen", "rabbit"]) S.remove("a" + k);
    S.pen("hens", "hen", 6, [t(-2, 0), t(-1, 0), t(-2, 1), t(-1, 1)]);
    S.down("kill", "deer", x + 1, z + 0.3, 1.2, 0);
    S.cart("pull", "horse", x + 0.2, z - 0.8, Math.PI / 2);`);
  for (let i = 0; i < 12; i++) await run(`const [x, z] = __spot; S.cart("pull", "horse", x + 0.2 + ${i} * 0.03, z - 0.8, Math.PI / 2);`), await wait(60);
  await shoot("api", 1280, 600);
  const cost = await run<Record<string, number>>(`
    const [x, z] = __spot;
    for (const id of ["hens", "kill", "pull"]) S.remove(id);
    ["cow", "horse", "deer", "sheep", "boar", "wolf", "hen", "rabbit"].forEach((k, n) => {
      const tiles = [];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) tiles.push({ x: Math.floor(x) + (n % 4) * 2 - 4 + i, y: Math.floor(z) + Math.floor(n / 4) * 2 - 2 + j });
      S.pen("c" + k, k, 5, tiles);
    });
    w.controls.target.set(x, w.world.groundAt(x, z).y, z); w.camera.position.set(x, w.world.groundAt(x, z).y + 7, z + 8); w.controls.update(); w.camera.updateMatrixWorld();
    const r = w.renderer, gl = r.getContext(), pixel = new Uint8Array(4);
    const measure = () => {
      const draw = () => { r.render(w.scene, w.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
      for (let i = 0; i < 20; i++) draw();
      r.info.autoReset = false; r.info.reset(); draw();
      const calls = r.info.render.calls, triangles = r.info.render.triangles, t = performance.now();
      for (let i = 0; i < 300; i++) draw();
      r.info.autoReset = true;
      return { calls, triangles, ms: (performance.now() - t) / 300 };
    };
    const times = { with: [], without: [] };
    let a, none;
    for (let turn = 0; turn < 3; turn++) {
      C.visible = true; a = measure(); times.with.push(a.ms);
      C.visible = false; none = measure(); times.without.push(none.ms);
    }
    C.visible = true;
    const mid = (v) => v.sort((p, q) => p - q)[1];
    return { msWith: mid(times.with), msWithout: mid(times.without), calls: a.calls - none.calls, triangles: a.triangles - none.triangles };
  `);
  console.log("40 mixed", JSON.stringify(cost), "warnings", warnings);

  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1922, height: 100 });
  const img = (name: string, width: number, text: string) =>
    `<div style="position:relative;width:${width}px"><img src="${shots[name]}" style="display:block;width:${width}px"><b style="position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000">${text}</b></div>`;
  const board = async (file: string, html: string) => {
    await sheet.setContent(`<body style="margin:0;background:#222;font:20px sans-serif;color:#fff">${html}</body>`);
    await sheet.screenshot({ path: `${out}/${file}` as any, fullPage: true });
  };
  await board("huit-jeu.png", `<div style="display:flex;gap:2px;align-items:flex-start">${img("normal", 640, "vue normale, taille réelle")}${img("normal", 1280, "la même x2 : vache cheval cerf mouton / sanglier loup poule lapin")}</div>${img("near", 1922, "de près")}`);
  await board("huit-enclos.png", img("api", 1280, "ce que les règles demandent : un enclos de poules, un cheval qui tire, un cerf tombé"));
} finally {
  await b.close();
}
finish();
