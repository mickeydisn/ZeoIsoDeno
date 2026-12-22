/// <reference lib="dom" />
/** Voxel Rigger: posing (gizmo, joint fields and buttons, the 4 frames). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/TransformControls.d.ts"
import { TransformControls } from "three/addons/controls/TransformControls.js";
import {
  D2R,
  GIZMO,
  JOINT_GROUPS,
  MARK,
  PLAYBACK,
} from "../../../../../libs/3d/character/constants.ts";
import type { TransformMode } from "../../../../../libs/3d/character/types.ts";
import { capture } from "../../../../../libs/3d/character/pose.ts";
import {
  $,
  cam,
  fx,
  joints,
  load,
  marks,
  NAMES,
  orbit,
  renderer,
  S,
  scene,
  showFx,
  stackState,
  sum,
} from "./stage.ts";
import { autoRender } from "./sheet.ts";

// ── gizmo ────────────────────────────────────────────────────────
export const tc = new TransformControls(cam, renderer.domElement);

export const rin = [
  ...document.querySelectorAll<HTMLInputElement>("#rin input"),
];

export const pin = [
  ...document.querySelectorAll<HTMLInputElement>("#pin input"),
];

export function syncInputs() {
  const on = !!S.sel;
  [...rin, ...pin].forEach((e) => {
    e.disabled = !on;
    if (!on) e.value = "";
  });
  if (!on) return;
  const g = joints[S.sel!];
  const r = [g.rotation.x, g.rotation.y, g.rotation.z];
  rin.forEach((e, i) => (e.value = String(+(r[i] / D2R).toFixed(1))));
  pin.forEach((
    e,
    i,
  ) => (e.value = String(+g.position.getComponent(i).toFixed(2))));
}

export function updMarks() {
  const v = !!S.sel && !S.playing && !stackState.on;
  marks.forEach((m) => (m.visible = v));
}

export const JOINT_LABEL = new Map<string, string>(
  JOINT_GROUPS.flatMap(([, list]) => list.map(([n, l]) => [n, l] as const)),
);

export function select(n: string | null) {
  const prevSel = S.sel;
  S.sel = n;
  if (n) S.lastSel = n;
  $("#rig").classList.toggle("on", n !== null);
  $("#rig").textContent = n !== null ? "Rig: On" : "Rig: Off";
  document
    .querySelectorAll<HTMLButtonElement>("#joints button")
    .forEach((b) => b.classList.toggle("on", b.dataset.j === n));
  marks.forEach((m) =>
    (m.material as THREE.MeshBasicMaterial).color.set(
      m.userData.j === n ? MARK.SELECTED_COLOR : MARK.COLOR,
    )
  );
  if (n === null || S.playing || stackState.on) tc.detach();
  else tc.attach(joints[n]);
  updMarks();
  syncInputs();
  sum("jointSum", n ? JOINT_LABEL.get(n) ?? n : "none");
  ($("#resetJ") as HTMLButtonElement).disabled = !n;
  // picking a joint opens its section so the rings / numbers are at hand
  if (n && !prevSel) ($("#jointSec") as HTMLDetailsElement).open = true;
}

export function mode(m: TransformMode) {
  tc.setMode(m);
  $("#mRot").classList.toggle("on", m === "rotate");
  $("#mMove").classList.toggle("on", m === "translate");
}

// ── UI builders ──────────────────────────────────────────────────
export function mk(
  parent: HTMLElement,
  text: string,
  fn: () => void,
): HTMLButtonElement {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  parent.appendChild(b);
  return b;
}

export const fb = $("#frames");

export function setFrame(i: number) {
  if (S.playing) {
    S.playTime = i;
    S.cur = i;
    return;
  }
  S.cur = i;
  load(S.frames[i]);
  [...fb.children].forEach((b, k) =>
    (b as HTMLElement).classList.toggle("on", k === i)
  );
  sum("frameSum", `${i + 1} / ${PLAYBACK.FRAME_COUNT}`);
  syncInputs();
}

export function bindPose() {
  tc.setMode(GIZMO.DEFAULT_MODE);

  tc.setSpace(GIZMO.SPACE);

  tc.setSize(GIZMO.SIZE);

  scene.add(tc);

  tc.addEventListener("dragging-changed", (event) => {
    const e = event as unknown as { value: boolean };
    orbit.enabled = !e.value;
    S.dragging = e.value;
    if (!e.value) {
      autoRender();
      fx.invalidate();
      showFx(S.frames[S.cur]);
    }
  });

  tc.addEventListener("objectChange", () => {
    S.frames[S.cur] = capture(joints, NAMES);
    syncInputs();
  });

  rin.forEach(
    (e) => (e.oninput = () => {
      if (S.playing || !S.sel) return;
      const d = rin.map((i) => (+i.value || 0) * D2R);
      joints[S.sel].rotation.set(d[0], d[1], d[2]);
      S.frames[S.cur] = capture(joints, NAMES);
      fx.invalidate();
      showFx(S.frames[S.cur]);
      autoRender();
    }),
  );

  pin.forEach(
    (e) => (e.oninput = () => {
      if (S.playing || !S.sel) return;
      joints[S.sel].position.set(
        +pin[0].value || 0,
        +pin[1].value || 0,
        +pin[2].value || 0,
      );
      S.frames[S.cur] = capture(joints, NAMES);
      fx.invalidate();
      showFx(S.frames[S.cur]);
      autoRender();
    }),
  );

  $("#rig").onclick = () =>
    select(S.sel ? null : S.lastSel ?? JOINT_GROUPS[0][1][0][0]);

  $("#mRot").onclick = () => mode("rotate");

  $("#mMove").onclick = () => mode("translate");

  renderer.domElement.addEventListener("pointerdown", (e) => {
    S.down = [e.clientX, e.clientY];
  });

  renderer.domElement.addEventListener("pointerup", (e) => {
    if (
      !S.down ||
      S.playing ||
      stackState.on ||
      tc.axis ||
      Math.hypot(e.clientX - S.down[0], e.clientY - S.down[1]) > 4
    ) {
      return;
    }
    const r = renderer.domElement.getBoundingClientRect();
    const rc = new THREE.Raycaster();
    rc.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        -((e.clientY - r.top) / r.height) * 2 + 1,
      ),
      cam,
    );
    const h = rc.intersectObjects(
      marks.filter((m) => m.visible),
      false,
    )[0];
    if (h) select(h.object.userData.j);
  });

  for (let i = 0; i < PLAYBACK.FRAME_COUNT; i++) {
    const b = document.createElement("button");
    b.textContent = `Frame ${i + 1}`;
    b.onclick = () => setFrame(i);
    fb.appendChild(b);
  }

  $("#copyPrev").onclick = () => {
    if (S.playing) return;
    S.frames[S.cur] = JSON.parse(JSON.stringify(S.frames[(S.cur + 3) % 4]));
    load(S.frames[S.cur]);
    syncInputs();
    autoRender();
  };

  $("#resetFrame").onclick = () => {
    if (S.playing) return;
    if (
      !confirm(`Put frame ${S.cur + 1} back as "${S.currentPreset}" made it?`)
    ) {
      return;
    }
    S.frames[S.cur] = S.presets[S.currentPreset]()[S.cur];
    load(S.frames[S.cur]);
    syncInputs();
    autoRender();
  };

  $("#resetJ").onclick = () => {
    if (S.playing || !S.sel) return;
    const g = joints[S.sel];
    g.position.set(...(g.userData.base as [number, number, number]));
    g.quaternion.set(0, 0, 0, 1);
    S.frames[S.cur] = capture(joints, NAMES);
    syncInputs();
    autoRender();
  };
}
