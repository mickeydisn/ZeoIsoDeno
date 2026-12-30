/** Plays a sound or a piece with the code of the game. One at a time. */
import { h } from "../../../../libs/web/dom.ts";
import { SoundBank } from "../../../../libs/web/gameUi/sound/render/bank.ts";
import { renderSound } from "../../../../libs/web/gameUi/sound/render/render.ts";
import { isPiece, planOf } from "../../../../libs/web/gameUi/sound/music/piece.ts";
import { PieceStage } from "../../../../libs/web/gameUi/sound/music/stage.ts";
import { asksOf } from "../../../../libs/web/gameUi/sound/music/tones.ts";
import { soundFiles } from "../inventory/all.ts";

let ctx: AudioContext | null = null;
let stop: (() => void) | null = null;
const bank = new SoundBank();

async function start(name: string, ended: () => void): Promise<() => void> {
  ctx ??= new AudioContext();
  await ctx.resume();
  const file = soundFiles()[name];
  if (!isPiece(file)) {
    const clip = renderSound(file), buffer = ctx.createBuffer(clip.right ? 2 : 1, clip.data[0].length, clip.rate), source = ctx.createBufferSource();
    buffer.getChannelData(0).set(clip.data[0]);
    if (clip.right) buffer.getChannelData(1).set(clip.right[0]);
    source.buffer = buffer, source.loop = clip.loop, source.onended = ended;
    source.connect(ctx.destination), source.start();
    return () => source.stop();
  }
  // the notes are computed by the worker of the game
  await bank.load("data:application/json,{\"configs\":{}}", () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" }));
  const plan = planOf(file), tones = await bank.tones(asksOf(plan, soundFiles(), ctx.sampleRate)), stage = new PieceStage(ctx, ctx.destination);
  stage.play(plan, tones, soundFiles(), ended);
  const timer = setInterval(() => stage.tick(), 100);
  return () => (clearInterval(timer), stage.stop(0.5));
}

export function playButton(name: string): HTMLElement {
  let mine: (() => void) | null = null;
  const button = h("button", { type: "button", class: "play" }, "Écouter");
  const rest = () => (button.textContent = "Écouter", mine = null);
  button.onclick = async () => {
    const was = mine;
    stop?.(), stop = null;
    if (was) return rest();
    button.textContent = "Préparation…";
    const halt = await start(name, rest).catch((e) => void console.warn(e));
    if (!halt) return button.textContent = "Lecture impossible";
    button.textContent = "Arrêter";
    stop = mine = () => (halt(), rest());
    // the sheet closed: silence
    const watch = setInterval(() => button.isConnected && button.closest("dialog")?.open ? 0 : (clearInterval(watch), mine?.()), 300);
  };
  return button;
}
