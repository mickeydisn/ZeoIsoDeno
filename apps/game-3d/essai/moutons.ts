/**
 * The sheep in the real game: the normal view beside a near one (mouton-jeu.png), grazing, walking and running
 * (mouton-gestes.png), and what 40 sheep cost against none.
 *   deno run -A --no-lock moutons.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8124", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("moutons");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (fail(), console.log("RATE page", e.message)));
  let warnings = 0;
  p.on("console", (m: any) => /deleted object/.test(m.text()) ? warnings++ : m.type() !== "log" && /sheep|shader|WebGL/i.test(m.text()) && console.log("console", m.text().slice(0, 200)));
  p.on("response", (r: any) => r.status() >= 400 && console.log("MISSING", r.status(), r.url()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  const run = <T>(code: string) => p.evaluate(`(() => { const w = __w3d, C = w.scene.children.find((o) => o.userData.flocks), F = C && C.userData.flocks, H = F && F.get("first"); ${code} })()`) as Promise<T>;
  const sheep = await run<{ n: number; far: number }>(`return { n: H ? H.list.length : 0, far: H ? Math.hypot(H.centre[0] - w.player.pos.x, H.centre[1] - w.player.pos.z) : -1 };`);
  check("a flock near the start", sheep.n >= 5, sheep);
  const shots: Record<string, string> = {};
  const shoot = async (name: string) => (shots[name] = `data:image/png;base64,${await p.screenshot({ encoding: "base64" })}`);
  // the normal view: the player a few steps from the flock, too far to frighten it
  await run(`w.player.spawn(H.centre[0] + 0.5, H.centre[1] + 4.2);`);
  await wait(4000);
  await shoot("normal");
  await p.evaluate(() => (globalThis as any).__w3d.leave());
  await wait(8000);
  const look = (x: string, z: string, high: number, back: number) =>
    run(`const x = ${x}, z = ${z}, y = w.world.groundAt(x, z).y; w.controls.target.set(x, y + 0.2, z); w.camera.position.set(x, y + ${high}, z + ${back}); w.controls.update();`);
  await look("H.centre[0]", "H.centre[1]", 1.7, 2.9);
  await wait(3000);
  await shoot("near");
  // one of each gesture, side by side, seen from their flank
  const pose = `const [cx, cz] = H.centre;
    H.list.forEach((s, i) => { s.left = 999; s.mix = 1; s.heading = Math.PI / 2; s.goal = [s.x, s.z]; if (i > 2) { s.x = cx - 8; s.z = cz - 8; s.clip = "calm"; } });
    const [g, m, r] = H.list;
    g.x = cx - 0.75; m.x = cx; r.x = cx + 0.8; g.z = m.z = r.z = cz;
    g.clip = "graze"; m.clip = "walk"; r.clip = "run"; m.goal = [cx + 9, cz]; r.goal = [cx + 9, cz];`;
  await run(pose);
  await look("H.centre[0]", "H.centre[1]", 0.75, 2.05);
  for (const [i, ms] of [60, 260, 180].entries()) {
    await run(pose.replace("g.x = cx - 0.75", "g.x = cx - 0.75").replace("s.mix = 1;", `s.mix = 1; s.cycle = ${[0.02, 0.31, 0.6][i]};`));
    await wait(ms);
    await shoot(`gesture${i}`);
  }

  // what 40 sheep cost, against none
  const cost = await run<Record<string, number>>(`
    const [cx, cz] = H.centre, list = H.list, first = list[0];
    while (list.length < 40) list.push({ ...first, goal: [0, 0] });
    list.forEach((s, i) => { s.x = cx + (i % 8 - 3.5) * 0.55; s.z = cz + (Math.floor(i / 8) - 2) * 0.55; s.heading = i; s.left = 999; s.clip = i % 2 ? "graze" : "calm"; s.mix = 1; s.goal = [s.x, s.z]; });
    for (const k of [...F.keys()]) if (k !== "first") F.set(k, null);
    w.controls.target.set(cx, w.world.groundAt(cx, cz).y, cz); w.camera.position.set(cx, w.world.groundAt(cx, cz).y + 5, cz + 6); w.controls.update(); w.camera.updateMatrixWorld();
    const r = w.renderer, gl = r.getContext(), pixel = new Uint8Array(4);
    const measure = () => {
      const draw = () => { r.render(w.scene, w.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
      for (let i = 0; i < 20; i++) draw();
      r.info.autoReset = false; r.info.reset(); draw();
      const calls = r.info.render.calls, triangles = r.info.render.triangles;
      const t = performance.now();
      for (let i = 0; i < 300; i++) draw();
      r.info.autoReset = true;
      return { calls, triangles, ms: (performance.now() - t) / 300 };
    };
    const times = { with: [], without: [] };
    let a, z;
    for (let turn = 0; turn < 3; turn++) {
      C.visible = true; a = measure(); times.with.push(a.ms);
      C.visible = false; z = measure(); times.without.push(z.ms);
    }
    C.visible = true;
    const mid = (v) => v.sort((x, y) => x - y)[1];
    return { msWith: mid(times.with), msWithout: mid(times.without), callsWith: a.calls, callsWithout: z.calls, trianglesWith: a.triangles, trianglesWithout: z.triangles };
  `);
  console.log("40 sheep", JSON.stringify(cost));
  // the same entry without the sheep: are the warnings of the graphics card theirs?
  const withSheep = warnings;
  const bare = await b.newPage();
  await bare.setViewport({ width: 1280, height: 720 });
  let without = 0;
  bare.on("console", (m: any) => /deleted object/.test(m.text()) && without++);
  await bare.setRequestInterception(true);
  bare.on("request", (r: any) => r.url().includes("/game-3d/animals/") ? r.abort() : r.continue());
  await bare.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await bare.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 90000 });
  await wait(9000);
  console.log("warnings 'deleted object': with sheep", withSheep, "without", without);
  await bare.close();
  await wait(500);
  await shoot("forty");

  const sheet = await b.newPage();
  const board = async (file: string, width: number, html: string) => {
    await sheet.setViewport({ width, height: 100 });
    await sheet.setContent(`<body style="margin:0;background:#222;font:20px sans-serif;color:#fff">${html}</body>`);
    await sheet.screenshot({ path: `${out}/${file}` as any, fullPage: true });
  };
  const half = (name: string, label: string, crop: string) =>
    `<div style="position:relative;width:640px;height:560px;overflow:hidden"><img src="${shots[name]}" style="position:absolute;${crop}"><b style="position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000">${label}</b></div>`;
  await board("mouton-jeu.png", 1282, `<div style="display:flex;gap:2px">${half("normal", "vue normale", "width:1280px;left:-320px;top:-80px")}${half("near", "de près", "width:1280px;left:-320px;top:-80px")}</div>`);
  await board("mouton-gestes.png", 1200, ["gesture0", "gesture1", "gesture2"].map((n) => `<div style="width:1200px;height:420px;overflow:hidden;position:relative;margin-bottom:2px"><img src="${shots[n]}" style="position:absolute;width:1600px;left:-200px;top:-220px"><b style="position:absolute;left:8px;top:6px;text-shadow:0 0 4px #000">broute | marche | court</b></div>`).join(""));
  await board("mouton-quarante.png", 960, `<img src="${shots.forty}" style="width:960px">`);
} finally {
  await b.close();
}
finish();
