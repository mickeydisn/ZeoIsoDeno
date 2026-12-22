/**
 * The matter and light of the people, before and after: the lumberjack close and at the game's zoom, by day and in the
 * evening by a fire. serveur.ts runs with ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts.
 *   deno run -A --no-lock peopleMatter.ts <port> <folder> before|after
 * `before` only keeps its four pictures; `after` also writes matiere-1.png with both, side by side.
 */
import { launch } from "./lib.ts";

const [port = "8112", out = ".", when = "after"] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const CELLS = [["close-day", 300, 520, 620, false], ["close-evening", 300, 520, 620, true], ["zoom-day", 32, 130, 110, false], ["zoom-evening", 32, 130, 110, true]] as const;
const b = await launch();
try {
  const p = await b.newPage();
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && !m.text().includes("404") && console.log("CONSOLE", m.text().slice(0, 900)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__matter, { timeout: 120000, polling: 500 });
  for (const [name, pixels, w, h, evening] of CELLS) {
    const url = await p.evaluate((a: any) => (globalThis as any).__matter(...a), [pixels, w, h, evening]) as string;
    await Deno.writeFile(`${out}/${when}-${name}.png`, Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0)));
    console.log("written", when, name);
  }
  if (when === "after") {
    const read = async (n: string) => {
      const bytes = await Deno.readFile(`${out}/${n}.png`);
      return "data:image/png;base64," + btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join(""));
    };
    const urls = await Promise.all(CELLS.flatMap(([n]) => [read(`before-${n}`), read(`after-${n}`)]));
    const sheet = await p.evaluate(async (u: string[]) => {
      const images = await Promise.all(u.map(async (src) => {
        const i = new Image();
        i.src = src;
        await i.decode();
        return i;
      }));
      const c = document.createElement("canvas"), x = c.getContext("2d")!;
      c.width = 2080;
      c.height = 620 + 40 + 220;
      x.fillStyle = "#222";
      x.fillRect(0, 0, c.width, c.height);
      // close: day before | after, evening before | after; then the game's zoom (real size, then twice)
      for (let k = 0; k < 4; k++) x.drawImage(images[k], k * 520, 0);
      for (let k = 0; k < 4; k++) {
        x.drawImage(images[4 + k], k * 520 + 20, 700);
        x.drawImage(images[4 + k], k * 520 + 190, 640, 260, 220);
      }
      x.fillStyle = "#fff";
      x.font = "20px sans-serif";
      ["avant, jour", "après, jour", "avant, soir au feu", "après, soir au feu"].forEach((t, k) => x.fillText(t, k * 520 + 14, 646));
      x.font = "15px sans-serif";
      x.fillText("zoom du jeu : taille réelle, puis x2", 14, 872);
      return c.toDataURL("image/png").split(",")[1];
    }, urls);
    await Deno.writeFile(`${out}/matiere-1.png`, Uint8Array.from(atob(sheet), (c) => c.charCodeAt(0)));
    console.log("written matiere-1");
  }
} finally {
  await b.close();
}
