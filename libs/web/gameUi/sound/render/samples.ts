/**
 * Plays the rendered sounds on the WebAudio buses: one-shots, and loops that fade in, follow their loudness and fade
 * out. Each clip becomes an AudioBuffer the first time it is heard.
 */
import type { ClipName } from "../catalog.ts";
import type { Bus } from "../engine.ts";
import type { Clip } from "./render.ts";

/** Seconds for a loop to move most of the way to its new loudness. */
const FADE = 1.2;
/** The ambience crosses over more slowly. */
const AMBIENT_FADE = 3;

/** The air is heard twice, the second time slower and with its sides crossed: the two never fall together again. */
const SECOND = { rate: 0.87, volume: 0.7 } as const;

interface Running {
  clip: Clip;
  srcs: AudioBufferSourceNode[];
  gain: GainNode;
  fade: number;
}

export function makeSamples(ctx: BaseAudioContext, buses: Record<Bus, AudioNode>) {
  const buffers = new WeakMap<Float32Array, AudioBuffer>();
  const shots = new Set<AudioBufferSourceNode>();
  const loops = new Map<ClipName, Running>();

  const buffer = (clip: Clip, variant: number) => {
    const data = clip.data[variant];
    let b = buffers.get(data);
    if (!b) {
      const right = clip.right?.[variant];
      b = ctx.createBuffer(right ? 2 : 1, data.length, clip.rate);
      b.getChannelData(0).set(data);
      if (right) b.getChannelData(1).set(right), clip.right![variant] = b.getChannelData(1);
      // one copy is enough: the clip now points into the buffer
      clip.data[variant] = b.getChannelData(0);
      buffers.set(clip.data[variant], b);
    }
    return b;
  };

  const source = (b: AudioBuffer, bus: Bus, volume: number) => {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = b;
    gain.gain.value = volume;
    src.connect(gain).connect(buses[bus]);
    return { src, gain };
  };

  const fadeOut = (name: ClipName) => {
    const l = loops.get(name);
    if (!l) return;
    loops.delete(name);
    l.gain.gain.setTargetAtTime(0, ctx.currentTime, l.fade / 3);
    for (const s of l.srcs) s.stop(ctx.currentTime + l.fade);
  };

  return {
    sample(clip: Clip, variant: number, bus: Bus, volume: number, pitch: number, delay: number, done: () => void, pan = 0): void {
      const { src, gain } = source(buffer(clip, variant), bus, volume);
      src.playbackRate.value = pitch;
      const side = pan ? ctx.createStereoPanner() : null;
      if (side) {
        side.pan.value = pan;
        gain.disconnect();
        gain.connect(side).connect(buses[bus]);
      }
      shots.add(src);
      src.onended = () => {
        shots.delete(src);
        gain.disconnect();
        side?.disconnect();
        done();
      };
      src.start(ctx.currentTime + delay);
    },
    /** `volume` 0 stops the loop; a new clip cross-fades with the old one. */
    loop(name: ClipName, clip: Clip, bus: Bus, volume: number): void {
      let l = loops.get(name);
      if (volume <= 0) return fadeOut(name);
      if (l && l.clip !== clip) l = void fadeOut(name);
      if (!l) {
        const { src, gain } = source(buffer(clip, 0), bus, 0);
        src.loop = true;
        const srcs = [src];
        if (bus === "ambience" && clip.right) {
          const again = ctx.createBufferSource(), cut = ctx.createChannelSplitter(2), cross = ctx.createChannelMerger(2), less = ctx.createGain();
          again.buffer = src.buffer;
          again.loop = true;
          again.playbackRate.value = SECOND.rate;
          less.gain.value = SECOND.volume;
          again.connect(cut);
          cut.connect(cross, 0, 1);
          cut.connect(cross, 1, 0);
          cross.connect(less).connect(gain);
          again.start(0, src.buffer!.duration * 0.43);
          srcs.push(again);
        }
        src.onended = () => gain.disconnect();
        src.start();
        loops.set(name, l = { clip, srcs, gain, fade: bus === "ambience" ? AMBIENT_FADE : FADE });
      }
      l.gain.gain.setTargetAtTime(volume, ctx.currentTime, l.fade / 3);
    },
    /** Leaving the world: the loops fade, what was scheduled is dropped. */
    stopAll(): void {
      for (const name of [...loops.keys()]) fadeOut(name);
      for (const src of shots) src.stop();
    },
  };
}
