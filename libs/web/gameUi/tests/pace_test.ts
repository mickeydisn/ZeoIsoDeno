/** The frame limit: how many of the screen's frames are drawn. */
import { autoQuality, defaultSettings, normalizeSettings } from "../games/settings.ts";
import { nextFrame } from "@iso-engine/core/pace.ts";

/** Frames drawn in one second on a screen of `hz`, limited to `fps`. */
function drawn(hz: number, fps: number): number {
  let due = 0, n = 0;
  for (let i = 0; i < hz; i++) {
    const next = nextFrame(1000 + i * 1000 / hz, due, fps);
    if (next !== null) due = next, n++;
  }
  return n;
}

Deno.test("the frame limit is kept on any screen", () => {
  for (const [hz, fps, want] of [[60, 60, 60], [144, 60, 60], [165, 30, 30], [60, 30, 30], [30, 60, 30], [144, 0, 144], [60, 12, 12]]) {
    const n = drawn(hz, fps);
    if (Math.abs(n - want) > 1) throw new Error(`${hz} Hz, limit ${fps}: ${n} frames, ${want} wanted`);
  }
});

Deno.test("the first quality follows the graphics chip", () => {
  for (const [gpu, want] of [["ANGLE (Intel, Intel(R) UHD Graphics 620)", "basse"], ["Google SwiftShader", "basse"], ["ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU)", "moyenne"], ["", "moyenne"]]) {
    if (autoQuality(gpu) !== want) throw new Error(`${gpu}: ${autoQuality(gpu)}, ${want} wanted`);
  }
});

Deno.test("the frame limit is kept with the settings, 60 by default", () => {
  if (defaultSettings().fps !== 60 || normalizeSettings({ fps: 30 }).fps !== 30 || normalizeSettings({ fps: 0 }).fps !== 0 || normalizeSettings({ fps: 7 }).fps !== 60) {
    throw new Error("fps setting");
  }
});
