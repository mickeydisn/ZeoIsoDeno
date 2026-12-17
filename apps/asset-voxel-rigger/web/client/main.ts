/**
 * Voxel Sprite Rigger — application entry point.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";

import {
  AZIMUTH_LABELS,
  AZIMUTHS,
  CAMERA,
  D2R,
  FLAME_PRESETS,
  GIZMO,
  GRID,
  JOINT_GROUPS,
  LIGHT,
  MARK,
  PLAYBACK,
  PRESET_GROUPS,
  SHEET,
  STACK,
  STICK_PRESETS,
} from "./constants.ts";
import { mountAppNav } from "../../../../libs/web/appNav.ts";
import type { AppearanceConfig, OverlayState, Pose } from "./types.ts";
import { buildCharacter } from "./character/buildCharacter.ts";
import { blend, capture, loadRaw } from "./animation/pose.ts";
import { buildPresets } from "./animation/presets.ts";
import { createStackBaker, createStackState } from "./render/stackView.ts";
import { renderSpriteSheet } from "./render/spriteSheet.ts";
import { applyConfig, dumpConfig, loadAppearance } from "./config.ts";
import { ASSET_DIRECTORY_PATH } from "../../../../libs/engine/config/paths.ts";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector(s) as T;

// ── scene bootstrap ──────────────────────────────────────────────
const view = $("#view");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(
  CAMERA.FOV,
  1,
  CAMERA.NEAR,
  CAMERA.FAR,
);
scene.add(cam);

const target = new THREE.Vector3(...CAMERA.TARGET);
const orbit = new OrbitControls(cam, renderer.domElement);
orbit.target.copy(target);

const hemi = new THREE.HemisphereLight(
  LIGHT.HEMI_SKY,
  LIGHT.HEMI_GROUND,
  LIGHT.HEMI_INTENSITY,
);
scene.add(hemi);

const sun = new THREE.DirectionalLight(LIGHT.SUN, LIGHT.SUN_INTENSITY);
sun.position.set(...LIGHT.SUN_POSITION);
const lightTo = (c: THREE.Object3D) => {
  c.add(sun);
  c.add(sun.target);
};
lightTo(cam);

const helpers = new THREE.Group();
scene.add(helpers);
const grid = new THREE.GridHelper(
  GRID.SIZE,
  GRID.DIVISIONS,
  GRID.COLOR_CENTER,
  GRID.COLOR_GRID,
);
(grid.material as THREE.Material).transparent = true;
(grid.material as THREE.Material).opacity = GRID.OPACITY;
helpers.add(grid);

// ── character ────────────────────────────────────────────────────
const rig = buildCharacter(scene);
const { joints, marks, stick, flame, parts, jointNames: NAMES } = rig;

const fxG = new THREE.Group();
scene.add(fxG);

// ── state ────────────────────────────────────────────────────────
const overlays: OverlayState = { stick: false, fx: false, flame: false };
const stackState = createStackState();
let cfg: AppearanceConfig;
let frames: Pose[];
let presets: ReturnType<typeof buildPresets>;
let cur = 0;
let playing = false;
let sel: string | null = null;
let lastF: Pose | null = null;
let T = 0;

const load = (f: Pose) => {
  loadRaw(joints, NAMES, f);
  showFx(f);
};

function showFx(f: Pose) {
  if (f === lastF) return;
  lastF = f;
  while (fxG.children.length) {
    const c = fxG.children[0] as THREE.Mesh;
    fxG.remove(c);
    c.geometry.dispose();
    (c.material as THREE.Material).dispose();
  }
  const i = frames.indexOf(f);
  flame.scale.y = 0.8 + 0.5 * (Math.max(i, 0) % 2);
  if (i < 0 || !overlays.stick || !overlays.fx) return;

  const p = frames[(i + 3) % 4];
  const n = 6;
  const tp: THREE.Vector3[] = [];
  const mp: THREE.Vector3[] = [];
  for (let k = 0; k <= n; k++) {
    blend(joints, NAMES, p, f, k / n);
    rig.world.updateMatrixWorld(true);
    tp.push(stick.localToWorld(new THREE.Vector3(0, 0, 9.5)));
    mp.push(stick.localToWorld(new THREE.Vector3(0, 0, 4)));
  }
  loadRaw(joints, NAMES, f);
  rig.world.updateMatrixWorld(true);
  if (tp[0].distanceTo(tp[n]) < 3) return;

  for (let k = 0; k < n; k++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [
          ...tp[k].toArray(),
          ...mp[k].toArray(),
          ...tp[k + 1].toArray(),
          ...mp[k].toArray(),
          ...mp[k + 1].toArray(),
          ...tp[k + 1].toArray(),
        ],
        3,
      ),
    );
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: cfg.fx.trail,
        transparent: true,
        opacity: 0.12 + (0.7 * (k + 1)) / n,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    m.userData.fx = 1;
    fxG.add(m);
  }
}

// ── gizmo ────────────────────────────────────────────────────────
const tc = new TransformControls(cam, renderer.domElement);
tc.setMode(GIZMO.DEFAULT_MODE);
tc.setSpace(GIZMO.SPACE);
tc.setSize(GIZMO.SIZE);
scene.add(tc);
/** Re-render the sprite sheet shortly after any pose / preset / look change. */
let autoT = 0;
let dragging = false;
function autoRender() {
  clearTimeout(autoT);
  autoT = setTimeout(() => {
    if (playing || dragging) return;
    renderSheet();
  }, 300);
}

