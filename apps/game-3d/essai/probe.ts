/**
 * What each frame of the page costs, counted from outside the game: `PROBE` is put in the page before it loads and
 * wraps WebGL and `requestAnimationFrame` (nothing of the game changes). For each frame that draws: the time its
 * JavaScript took, its draw calls and its triangles. `summary` tells them apart from the wait for the graphics card.
 */

/** The script of the page. `document.hasFocus` is forced: a window without focus is drawn at the idle rate. */
export const PROBE = `(() => {
  document.hasFocus = () => true;
  const P = window.__probe = { draws: 0, tris: 0, links: 0, linkMs: 0, frames: [], long: [], other: 0, gpu: "" };
  const wrap = (proto, name, count) => {
    const f = proto[name];
    proto[name] = function (...a) { count(a); return f.apply(this, a); };
  };
  const drawn = (mode, n) => { P.draws++; if (mode === 4) P.tris += n / 3; };
  for (const C of [window.WebGL2RenderingContext]) {
    wrap(C.prototype, "drawElements", (a) => drawn(a[0], a[1]));
    wrap(C.prototype, "drawArrays", (a) => drawn(a[0], a[2]));
    wrap(C.prototype, "drawElementsInstanced", (a) => drawn(a[0], a[1] * a[4]));
    wrap(C.prototype, "drawArraysInstanced", (a) => drawn(a[0], a[2] * a[3]));
    wrap(C.prototype, "linkProgram", function () { P.links++; });
    const ask = C.prototype.getProgramParameter;
    C.prototype.getProgramParameter = function (...a) {
      const t = performance.now(), r = ask.apply(this, a);
      P.linkMs += performance.now() - t;
      if (!P.gpu) { const e = this.getExtension("WEBGL_debug_renderer_info"); P.gpu = String(this.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : this.RENDERER)); }
      return r;
    };
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    const a = performance.now(), d = P.draws, n = P.tris;
    cb(t);
    const cpu = performance.now() - a;
    if (P.draws === d) P.other += cpu;
    else P.frames.push({ at: a, cpu: cpu + P.other, draws: P.draws - d, tris: P.tris - n }), P.other = 0;
  });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) P.long.push([e.startTime, e.duration]); }).observe({ entryTypes: ["longtask"] });
})();`;

export interface Frame {
  at: number;
  cpu: number;
  draws: number;
  tris: number;
}

const rank = (list: number[], share: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0;

/** The figures of a run of frames: intervals, JavaScript time, what is left (graphics card, screen), and the load. */
export function summary(frames: Frame[]) {
  const gaps = frames.slice(1).map((f, i) => f.at - frames[i].at);
  const cpu = frames.map((f) => f.cpu);
  return {
    "frames": frames.length,
    "frame median": +rank(gaps, 0.5).toFixed(1),
    "frame 95 %": +rank(gaps, 0.95).toFixed(1),
    "frame worst": +rank(gaps, 1).toFixed(0),
    "JS median": +rank(cpu, 0.5).toFixed(1),
    "JS 95 %": +rank(cpu, 0.95).toFixed(1),
    "wait median": +rank(gaps.map((g, i) => Math.max(0, g - frames[i].cpu)), 0.5).toFixed(1),
    "draws": Math.round(rank(frames.map((f) => f.draws), 0.5)),
    "Mtris": +(rank(frames.map((f) => f.tris), 0.5) / 1e6).toFixed(2),
  };
}
