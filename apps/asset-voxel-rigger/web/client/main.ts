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
  GIZMO,
  GRID,
  HEAD_PATTERNS,
  HEAD_PRESETS,
  JET_PRESETS,
  JOINT_GROUPS,
  LIGHT,
  MARK,
  PART_GROUPS,
  PART_STYLE,
  PLAYBACK,
  PRESET_GROUPS,
  SHEET,
  SPEED_PRESETS,
  STICK_PRESETS,
} from "../../../../libs/3d-web/character/constants.ts";
import { mountAppNav } from "../../../../libs/web/appNav.ts";
import {
  mountHelpToggle,
  rememberSections,
} from "../../../../libs/web/appShell.ts";
import type {
  AppearanceConfig,
  OverlayState,
  PartStyle,
  Pose,
  TransformMode,
} from "../../../../libs/3d-web/character/types.ts";
import { buildCharacter } from "../../../../libs/3d-web/character/buildCharacter.ts";
import {
  blend,
  capture,
  loadRaw,
} from "../../../../libs/3d-web/character/pose.ts";
import { buildPresets } from "../../../../libs/3d-web/character/presets.ts";
import { createStackBaker, createStackState } from "./render/stackView.ts";
import { renderSpriteSheet } from "./render/spriteSheet.ts";
import { createFx } from "./render/fx.ts";
import {
  createSpecies,
  SPECIES,
} from "../../../../libs/3d-web/character/species.ts";
import {
  applyStyles,
  groupOf,
} from "../../../../libs/3d-web/character/partStyle.ts";
import {
  applyConfig,
  defaultPalette,
  dumpConfig,
  loadAppearance,
} from "./config.ts";
import { ASSET_DIRECTORY_PATH } from "../../../../libs/engine/config/paths.ts";

const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector(s) as T;

/** Write the live summary shown in a closed section's title. */
const sum = (id: string, text: string) => {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
};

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
const { joints, marks, stick, parts, jointNames: NAMES } = rig;

const fxG = new THREE.Group();
scene.add(fxG);

const species = createSpecies(rig, () => cfg.palette);

// ── state ────────────────────────────────────────────────────────
const overlays: OverlayState = {
  stick: false,
  fx: false,
  jet: false,
  head: false,
  speed: false,
};
const stackState = createStackState();
let cfg: AppearanceConfig;
let frames: Pose[];
let presets: ReturnType<typeof buildPresets>;
let cur = 0;
let playing = false;
let sel: string | null = null;
let T = 0;

const fx = createFx({
  world: rig.world,
  joints,
  names: NAMES,
  stick,
  fxG,
  overlays,
  getFrames: () => frames,
  getCfg: () => cfg,
});

const load = (f: Pose) => {
  loadRaw(joints, NAMES, f);
  const i = frames.indexOf(f);
  if (i >= 0) fx.update(i);
};

function showFx(f: Pose) {
  fx.update(Math.max(0, frames.indexOf(f)));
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
    if (dragging) return;
    renderSheet();
  }, 300);
}