tc.addEventListener("dragging-changed", (e: { value: boolean }) => {
  orbit.enabled = !e.value;
  dragging = e.value;
  if (!e.value) {
    autoRender();
    lastF = null;
    showFx(frames[cur]);
  }
});
tc.addEventListener("objectChange", () => {
  frames[cur] = capture(joints, NAMES);
  syncInputs();
});

const rin = [...document.querySelectorAll<HTMLInputElement>("#rin input")];
const pin = [...document.querySelectorAll<HTMLInputElement>("#pin input")];

function syncInputs() {
  const on = !!sel;
  [...rin, ...pin].forEach((e) => {
    e.disabled = !on;
    if (!on) e.value = "";
  });
  if (!on) return;
  const g = joints[sel!];
  const r = [g.rotation.x, g.rotation.y, g.rotation.z];
  rin.forEach((e, i) => (e.value = +(r[i] / D2R).toFixed(1)));
  pin.forEach((e, i) => (e.value = +g.position.getComponent(i).toFixed(2)));
}

rin.forEach(
  (e) => (e.oninput = () => {
    if (playing || !sel) return;
    const d = rin.map((i) => (+i.value || 0) * D2R);
    joints[sel].rotation.set(d[0], d[1], d[2]);
    frames[cur] = capture(joints, NAMES);
    lastF = null;
    showFx(frames[cur]);
    autoRender();
  }),
);
pin.forEach(
  (e) => (e.oninput = () => {
    if (playing || !sel) return;
    joints[sel].position.set(
      +pin[0].value || 0,
      +pin[1].value || 0,
      +pin[2].value || 0,
    );
    frames[cur] = capture(joints, NAMES);
    lastF = null;
    showFx(frames[cur]);
    autoRender();
  }),
);

function updMarks() {
  const v = !!sel && !playing && !stackState.on;
  marks.forEach((m) => (m.visible = v));
}

let lastSel: string | null = null;

function select(n: string | null) {
  sel = n;
  if (n) lastSel = n;
  $("#rig").classList.toggle("on", n !== null);
  $("#rig").textContent = n !== null ? "Rig: On" : "Rig: Off";
  document
    .querySelectorAll<HTMLButtonElement>("#joints button")
    .forEach((b) => b.classList.toggle("on", b.dataset.j === n));
  marks.forEach((m) =>
    m.material.color.set(
      m.userData.j === n ? MARK.SELECTED_COLOR : MARK.COLOR,
    )
  );
  if (n === null || playing || stackState.on) tc.detach();
  else tc.attach(joints[n]);
  updMarks();
  syncInputs();
}

