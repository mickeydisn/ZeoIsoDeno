/** Measures images per second in the player view. deno run -A fps.ts <port> <view: third|top> */
import puppeteer from "npm:puppeteer-core@23";
const [port, view = "third"] = Deno.args;
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 90000 }).catch(() => console.log("pas fini"));
  await p.evaluate(() => (globalThis as any).__w3d.play());
  await new Promise((r) => setTimeout(r, 3000));
  await p.evaluate((v: string) => { const s = (globalThis as any).__w3d; s.player.setView(v); }, view);
  await new Promise((r) => setTimeout(r, 2000));
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 4000) res(n / 4); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  console.log("fps", view, fps);
} finally { await b.close(); }
