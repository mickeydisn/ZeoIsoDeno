/**
 * Plays each scene of scenes.json in the headless game and photographs it before, during and after the effect.
 * Command: run by run.ts (`--code-only` skips it). Output: one WebP strip per scene and a `Shot` per scene.
 */
import { Game, openSite, type Site, wait } from "./game.ts";
import { placeOf } from "../../../apps/demo-dungeon/web/js/meta/places.ts";

export interface Scene {
  id: string;
  game: string;
  /** Place of places.ts; none for the games without places. */
  place?: string;
  mechanic: string;
  kind: string;
  how: "pickup" | "foe" | "weapon" | "power" | "bonus" | "ride" | "tool" | "wind" | "wait";
  arg?: string;
}
export interface Shot {
  pictures: { file: string; label: string }[];
  failed?: string;
  errors: string[];
}

/** What brings the game of a scene to its start. */
async function opens(g: Game, s: Scene): Promise<void> {
  const click = (sel: string) => g.ask(`[...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => b.offsetParent)?.click()`);
  const closer = () => g.ask("trial.view.zoomBy(1.6)");
  if (s.place) return await g.place(placeOf(s.place)), void await closer();
  if (s.game === "city" || s.game === "grand") {
    const act = s.game === "city" ? `trial.ui.app.act.city(d.surpriseOf(7, t.DECK_IDS, "normal"), "normal", false)` : `trial.ui.app.act.playArena(d.surpriseOf(7, t.DECK_IDS, "normal"), "normal")`;
    await g.ask(`Promise.all([import("/demo-dungeon/js/decks/daily.ts"), import("/demo-dungeon/js/decks/decks.ts")]).then(([d, t]) => ${act})`);
    await g.enter();
    if (s.game === "grand") await wait(1500), await click("button.go"), await wait(800);
    return void await closer();
  }
  await g.ask(`trial.ui.app.act.side(${JSON.stringify(s.game)}, "normal")`);
  await g.until(s.game === "horde" ? "window.horde && horde.night" : s.game === "metro" ? "window.metro && document.querySelector('.acts button.main:not([disabled])')" : "!!window.foundry", 90_000);
  await wait(800);
  if (s.game === "horde") await g.ask("horde.play()");
  else await click(s.game === "metro" ? ".acts button.main" : "button.go");
  await wait(s.game === "metro" ? 5000 : 1200);
}

/** The three moments of one scene; `step` is run before the picture it names. */
function moments(s: Scene): { label: string; run?: string; wait: number }[] {
  const q = JSON.stringify, three = (before: string, during: string, after = 2600) => [{ label: "avant", run: before, wait: 500 }, { label: "pendant", run: during, wait: 250 }, { label: "après", wait: after }];
  if (s.how === "pickup") return three(`S.lay(${q(s.game)}, ${q(s.arg)})`, "S.take()");
  if (s.how === "foe") return three("0", `S.foe(${q(s.game)}, ${q(s.arg)})`, 2000);
  if (s.how === "weapon") return [{ label: "avant", run: `S.weapon(${q(s.arg)})`, wait: 500 }, { label: "pendant", run: "S.strike()", wait: 220 }, { label: "après", wait: 900 }];
  if (s.how === "power") return three(`S.offer(${q(s.arg)}, ${q(s.mechanic)})`, `S.pick(${q(s.arg)})`);
  if (s.how === "bonus") return three(`S.night(${q(s.arg)})`, "S.nightTake()");
  if (s.how === "tool") return [{ label: "avant", wait: 500 }, { label: "pendant", run: "trial.view.once = true", wait: 500 }, { label: "après", wait: 1600 }];
  if (s.how === "wind") return three("0", `S.wind(${q(s.game)})`, 3000);
  if (s.how === "ride") return three("0", `S.ride(${q(s.arg)})`, 1600);
  return [{ label: "début", wait: 500 }, { label: "ensuite", wait: 4000 }, { label: "plus tard", wait: 5000 }];
}

async function play(g: Game, s: Scene, dir: string): Promise<Shot> {
  const shot: Shot = { pictures: [], errors: [] }, before = g.errors.length;
  try {
    let n = 0;
    for (const m of moments(s)) {
      if (m.run) await g.ask(m.run);
      await wait(m.wait);
      const file = `${s.id}-${++n}.webp`;
      await g.page.screenshot({ path: `${dir}${file}`, type: "webp", quality: 72, captureBeyondViewport: false });
      shot.pictures.push({ file, label: m.label });
    }
  } catch (e) {
    shot.failed = String((e as Error).message).split("\n")[0].slice(0, 200);
  }
  shot.errors = [...new Set(g.errors.slice(before))].slice(0, 5);
  return shot;
}

/** One page for the scenes of one place (restarted between them). `done` is told after each, so that a stop loses nothing. */
export async function capture(scenes: Scene[], dir: string, done: (s: Scene, shot: Shot) => Promise<void>): Promise<void> {
  await Deno.mkdir(dir, { recursive: true });
  const groups = Map.groupBy(scenes, (s) => s.place ?? s.game);
  let site: Site | null = null;
  try {
    for (const group of groups.values()) {
      site ??= await openSite();
      let g: Game | null = null;
      for (const [i, s] of group.entries()) {
        let shot: Shot;
        try {
          if (!g || !s.place) g = await Game.open(site), await opens(g, s);
          else if (i) await g.ask("trial.ui.start()"), await wait(600);
          shot = await play(g, s, dir);
        } catch (e) {
          shot = { pictures: [], failed: String((e as Error).message).split("\n")[0].slice(0, 200), errors: g?.errors.slice(-3) ?? [] };
          g = null;
        }
        await done(s, shot);
        console.log(`  ${s.id} ${shot.failed ? "✗ " + shot.failed : "✓"}`);
      }
      // deno-lint-ignore no-explicit-any
      await (g?.page as any)?.browserContext().close().catch(() => {});
    }
  } finally {
    await site?.close();
  }
}