function mode(m: "rotate" | "translate") {
  tc.setMode(m);
  $("#mRot").classList.toggle("on", m === "rotate");
  $("#mMove").classList.toggle("on", m === "translate");
}

$("#rig").onclick = () =>
  select(sel ? null : lastSel ?? JOINT_GROUPS[0][1][0][0]);
$("#mRot").onclick = () => mode("rotate");
$("#mMove").onclick = () => mode("translate");

let down: [number, number] | null = null;
renderer.domElement.addEventListener("pointerdown", (e) => {
  down = [e.clientX, e.clientY];
});
renderer.domElement.addEventListener("pointerup", (e) => {
  if (
    !down ||
    playing ||
    stackState.on ||
    tc.axis ||
    Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4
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

// ── UI builders ──────────────────────────────────────────────────
function mk(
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

const fb = $("#frames");
for (let i = 0; i < PLAYBACK.FRAME_COUNT; i++) {
  const b = document.createElement("button");
  b.textContent = `Frame ${i + 1}`;
  b.onclick = () => setFrame(i);
  fb.appendChild(b);
}

function setFrame(i: number) {
  if (playing) {
    T = i;
    cur = i;
    return;
  }
  cur = i;
  load(frames[i]);
  [...fb.children].forEach((b, k) =>
    (b as HTMLElement).classList.toggle("on", k === i)
  );
  syncInputs();
}

JOINT_GROUPS.forEach(([title, list]) => {
  const d = document.createElement("div");
  d.className = "grp";
  d.innerHTML = `<span>${title}</span>`;
  list.forEach(([n, label]) => {
    mk(d, label, () => select(n)).dataset.j = n;
  });
  $("#joints").appendChild(d);
});

function syncOverlays() {
  stick.visible = overlays.stick;
  flame.visible = overlays.flame;
  ($("#oStick") as HTMLInputElement).checked = overlays.stick;
  ($("#oFx") as HTMLInputElement).checked = overlays.fx;
  ($("#oFlame") as HTMLInputElement).checked = overlays.flame;
  stackState.dirty = true;
  lastF = null;
  showFx(frames[cur]);
}

(["Stick", "Fx", "Flame"] as const).forEach((k) => {
  ($("#o" + k) as HTMLInputElement).onchange = (e) => {
    overlays[k.toLowerCase() as keyof OverlayState] = (
      e.target as HTMLInputElement
    ).checked;
    syncOverlays();
    autoRender();
  };
});

function markPreset(k: string) {
  document
    .querySelectorAll<HTMLButtonElement>("#presets button")
    .forEach((b) => b.classList.toggle("on", b.textContent === k));
}

PRESET_GROUPS.forEach(([title, list]) => {
  const d = document.createElement("div");
  d.className = "grp";
  d.innerHTML = `<span>${title}</span>`;
  list.forEach((k) =>
    mk(d, k, () => {
      markPreset(k);
      overlays.stick = overlays.fx = STICK_PRESETS.has(k);
      overlays.flame = FLAME_PRESETS.has(k);
      frames = presets[k]();
      lastF = null;
      stick.visible = overlays.stick;
      flame.visible = overlays.flame;
      ($("#oStick") as HTMLInputElement).checked = overlays.stick;
      ($("#oFx") as HTMLInputElement).checked = overlays.fx;
      ($("#oFlame") as HTMLInputElement).checked = overlays.flame;
      stackState.dirty = true;
      if (!playing) {
        load(frames[cur]);
        syncInputs();
      }
      autoRender();
    })
  );
  $("#presets").appendChild(d);
});

$("#copyPrev").onclick = () => {
  if (playing) return;
  frames[cur] = JSON.parse(JSON.stringify(frames[(cur + 3) % 4]));
  load(frames[cur]);
  syncInputs();
  autoRender();
};

$("#resetJ").onclick = () => {
  if (playing || !sel) return;
  const g = joints[sel];
  g.position.set(...(g.userData.base as [number, number, number]));
  g.quaternion.set(0, 0, 0, 1);
  frames[cur] = capture(joints, NAMES);
  syncInputs();
  autoRender();
};

// ── camera ───────────────────────────────────────────────────────
function setAng(a: number, el?: number) {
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

function showAng(a: number) {
  ($("#ang") as HTMLInputElement).value = String(Math.round(a));
  $("#angV").textContent = Math.round(a) + "°";
}

/** Direction pad: grid cell (row, col) + arrow per AZIMUTHS index. Back on top, Front at the bottom. */
const PAD: [number, number, string][] = [
  [0, 1, "↑"], // 180 Back
  [0, 2, "↗"], // -135
  [1, 2, "→"], // -90 Side
  [2, 2, "↘"], // -45
  [2, 1, "↓"], // 0 Front
  [2, 0, "↙"], // 45
  [1, 0, "←"], // 90 Side L
  [0, 0, "↖"], // 135
];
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
($("#fps") as HTMLInputElement).oninput = (
  e,
) => ($("#fpsV").textContent = (e.target as HTMLInputElement).value);

$("#play").onclick = () => {
  playing = !playing;
  $("#play").textContent = playing ? "Stop" : "Play";
  $("#play").classList.toggle("on", playing);
  updMarks();
  if (playing) {
    tc.detach();
    T = cur;
  } else {
    load(frames[cur]);
    if (sel && !stackState.on) tc.attach(joints[sel]);
    syncInputs();
    autoRender();
  }
};

// ── stack view ───────────────────────────────────────────────────
const stk = document.createElement("canvas");
stk.id = "stack";
stk.style.display = "none";
view.appendChild(stk);

const baker = createStackBaker(
  rig.world,
  joints,
  NAMES,
  () => frames,
  load,
  stackState,
);

function setStack(on: boolean) {
  stackState.on = on;
  stackState.dirty = true;
  $("#stkOn").classList.toggle("on", on);
  $("#stkOn").textContent = on ? "Back to 3D view" : "Stack view";
  renderer.domElement.style.opacity = on ? "0" : "1";
  stk.style.display = on ? "block" : "none";
  if (on) {
    tc.detach();
  } else {
    baker.cancel();
    lastF = null;
    showFx(frames[cur]);
    if (!playing && sel) tc.attach(joints[sel]);
  }
  updMarks();
  autoRender();
}

$("#stkOn").onclick = () => setStack(!stackState.on);

const bindS = (
  id: string,
  key: "D" | "N" | "sc" | "el",
  fmt?: (v: number) => string,
) => {
  ($(`#${id}`) as HTMLInputElement).oninput = (e) => {
    const v = +(e.target as HTMLInputElement).value;
    stackState[key] = v;
    $(`#${id}V`).textContent = fmt ? fmt(v) : String(v);
    if (key === "D" || key === "N") stackState.dirty = true;
    autoRender();
  };
};
bindS("sD", "D");
bindS("sN", "N");
bindS("sS", "sc");
bindS("sE", "el", (v) => v + "°");

// ── config panel ─────────────────────────────────────────────────
$("#cfgApply").onclick = () => {
  try {
    const raw = JSON.parse(($("#cfg") as HTMLTextAreaElement).value);
    applyConfig(cfg, raw, view, cam, hemi, sun, flame, parts);
    stackState.dirty = true;
    lastF = null;
    showFx(frames[cur]);
    $("#cfgMsg").textContent = "Applied.";
    autoRender();
  } catch (e) {
    $("#cfgMsg").textContent = "JSON error: " + (e as Error).message;
  }
};

$("#cfgLoad").onclick = () => {
  ($("#cfg") as HTMLTextAreaElement).value = dumpConfig(
    cfg,
    cam,
    hemi,
    sun,
    parts,
  );
  $("#cfgMsg").textContent =
    'Reloaded current values. Part ids are joint.index; "parts" overrides "palette".';
};

// ── animated sprite sheet preview: one looping tile per direction ──
let sheetAnim = 0;
function startSheetAnim(sheet: HTMLCanvasElement) {
  cancelAnimationFrame(sheetAnim);
  const box = $("#sheetAnim");
  box.replaceChildren();
  const tw = sheet.width / 4, th = sheet.height / AZIMUTHS.length;
  const cvs = AZIMUTHS.map((_, r) => {
    const c = document.createElement("canvas");
    c.width = tw;
    c.height = th;
    c.title = AZIMUTH_LABELS[r];
    box.appendChild(c);
    return c.getContext("2d")!;
  });
  let last = -1;
  const loop = () => {
    const f = Math.floor(
      performance.now() / 1000 * +($("#fps") as HTMLInputElement).value,
    ) % 4;
    if (f !== last) {
      last = f;
      cvs.forEach((g, r) => {
        g.clearRect(0, 0, tw, th);
        g.drawImage(sheet, f * tw, r * th, tw, th, 0, 0, tw, th);
      });
    }
    sheetAnim = requestAnimationFrame(loop);
  };
  loop();
}

// ── sprite sheet ─────────────────────────────────────────────────
const rZoom = $("#rZoom") as HTMLInputElement;
rZoom.value = String(SHEET.SCALE);
$("#rZoomV").textContent = rZoom.value;
rZoom.oninput = () => {
  $("#rZoomV").textContent = rZoom.value;
  autoRender();
};

function renderSheet() {
  if (playing) $("#play").click();
  tc.detach();
  const result = stackState.on
    ? (() => {
      const canvas = baker.renderSheet(AZIMUTHS, SHEET.TILE_W, SHEET.TILE_H);
      return { canvas, width: canvas.width, height: canvas.height };
    })()
    : renderSpriteSheet({
      scene,
      joints,
      names: NAMES,
      frames,
      load,
      helpers,
      marks,
      exportBackground: cfg.exportBackground,
      scale: +rZoom.value,
      lightTo,
      lightFrom: (c) => {
        c.remove(sun);
        c.remove(sun.target);
        lightTo(cam);
      },
    });
  updMarks();
  lastF = null;
  showFx(frames[cur]);
  if (sel) tc.attach(joints[sel]);

  const im = $("#sheet") as HTMLImageElement;
  im.src = result.canvas.toDataURL("image/png");
  im.hidden = true;
  startSheetAnim(result.canvas);
  $("#msg").textContent =
    `Rendered ${result.width}×${result.height} px. Rows: ${
      AZIMUTH_LABELS.join(", ")
    }.`;
}

// ── render all animations ──────────────────────────────────────────
const renderAllBtn = document.getElementById("renderAll") as
  | HTMLButtonElement
  | null;
if (renderAllBtn) {
  renderAllBtn.onclick = async () => {
    if (playing) $("#play").click();
    tc.detach();

    const animationEntries = Object.entries(presets);
    const originalFrames = frames;
    const originalPose = capture(joints, NAMES);
    const originalOverlays = { ...overlays };
    const originalHelpersVisible = helpers.visible;
    const errors: string[] = [];
    let rendered = 0;
    renderAllBtn.disabled = true;

    try {
      for (
        const [index, [animationName, createFrames]] of animationEntries
          .entries()
      ) {
        $("#renderMsg").textContent = `Rendering ${animationName} (${
          index + 1
        }/${animationEntries.length})…`;
        try {
          overlays.stick = overlays.fx = STICK_PRESETS.has(animationName);
          overlays.flame = FLAME_PRESETS.has(animationName);
          stick.visible = overlays.stick;
          flame.visible = overlays.flame;
          frames = createFrames();
          lastF = null;

          const result = stackState.on
            ? (() => {
              stackState.dirty = true; // frames changed per animation
              const canvas = baker.renderSheet(
                AZIMUTHS,
                SHEET.TILE_W,
                SHEET.TILE_H,
              );
              return { canvas, width: canvas.width, height: canvas.height };
            })()
            : renderSpriteSheet({
              scene,
              joints,
              names: NAMES,
              frames,
              load,
              helpers,
              marks,
              exportBackground: cfg.exportBackground,
              scale: +rZoom.value,
              lightTo,
              lightFrom: (c) => {
                c.remove(sun);
                c.remove(sun.target);
                lightTo(cam);
              },
            });
          const group = PRESET_GROUPS.find(([, names]) =>
            names.includes(animationName)
          );
          const filename = animationName;
          const res = await fetch("./api/render", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              group: group?.[0] ?? "Other",
              animation: animationName,
              index: group ? group[1].indexOf(animationName) : index,
              dataUrl: result.canvas.toDataURL("image/png"),
            }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            errors.push(`${filename}: ${err.error ?? res.status}`);
          } else {
            rendered++;
          }
        } catch (error) {
          errors.push(
            `${animationName}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }
    } finally {
      renderAllBtn.disabled = false;
      frames = originalFrames;
      stackState.dirty = true; // re-bake slices for the restored frames
      overlays.stick = originalOverlays.stick;
      overlays.fx = originalOverlays.fx;
      overlays.flame = originalOverlays.flame;
      stick.visible = overlays.stick;
      flame.visible = overlays.flame;
      helpers.visible = originalHelpersVisible;
      lastF = null;
      showFx(frames[cur]);
      loadRaw(joints, NAMES, originalPose);
      if (sel && !stackState.on) tc.attach(joints[sel]);
      updMarks();
    }

    if (errors.length) {
      $("#renderMsg").textContent =
        `Rendered ${rendered}/${animationEntries.length} sheets with ${errors.length} error(s): ${
          errors.slice(0, 3).join(", ")
        }`;
    } else {
      $("#renderMsg").textContent =
        `Rendered ${rendered} animation sheets to ${ASSET_DIRECTORY_PATH}/perso-render/<type>/ (Asset Manager: perso-render-<type>)`;
    }
  };
}

// ── loop ─────────────────────────────────────────────────────────
const clock = new THREE.Clock();

function resize() {
  const w = view.clientWidth;
  const h = view.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  stk.width = w;
  stk.height = h;
}
addEventListener("resize", resize);

function tick() {
  requestAnimationFrame(tick);
  const dt = clock.getDelta();
  if (playing) {
    T += dt * +($("#fps") as HTMLInputElement).value;
    const i = Math.floor(T) % 4;
    cur = i;
    if (($("#smooth") as HTMLInputElement).checked) {
      blend(joints, NAMES, frames[i], frames[(i + 1) % 4], T % 1);
    } else {
      load(frames[i]);
    }
    [...fb.children].forEach((b, k) =>
      (b as HTMLElement).classList.toggle("on", k === i)
    );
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
  renderer.render(scene, cam);
  if (stackState.on) {
    const ctx = stk.getContext("2d")!;
    const az = Math.atan2(
      cam.position.x - orbit.target.x,
      cam.position.z - orbit.target.z,
    );
    baker.tick(
      ctx,
      playing ? Math.floor(T) % 4 : cur,
      az,
      stk.width,
      stk.height,
    );
  }
}

// ── boot ─────────────────────────────────────────────────────────
async function boot() {
  cfg = await loadAppearance();
  applyConfig(cfg, cfg, view, cam, hemi, sun, flame, parts);

  presets = buildPresets(joints, NAMES);
  frames = presets.Walk();
  markPreset("Walk");

  cam.position.set(...CAMERA.POSITION);
  cam.lookAt(target);
  orbit.update();
  resize();
  select(null);
  setFrame(0);
  autoRender();
  // default view: Front 3/4, zoomed in
  setAng(-45, CAMERA.SNAP_ELEVATION);
  cam.position.sub(orbit.target).divideScalar(CAMERA.START_ZOOM).add(
    orbit.target,
  );
  orbit.update();
  ($("#cfg") as HTMLTextAreaElement).value = dumpConfig(
    cfg,
    cam,
    hemi,
    sun,
    parts,
  );
  tick();
}

boot();

mountAppNav("asset-voxel-rigger");
