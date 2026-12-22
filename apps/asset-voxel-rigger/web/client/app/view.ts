/// <reference lib="dom" />
/** Voxel Rigger: the camera, playback and the stack view. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import {
  AZIMUTH_LABELS,
  AZIMUTHS,
  CAMERA,
  D2R,
} from "../../../../../libs/3d/character/constants.ts";
import { createStackBaker } from "../render/stackView.ts";
import {
  $,
  cam,
  fx,
  joints,
  load,
  NAMES,
  orbit,
  renderer,
  rig,
  S,
  showFx,
  stackState,
  sum,
} from "./stage.ts";
import { mk, syncInputs, tc, updMarks } from "./pose.ts";
import { autoRender } from "./sheet.ts";

// ── camera ───────────────────────────────────────────────────────
export function setAng(a: number, el?: number) {
  const o = cam.position.clone().sub(orbit.target);
  const s = new THREE.Spherical().setFromVector3(o);
  s.theta = a * D2R;
  if (el != null) s.phi = (90 - el) * D2R;
  o.setFromSpherical(s);
  cam.position.copy(orbit.target).add(o);
  cam.lookAt(orbit.target);
  orbit.update();
  showAng(a);
}

export function showAng(a: number) {
  const r = Math.round(a);
  ($("#ang") as HTMLInputElement).value = String(r);
  sum("angV", r + "°");
  // name the nearest sheet direction, e.g. "-45° · Front 3/4"
  const d = (x: number) => Math.abs(((x - r + 540) % 360) - 180);
  const i = AZIMUTHS.reduce<number>(
    (b, x, k) => d(x) < d(AZIMUTHS[b]) ? k : b,
    0,
  );
  sum("camSum", `${r}° · ${AZIMUTH_LABELS[i]}`);
}

/** Direction pad: grid cell (row, col) + arrow per AZIMUTHS index. Back on top, Front at the bottom. */
export const PAD: [number, number, string][] = [
  [0, 1, "↑"], // 180 Back
  [0, 2, "↗"], // -135
  [1, 2, "→"], // -90 Side
  [2, 2, "↘"], // -45
  [2, 1, "↓"], // 0 Front
  [2, 0, "↙"], // 45
  [1, 0, "←"], // 90 Side L
  [0, 0, "↖"], // 135
];

export const playSummary = () =>
  sum(
    "playSum",
    `${S.playing ? "playing" : "stopped"} · ${
      ($("#fps") as HTMLInputElement).value
    } fps`,
  );

// ── stack view ───────────────────────────────────────────────────
export const stk = $("#stack") as HTMLCanvasElement;

export const baker = createStackBaker(
  rig.world,
  joints,
  NAMES,
  () => S.frames,
  load,
  stackState,
);

export function setStack(on: boolean) {
  stackState.on = on;
  stackState.dirty = true;
  $("#stkOn").classList.toggle("on", on);
  $("#stkOn").textContent = on ? "Back to 3D view" : "Stack view";
  stackSummary();
  renderer.domElement.style.opacity = on ? "0" : "1";
  stk.style.display = on ? "block" : "none";
  if (on) {
    tc.detach();
  } else {
    baker.cancel();
    fx.invalidate();
    showFx(S.frames[S.cur]);
    if (!S.playing && S.sel) tc.attach(joints[S.sel]);
  }
  updMarks();
  autoRender();
}

export function stackSummary() {
  sum("stkSum", stackState.on ? `on · ${stackState.N} slices` : "off");
}

export const bindS = (
  id: string,
  key: "D" | "N" | "sc" | "el",
  fmt?: (v: number) => string,
) => {
  ($(`#${id}`) as HTMLInputElement).oninput = (e) => {
    const v = +(e.target as HTMLInputElement).value;
    stackState[key] = v;
    $(`#${id}V`).textContent = fmt ? fmt(v) : String(v);
    if (key === "D" || key === "N") stackState.dirty = true;
    stackSummary();
    autoRender();
  };
};

export function bindView() {
  AZIMUTHS.forEach((a, i) => {
    const [r, c, arrow] = PAD[i];
    const b = mk($("#snap"), arrow, () => {
      setAng(a, CAMERA.SNAP_ELEVATION);
      stackState.el = CAMERA.SNAP_ELEVATION;
      ($("#sE") as HTMLInputElement).value = String(CAMERA.SNAP_ELEVATION);
      $("#sEV").textContent = CAMERA.SNAP_ELEVATION + "°";
    });
    b.title = AZIMUTH_LABELS[i];
    b.setAttribute("aria-label", AZIMUTH_LABELS[i]);
    b.style.gridRow = String(r + 1);
    b.style.gridColumn = String(c + 1);
  });

  ($("#ang") as HTMLInputElement).oninput = (e) =>
    setAng(+(e.target as HTMLInputElement).value);

  ($("#fps") as HTMLInputElement).oninput = (e) => {
    $("#fpsV").textContent = (e.target as HTMLInputElement).value;
    playSummary();
  };

  $("#play").onclick = () => {
    S.playing = !S.playing;
    $("#play").textContent = S.playing ? "■ Stop" : "▶ Play";
    $("#play").classList.toggle("on", S.playing);
    playSummary();
    updMarks();
    if (S.playing) {
      tc.detach();
      S.playTime = S.cur;
    } else {
      load(S.frames[S.cur]);
      if (S.sel && !stackState.on) tc.attach(joints[S.sel]);
      syncInputs();
      autoRender();
    }
  };

  $("#stkOn").onclick = () => setStack(!stackState.on);

  bindS("sD", "D");

  bindS("sN", "N");

  bindS("sS", "sc");

  bindS("sE", "el", (v) => v + "°");
}