tc.addEventListener("dragging-changed", (e: { value: boolean }) => {
  orbit.enabled = !e.value;
  dragging = e.value;
  if (!e.value) {
    autoRender();
    fx.invalidate();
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
  rin.forEach((e, i) => (e.value = String(+(r[i] / D2R).toFixed(1))));
  pin.forEach((
    e,
    i,
  ) => (e.value = String(+g.position.getComponent(i).toFixed(2))));
}

rin.forEach(
  (e) => (e.oninput = () => {
    if (playing || !sel) return;
    const d = rin.map((i) => (+i.value || 0) * D2R);
    joints[sel].rotation.set(d[0], d[1], d[2]);
    frames[cur] = capture(joints, NAMES);
    fx.invalidate();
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
    fx.invalidate();
    showFx(frames[cur]);
    autoRender();
  }),
);

function updMarks() {
  const v = !!sel && !playing && !stackState.on;
  marks.forEach((m) => (m.visible = v));
}

let lastSel: string | null = null;
const JOINT_LABEL = new Map<string, string>(
  JOINT_GROUPS.flatMap(([, list]) => list.map(([n, l]) => [n, l] as const)),
);

function select(n: string | null) {
  const prevSel = sel;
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
  sum("jointSum", n ? JOINT_LABEL.get(n) ?? n : "none");
  ($("#resetJ") as HTMLButtonElement).disabled = !n;
  // picking a joint opens its section so the rings / numbers are at hand
  if (n && !prevSel) ($("#jointSec") as HTMLDetailsElement).open = true;
}

function mode(m: TransformMode) {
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
  sum("frameSum", `${i + 1} / ${PLAYBACK.FRAME_COUNT}`);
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

const hMode = $("#hMode") as HTMLSelectElement;
HEAD_PATTERNS.forEach((p) => hMode.append(new Option(p, p)));

/** Switch the FX on or off to match a preset (and pick its pattern/joints). */
function applyPresetOverlays(k: string) {
  overlays.stick = overlays.fx = STICK_PRESETS.has(k);
  overlays.jet = JET_PRESETS.has(k);
  overlays.head = k in HEAD_PRESETS;
  overlays.speed = k in SPEED_PRESETS;
  if (HEAD_PRESETS[k]) cfg.fx.head.mode = HEAD_PRESETS[k];
  if (SPEED_PRESETS[k]) cfg.fx.speed.joints = [...SPEED_PRESETS[k]];
}

function syncOverlays() {
  stick.visible = overlays.stick;
  const chk = (
    id: string,
    v: boolean,
  ) => (($(id) as HTMLInputElement).checked = v);
  chk("#oStick", overlays.stick);
  chk("#oFx", overlays.fx);
  chk("#oJet", overlays.jet);
  chk("#oHead", overlays.head);
  chk("#oSpeed", overlays.speed);
  hMode.value = cfg.fx.head.mode;
  const on = ([
    ["stick", "Stick"],
    ["fx", "Swoosh"],
    ["jet", "Jet"],
    ["head", "Head"],
    ["speed", "Speed"],
  ] as const).filter(([k]) => overlays[k]).map(([, l]) => l);
  sum("fxSum", on.length ? on.join(" · ") : "none");
  stackState.dirty = true;
  fx.invalidate();
  showFx(frames[cur]);
}

([
  ["Stick", "stick"],
  ["Fx", "fx"],
  ["Jet", "jet"],
  ["Head", "head"],
  ["Speed", "speed"],
] as const).forEach(([id, key]) => {
  ($("#o" + id) as HTMLInputElement).onchange = (e) => {
    overlays[key] = (e.target as HTMLInputElement).checked;
    syncOverlays();
    autoRender();
  };
});
hMode.onchange = () => {
  cfg.fx.head.mode = hMode.value;
  syncOverlays();
  autoRender();
};

let currentPreset = "Walk";

const charSummary = () =>
  sum("charSum", `${cfg?.species ?? "…"} · ${currentPreset}`);

function markPreset(k: string) {
  currentPreset = k;
  presetSel.value = k;
  charSummary();
}

/** Switch animation: its 4 frames and its effects; the sheet follows, playing or not. */
function setPreset(k: string) {
  markPreset(k);
  applyPresetOverlays(k);
  frames = presets[k]();
  syncOverlays();
  if (!playing) {
    load(frames[cur]);
    syncInputs();
  }
  autoRender();
}

const presetSel = $("#preset") as HTMLSelectElement;
PRESET_GROUPS.forEach(([title, list]) => {
  const og = document.createElement("optgroup");
  og.label = title;
  list.forEach((k) => og.append(new Option(k, k)));
  presetSel.append(og);
});
presetSel.onchange = () => setPreset(presetSel.value);

$("#copyPrev").onclick = () => {
  if (playing) return;
  frames[cur] = JSON.parse(JSON.stringify(frames[(cur + 3) % 4]));
  load(frames[cur]);
  syncInputs();
  autoRender();
};

$("#resetFrame").onclick = () => {
  if (playing) return;
  if (!confirm(`Put frame ${cur + 1} back as "${currentPreset}" made it?`)) {
    return;
  }
  frames[cur] = presets[currentPreset]()[cur];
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
const playSummary = () =>
  sum(
    "playSum",
    `${playing ? "playing" : "stopped"} · ${
      ($("#fps") as HTMLInputElement).value
    } fps`,
  );
($("#fps") as HTMLInputElement).oninput = (e) => {
  $("#fpsV").textContent = (e.target as HTMLInputElement).value;
  playSummary();
};

$("#play").onclick = () => {
  playing = !playing;
  $("#play").textContent = playing ? "■ Stop" : "▶ Play";
  $("#play").classList.toggle("on", playing);
  playSummary();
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
const stk = $("#stack") as HTMLCanvasElement;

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
  stackSummary();
  renderer.domElement.style.opacity = on ? "0" : "1";
  stk.style.display = on ? "block" : "none";
  if (on) {
    tc.detach();
  } else {
    baker.cancel();
    fx.invalidate();
    showFx(frames[cur]);
    if (!playing && sel) tc.attach(joints[sel]);
  }
  updMarks();
  autoRender();
}

$("#stkOn").onclick = () => setStack(!stackState.on);

function stackSummary() {
  sum("stkSum", stackState.on ? `on · ${stackState.N} slices` : "off");
}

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
    stackSummary();
    autoRender();
  };
};
bindS("sD", "D");
bindS("sN", "N");
bindS("sS", "sc");
bindS("sE", "el", (v) => v + "°");

// ── species ──────────────────────────────────────────────────────
/** Switch species: palette + modular parts; frames are rebuilt from the preset. */
function setSpecies(name: string) {
  cfg.species = name;
  cfg.palette = { ...defaultPalette(), ...(SPECIES[name]?.palette ?? {}) };
  cfg.parts = {};
  cfg.styles = {};
  cfg.round = SPECIES[name]?.round ?? 0;
  species.apply(name);
  applyConfig(cfg, {}, view, cam, hemi, sun, parts);
  fillParts();
  frames = presets[currentPreset]();
  load(frames[cur]);
  speciesSel.value = name;
  charSummary();
  stackState.dirty = true;
  fx.invalidate();
  syncInputs();
  autoRender();
}

const speciesSel = $("#species") as HTMLSelectElement;
/** The menu's group: the new characters have a body of their own (sculpted or built). */
const speciesGroup = (n: string) =>
  SPECIES[n]?.body
    ? "New characters"
    : species.kindOf(n) === "human"
    ? "Humans"
    : "Animals";
for (const label of ["New characters", "Humans", "Animals"]) {
  const og = document.createElement("optgroup");
  og.label = label;
  species.names
    .filter((n) => speciesGroup(n) === label)
    .forEach((n) => og.append(new Option(n, n)));
  speciesSel.append(og);
}
speciesSel.onchange = () => setSpecies(speciesSel.value);

// ── parts panel: show / color / size / round edges, per group or part ──
const pgGroup = $("#pgGroup") as HTMLSelectElement;
const pgPart = $("#pgPart") as HTMLSelectElement;
const pVis = $("#pVis") as HTMLInputElement;
const pCol = $("#pCol") as HTMLInputElement;
const pScale = $("#pScale") as HTMLInputElement;
const pRound = $("#pRound") as HTMLInputElement;
PART_GROUPS.forEach(([id, label]) => pgGroup.append(new Option(label, id)));
pScale.min = String(PART_STYLE.MIN_SCALE);
pScale.max = String(PART_STYLE.MAX_SCALE);

/** Style key being edited: one part id, or the group id. */
const styleKey = () => pgPart.value || pgGroup.value;
const groupParts = () => parts.filter((m) => groupOf(m) === pgGroup.value);

/** Show the controls for the selected group / part. */
function showStyle() {
  const k = styleKey();
  const s = cfg.styles[k] ?? {};
  const first = pgPart.value
    ? parts.find((m) => m.userData.part === k)
    : groupParts()[0];
  pVis.checked = s.visible !== false;
  pCol.value = s.color ??
    (first
      ? "#" + (first.material as THREE.MeshLambertMaterial).color.getHexString()
      : "#ffffff");
  pScale.value = String(s.scale ?? 1);
  pRound.value = String(s.round ?? 0);
  $("#pScaleV").textContent = pScale.value;
  $("#pRoundV").textContent = pRound.value;
  partSummary();
}

/** "N edited" in the Parts title; Reset buttons greyed when there is nothing to undo. */
function partSummary() {
  const n = new Set([...Object.keys(cfg.styles), ...Object.keys(cfg.parts)])
    .size;
  sum("partSum", n ? `${n} edited` : "none edited");
  ($("#pResetAll") as HTMLButtonElement).disabled = !n;
  const k = styleKey();
  ($("#pReset") as HTMLButtonElement).disabled = !(k in cfg.styles ||
    k in cfg.parts);
}

/** (Re)fill the part list of the selected group, e.g. after a species change. */
function fillParts() {
  pgPart.replaceChildren(new Option("Whole group", ""));
  groupParts().forEach((m, i) =>
    pgPart.append(new Option(`${i + 1}. ${m.userData.role}`, m.userData.part))
  );
  showStyle();
}

function setStyle(patch: Partial<PartStyle>) {
  const k = styleKey();
  cfg.styles[k] = { ...cfg.styles[k], ...patch };
  applyStyles(cfg, parts);
  partSummary();
  stackState.dirty = true;
  fx.invalidate();
  showFx(frames[cur]);
  autoRender();
}

pgGroup.onchange = fillParts;
pgPart.onchange = showStyle;
pVis.onchange = () => setStyle({ visible: pVis.checked });
pCol.oninput = () => setStyle({ color: pCol.value });
pScale.oninput = () => {
  $("#pScaleV").textContent = pScale.value;
  setStyle({ scale: +pScale.value });
};
pRound.oninput = () => {
  $("#pRoundV").textContent = pRound.value;
  setStyle({ round: +pRound.value });
};
$("#pReset").onclick = () => {
  const k = styleKey();
  delete cfg.styles[k];
  delete cfg.parts[k];
  applyStyles(cfg, parts);
  stackState.dirty = true;
  showStyle();
  autoRender();
};
$("#pResetAll").onclick = () => {
  if (!confirm("Remove the color / size / round edits of every part?")) return;
  cfg.styles = {};
  cfg.parts = {};
  applyStyles(cfg, parts);
  stackState.dirty = true;
  showStyle();
  autoRender();
};

// ── config panel ─────────────────────────────────────────────────
const dumpToPanel =
  () => (($("#cfg") as HTMLTextAreaElement).value = dumpConfig(
    cfg,
    cam,
    hemi,
    sun,
    parts,
  ));

$("#cfgApply").onclick = () => {
  try {
    const raw = JSON.parse(($("#cfg") as HTMLTextAreaElement).value);
    if (raw.species && raw.species !== cfg.species && raw.species in SPECIES) {
      // A new species brings its own palette: drop the dumped palette / parts
      // of the previous species, which would paint over it.
      setSpecies(raw.species);
      delete raw.palette;
      delete raw.parts;
      delete raw.styles;
      delete raw.round;
    }
    applyConfig(cfg, raw, view, cam, hemi, sun, parts);
    fillParts();
    stackState.dirty = true;
    syncOverlays();
    dumpToPanel();
    $("#cfgMsg").textContent = "Applied.";
    autoRender();
  } catch (e) {
    $("#cfgMsg").textContent = "JSON error: " + (e as Error).message;
  }
};

$("#cfgCopy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(
      ($("#cfg") as HTMLTextAreaElement).value,
    );
    $("#cfgMsg").textContent = "Copied to the clipboard.";
  } catch {
    $("#cfgMsg").textContent = "Copy refused by the browser.";
  }
};
($("#cfg") as HTMLTextAreaElement).addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("#cfgApply").click();
  }
});

