// A big late game, written plain as before packing: read by "Continuer", saved packed, every building found again.
// essai-jeu: deno run -A grosse-partie.ts <port> <shots folder>
import { gunzipSync } from "node:zlib";
const W = new URL("../../../", import.meta.url).href;
const { launch, wait, checker } = await import("./lib.ts");
const c = checker("big save"), url = `http://127.0.0.1:${Deno.args[0]}/game-3d/`;
const game = JSON.parse(JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(new URL(W + "apps/game-rules/tests/checkpoints/resume.json.gz"))))).save);
game.world.id = "bois-vallee-vallee495";
const old = JSON.stringify(game), key = "zeoiso-partie-bois-vallee-vallee495-1";
const b = await launch();
try {
  const p = await b.newPage();
  const errors: string[] = [];
  p.on("pageerror", (e: any) => errors.push(e.message));
  await p.setViewport({ width: 1280, height: 720 });
  const click = async (text: string) => {
    await p.waitForFunction((t: string) => [...document.querySelectorAll("button")].some((x) => x.offsetParent && x.textContent!.includes(t)), { timeout: 120000 }, text);
    await p.evaluate((t: string) => [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent!.includes(t))!.click(), text);
  };
  await p.goto(url, { waitUntil: "load" });
  await p.evaluate((k: string, v: string) => (localStorage.clear(), localStorage.setItem(k, v)), key, old);
  const enter = async () => {
    await p.reload({ waitUntil: "load" });
    const t = Date.now();
    await click("Continuer");
    await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 150000 });
    console.log("     Continuer -> in the game", Date.now() - t, "ms");
    return await p.evaluate(() => {
      const s = (globalThis as any).__jeu.session;
      return { placed: s.state.placed.map((x: any) => `${x.def}@${x.x},${x.y}`).sort().join(" "), n: s.state.placed.length, citizens: s.state.citizens.length, age: s.state.age, problem: s.loadProblem || "" };
    });
  };
  const want = game.placed.map((x: any) => `${x.def}@${x.x},${x.y}`).sort().join(" ");
  const first = await enter();
  c.check(`old unpacked save read (${old.length} characters)`, first.placed === want && !first.problem, { n: first.n, want: game.placed.length, age: first.age, problem: first.problem });
  await wait(3000);
  const saved: any = await p.evaluate((k: string) => {
    const s = (globalThis as any).__jeu.session, t = performance.now();
    const ok = s.save();
    return { ok, ms: Math.round(performance.now() - t), length: localStorage.getItem(k)!.length, mark: localStorage.getItem(k)!.slice(1, 3) };
  }, key);
  c.check("big game saved, packed", saved.ok && saved.mark === "Z1" && saved.length < old.length / 2, saved);
  const again = await enter();
  c.check("every building found again after a reload", again.placed === want && again.citizens === game.citizens.length && !again.problem, { n: again.n, citizens: again.citizens, problem: again.problem });
  await p.screenshot({ path: Deno.args[1] + "/grosse-partie.png" });
  // the same view once every chunk has had its time: is a bare patch still there?
  await wait(25000);
  console.log("     chunks", await p.evaluate("JSON.stringify(globalThis.__w3d.world.progress())"));
  await p.screenshot({ path: Deno.args[1] + "/grosse-partie-25s.png" });
  c.check("no page error", !errors.length, errors);
} finally {
  await b.close();
  c.finish();
}
