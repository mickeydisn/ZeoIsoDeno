/// <reference lib="dom" />
/** « Dernier métro »: the game on the page. The clock of the music leads; the rules (run.ts) follow it, and the picture the rules. */
import { h } from "../../../../../libs/web/dom.ts";
import type { Mount } from "../others/types.ts";
import { Band } from "./band.ts";
import { DAY_SEED } from "./day.ts";
import { listen } from "./fingers.ts";
import { Hud, type Pick } from "./hud.ts";
import type { Act } from "./line.ts";
import type { Ask, Told } from "./metroWorker.ts";
import { type Happening, Run } from "./run.ts";
import { AGES, bpmAt, levelOf, secondsAt } from "./score.ts";
import { Stage } from "./stage.ts";

/** Beats told before a held game goes on; seconds from the blow to the card. */
const COUNT = 3, FALLS = 1;
type State = "card" | "runs" | "held" | "falls" | "over";

export const mountMetro: Mount = (host) => {
  const canvas = h("canvas", {}), level = levelOf(host.track), band = new Band(host.sound);
  host.root.append(canvas);
  const stage = new Stage(canvas, host);
  let run = new Run(DAY_SEED(new Date()), level), state: State = "card", pick: Pick = "day", best = host.best, ended = -1, loop = 0, last = 0, closed = false, shown = true;
  let built = false, slow = 0;

  const hud = new Hud(host.root, { start, again, go, hold, leave: () => host.leave() });
  const worker = host.worker();
  worker.onmessage = ({ data }: MessageEvent<Told>) => {
    if ("cars" in data) stage.cars(data.cars);
    else if ("tone" in data) {
      // (one that the phone refuses is not heard: the game goes on)
      try { band.add(data.tone); } catch (e) { console.warn("metro: a tone is lost", e); }
    } else if ("share" in data) hud.loads(data.share);
    else if ("town" in data) {
      try { stage.adds(data.town); } catch (e) {
        // (said, never left waiting)
        console.error(e);
        if (!built) hud.start(false, best, (e as Error).message);
        return;
      }
      if (!built) built = true, state === "card" && hud.start(true, best);
    } else if (state === "card" && !built) hud.start(false, best, data.failed);
  };
  worker.onerror = () => { if (!built) hud.start(false, best, "le moteur ne répond pas"); };
  const api = (kind: string) => AGES.map((age) => host.url(`api/${kind}/${kind}${age}.json`));
  worker.postMessage({ homes: api("feast"), works: api("haul"), sound: host.sound, sounds: host.url("api/sounds.json") } satisfies Ask);

  function begin(seed: number): void {
    run = new Run(seed, level), ended = -1, stage.begin(run), hud.fresh();
  }
  function start(which: Pick): void {
    if (!built) return;
    pick = which, state = "runs", band.wake(), host.tell("start"), hud.clear();
    begin(pick === "day" ? DAY_SEED(new Date()) : 1 + Math.floor(Math.random() * 1e9)), band.play(run, 0);
  }
  function again(): void {
    start(pick);
  }
  function hold(): void {
    if (state === "held") return go();
    if (state !== "runs") { if (state === "over" || state === "card") host.leave(); return; }
    state = "held", band.sleep(), hud.held(run);
  }
  function go(): void {
    if (state !== "held") return;
    state = "runs", band.wake(), hud.clear(), band.play(run, run.beat, COUNT);
  }
  function asks(act: Act): boolean {
    if (state !== "runs") return false;
    // (between two pictures some time went by: the touch is judged on its own)
    if (band.now() >= run.time) run.act(act, run.beat + Math.min(0.05, (performance.now() - last) / 1000) * bpmAt(level, run.beat) / 60);
    return true;
  }
  const still = listen(canvas, asks, hold);

  function happens(e: Happening): void {
    if (state !== "card") {
      const { root } = run.line.score;
      if (e.what === "perfect" || e.what === "good") hud.judged(e.what === "perfect", e.chain), hud.learnt(e.cue.act), e.what === "perfect" && band.strike("tock", 0, 0.9);
      else if (e.what === "more") hud.tells(`×${e.times}`, "", "more"), band.strike("lead", root + 48, 0.5);
      else if (e.what === "bonus") hud.found(e.kind), host.tell("gift");
      else if (e.what === "stumble") hud.tells("Attention !", "Encore un choc et c’est fini", "bad"), host.tell("hurt");
      else if (e.what === "shield") hud.tells("Bouclier brisé", "", "bad"), host.tell("snap");
      else if (e.what === "age") hud.age(run.beat);
      else if (e.what === "coin" && !e.coin.told) e.coin.told = true, band.strike("lead", e.coin.note.midi, 0.7);
      else if (e.what === "end") state = "falls", ended = 0, stage.fell = e.of?.kind ?? null, band.sink(), host.tell("hurt");
    }
    stage.happens(e, run);
  }
  /** Behind the first card nobody plays: it goes by itself, along the way, in silence. */
  function strolls(dt: number): void {
    if (!built) return;
    const was = run.beat;
    run.step(dt);
    for (const p of run.pieces) for (const w of p.way) if (w.at > was && w.at <= run.beat) run.act(w.act);
    if (run.over) begin(run.seed + 1);
  }
  function frame(now: number): void {
    loop = requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (state === "held") { if (stage.stale) stage.draw(run, 0); return; }
    let waits = 0;
    // while all is made the picture is seldom drawn: the thread needs the phone
    if (!built && (slow = (slow + 1) % 12)) return;
    if (state === "card") strolls(dt);
    else if (state === "runs") {
      const t = band.now();
      if (t > run.time) run.step(t - run.time);
      else if (run.beat > 0) waits = Math.min(COUNT, Math.ceil((secondsAt(level, run.beat) - t) * bpmAt(level, run.beat) / 60));
      band.feed(run);
    } else if (state === "falls") {
      ended += dt;
      if (ended > FALLS) {
        state = "over";
        const was = best, record = host.keep(Math.round(run.score));
        if (record) best = Math.round(run.score), host.tell("star");
        hud.end({ run, pick, was, record });
      }
    } else ended += dt;
    for (const e of run.events) happens(e);
    run.events.length = 0;
    stage.draw(run, dt, ended);
    if (state === "runs" || state === "falls") hud.draw(run, waits);
  }
  function runs(on: boolean): void {
    cancelAnimationFrame(loop), last = performance.now();
    if (on && !closed) loop = requestAnimationFrame(frame);
  }

  stage.begin(run), hud.start(false, best), runs(true);
  if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).metro = { stage, band, get run() { return run; }, get state() { return state; }, asks, canvas };
  return {
    seen(on) {
      if (on === shown) return;
      shown = on;
      if (!on) state === "runs" && hold(), band.sleep();
      runs(on);
    },
    close() {
      closed = true, runs(false), still(), worker.terminate(), band.close(), stage.close();
    },
  };
};
