/**
 * The outings in the real page: for each kind the player is put near the spot (picture), then on each
 * step's spot until the reward comes.
 *   deno run -A --no-lock sorties.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";
import { OUTING_EVERY, OUTING_FIRST } from "../../../libs/engine/game/outings.ts";

const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const c = checker();
// in the order of the rules' kinds, with the name of the picture kept
const KINDS = ["wreck", "hunt", "seam", "lost", "storm", "star"];
const PICTURE: Record<string, string> = { wreck: "epave", hunt: "animal", seam: "filon", lost: "perdu", storm: "orage", star: "etoile" };
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => c.check("page sans erreur", false, x.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 60000 });
  await wait(4000);
  const now = () => p.evaluate(() => {
    const j = (globalThis as any).__jeu, o = j.outingScene;
    return { done: j.session.state.outing ?? null, things: o?.group.children.length ?? 0, label: document.querySelector(".jeu-outing:not([hidden]) span")?.textContent ?? "" };
  });
  /** Puts the player `back` tiles south of the outing's spot; false when there is none. */
  const go = (back: number) => p.evaluate((back: number) => {
    const j = (globalThis as any).__jeu, o = j.outingNow(), k = j.world.tileShift / 2;
    if (o) (globalThis as any).__w3d.player.spawn(o.at.x + 0.5 + k, o.at.y + 0.5 + back + k);
    return !!o;
  }, back);
  for (let i = 0; i < KINDS.length; i++) {
    const kind = KINDS[i];
    await p.evaluate((t: number) => (globalThis as any).__jeu.session.state.time = t, OUTING_FIRST + OUTING_EVERY * (i + KINDS.length * 2) + 1);
    await wait(600);
    let taken = false;
    for (let step = 0; step < 3; step++) {
      // the last step of the hunt is the one with the animal: its picture is taken there
      const last = kind !== "hunt" ? step === 0 : step === 2;
      if (!await go(last ? 4 : 0)) break;
      if (last) {
        await wait(3500);
        const seen = await now();
        c.check(`${kind} : une chose dans le monde et son nom`, seen.things > 0 && !!seen.label, seen);
        await p.screenshot({ path: `${out}/${PICTURE[kind]}.png` as any });
        taken = true;
        await go(0);
      }
      await wait(7000);
    }
    const end = await p.evaluate(() => !(globalThis as any).__jeu.outingNow());
    c.check(`${kind} : jouee jusqu'au bout`, taken && end, await now());
  }
} finally {
  await b.close();
  c.finish();
}
