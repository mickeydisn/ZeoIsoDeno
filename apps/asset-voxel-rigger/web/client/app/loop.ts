/// <reference lib="dom" />
/** Voxel Rigger: the frame loop, the size and the keys. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { D2R, PLAYBACK } from "../../../../../libs/3d/character/constants.ts";
import { blend } from "../../../../../libs/3d/character/pose.ts";
import {
  $,
  cam,
  fx,
  joints,
  load,
  NAMES,
  orbit,
  renderer,
  S,
  scene,
  stackState,
  sum,
  view,
} from "./stage.ts";
import { fb, mode, select, setFrame } from "./pose.ts";
import { baker, showAng, stk } from "./view.ts";

// ── loop ─────────────────────────────────────────────────────────
export const clock = new THREE.Clock();

export function resize() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  stk.width = w;
  stk.height = h;
}

export function tick() {
  requestAnimationFrame(tick);
  const dt = clock.getDelta();
  if (S.playing) {
    S.playTime += dt * +($("#fps") as HTMLInputElement).value;
    const i = Math.floor(S.playTime) % 4;
    S.cur = i;
    if (($("#smooth") as HTMLInputElement).checked) {
      blend(joints, NAMES, S.frames[i], S.frames[(i + 1) % 4], S.playTime % 1);
    } else {
      load(S.frames[i]);
    }
    [...fb.children].forEach((b, k) =>
      (b as HTMLElement).classList.toggle("on", k === i)
    );
    sum("frameSum", `${i + 1} / ${PLAYBACK.FRAME_COUNT}`);
  }
  orbit.update();
  if (document.activeElement !== $("#ang")) {
    showAng(
      Math.atan2(
        cam.position.x - orbit.target.x,
        cam.position.z - orbit.target.z,
      ) / D2R,
    );
  }
  fx.update(S.playing ? Math.floor(S.playTime) % 4 : S.cur);
  renderer.render(scene, cam);
  if (stackState.on) {
    const ctx = stk.getContext("2d")!;
    const az = Math.atan2(
      cam.position.x - orbit.target.x,
      cam.position.z - orbit.target.z,
    );
    baker.tick(
      ctx,
      S.playing ? Math.floor(S.playTime) % 4 : S.cur,
      az,
      stk.width,
      stk.height,
    );
  }
}

export function bindLoop() {
  addEventListener("resize", resize);

  // ── keyboard: 1–4 frame, ← → prev / next, Space play, R / T gizmo, Esc no joint ──
  addEventListener("keydown", (e) => {
    const t = e.target;
    if (
      e.ctrlKey || e.metaKey || e.altKey ||
      (t instanceof Element &&
        !!t.closest("input, textarea, select, [contenteditable]"))
    ) return;
    const F = PLAYBACK.FRAME_COUNT;
    if (/^[1-9]$/.test(e.key) && +e.key <= F) setFrame(+e.key - 1);
    else if (e.key === "ArrowLeft") setFrame((S.cur + F - 1) % F);
    else if (e.key === "ArrowRight") setFrame((S.cur + 1) % F);
    else if (e.key === " ") $("#play").click();
    else if (e.key === "r" || e.key === "R") mode("rotate");
    else if (e.key === "t" || e.key === "T") mode("translate");
    else if (e.key === "Escape") select(null);
    else return;
    e.preventDefault();
  });
}