$("#cfgLoad").onclick = () => {
  dumpToPanel();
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
sum("expSum", `zoom ${rZoom.value}×`);
rZoom.oninput = () => {
  $("#rZoomV").textContent = rZoom.value;
  sum("expSum", `zoom ${rZoom.value}×`);
  autoRender();
};

/** Render the current frames as an 8×4 sheet (stack slices or 3D view). */
function renderFrames() {
  if (stackState.on) {
    const canvas = baker.renderSheet(AZIMUTHS, SHEET.TILE_W, SHEET.TILE_H);
    return { canvas, width: canvas.width, height: canvas.height };
  }
  return renderSpriteSheet({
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
}

function renderSheet() {
  tc.detach();
  const result = renderFrames();
  updMarks();
  fx.invalidate();
  showFx(frames[cur]);
  if (sel && !playing && !stackState.on) tc.attach(joints[sel]);

  const im = $("#sheet") as HTMLImageElement;
  im.src = result.canvas.toDataURL("image/png");
  im.hidden = true;
  startSheetAnim(result.canvas);
  $("#msg").textContent =
    `Rendered ${result.width}×${result.height} px. Rows: ${
      AZIMUTH_LABELS.join(", ")
    }.`;
}

$("#dlSheet").onclick = () => {
  const im = $("#sheet") as HTMLImageElement;
  if (!im.src) {
    $("#renderMsg").textContent = "No sheet yet: wait for the render.";
    return;
  }
  const a = document.createElement("a");
  a.href = im.src;
  a.download = `${cfg.species}-${currentPreset}.png`.toLowerCase()
    .replace(/\s+/g, "-");
  a.click();
};

// ── render all animations ──────────────────────────────────────────
const renderAllBtn = document.getElementById("renderAll") as
  | HTMLButtonElement
  | null;
if (renderAllBtn) {
  renderAllBtn.onclick = async () => {
    const n = Object.keys(presets).length;
    if (
      !confirm(
        `Render all ${n} animations and overwrite their sheets in ${ASSET_DIRECTORY_PATH}/perso-render/?`,
      )
    ) return;
    if (playing) $("#play").click();
    tc.detach();

    const animationEntries = Object.entries(presets);
    const originalFrames = frames;
    const originalPose = capture(joints, NAMES);
    const originalOverlays = { ...overlays };
    const originalFxCfg = structuredClone(cfg.fx);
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
          applyPresetOverlays(animationName);
          stick.visible = overlays.stick;
          frames = createFrames();
          fx.invalidate();
          stackState.dirty = true; // frames changed: re-bake the slices

          const result = renderFrames();
          const group = PRESET_GROUPS.find(([, names]) =>
            names.includes(animationName)
          );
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
            errors.push(`${animationName}: ${err.error ?? res.status}`);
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
      Object.assign(overlays, originalOverlays);
      Object.assign(cfg.fx.head, originalFxCfg.head);
      cfg.fx.speed.joints = originalFxCfg.speed.joints;
      helpers.visible = originalHelpersVisible;
      syncOverlays();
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
  fx.update(playing ? Math.floor(T) % 4 : cur);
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
  else if (e.key === "ArrowLeft") setFrame((cur + F - 1) % F);
  else if (e.key === "ArrowRight") setFrame((cur + 1) % F);
  else if (e.key === " ") $("#play").click();
  else if (e.key === "r" || e.key === "R") mode("rotate");
  else if (e.key === "t" || e.key === "T") mode("translate");
  else if (e.key === "Escape") select(null);
  else return;
  e.preventDefault();
});

// ── boot ─────────────────────────────────────────────────────────
async function boot() {
  cfg = await loadAppearance();
  species.apply(cfg.species);
  cfg.round ??= SPECIES[cfg.species]?.round ?? 0;
  applyConfig(cfg, cfg, view, cam, hemi, sun, parts);
  fillParts();

  // every preset gets a free tail / ear sway on top of its poses
  presets = Object.fromEntries(
    Object.entries(buildPresets(joints, NAMES)).map((
      [k, make],
    ) => [k, () => species.decorate(make())]),
  ) as ReturnType<typeof buildPresets>;
  frames = presets.Walk();
  markPreset("Walk");
  speciesSel.value = cfg.species;
  charSummary();
  syncOverlays();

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
  dumpToPanel();
  tick();
}

boot();

mountAppNav("asset-voxel-rigger");
mountHelpToggle("asset-voxel-rigger");
rememberSections("asset-voxel-rigger");
