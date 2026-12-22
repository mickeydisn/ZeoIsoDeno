/// <reference lib="dom" />
/** Voxel Rigger: the animation menu and its effects. */
import {
  HEAD_PATTERNS,
  HEAD_PRESETS,
  JET_PRESETS,
  JOINT_GROUPS,
  PRESET_GROUPS,
  SPEED_PRESETS,
  STICK_PRESETS,
} from "../../../../../libs/3d/character/constants.ts";
import {
  $,
  fx,
  load,
  overlays,
  S,
  showFx,
  stackState,
  stick,
  sum,
} from "./stage.ts";
import { mk, select, syncInputs } from "./pose.ts";
import { autoRender } from "./sheet.ts";

export const hMode = $("#hMode") as HTMLSelectElement;

/** Switch the FX on or off to match a preset (and pick its pattern/joints). */
export function applyPresetOverlays(k: string) {
  overlays.stick = overlays.fx = STICK_PRESETS.has(k);
  overlays.jet = JET_PRESETS.has(k);
  overlays.head = k in HEAD_PRESETS;
  overlays.speed = k in SPEED_PRESETS;
  if (HEAD_PRESETS[k]) S.cfg.fx.head.mode = HEAD_PRESETS[k];
  if (SPEED_PRESETS[k]) S.cfg.fx.speed.joints = [...SPEED_PRESETS[k]];
}

export function syncOverlays() {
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
  hMode.value = S.cfg.fx.head.mode;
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
  showFx(S.frames[S.cur]);
}

export const charSummary = () =>
  sum("charSum", `${S.cfg?.species ?? "…"} · ${S.currentPreset}`);

export function markPreset(k: string) {
  S.currentPreset = k;
  presetSel.value = k;
  charSummary();
}

/** Switch animation: its 4 frames and its effects; the sheet follows, playing or not. */
export function setPreset(k: string) {
  markPreset(k);
  applyPresetOverlays(k);
  S.frames = S.presets[k]();
  syncOverlays();
  if (!S.playing) {
    load(S.frames[S.cur]);
    syncInputs();
  }
  autoRender();
}

export const presetSel = $("#preset") as HTMLSelectElement;

export function bindAnimation() {
  JOINT_GROUPS.forEach(([title, list]) => {
    const d = document.createElement("div");
    d.className = "grp";
    d.innerHTML = `<span>${title}</span>`;
    list.forEach(([n, label]) => {
      mk(d, label, () => select(n)).dataset.j = n;
    });
    $("#joints").appendChild(d);
  });

  HEAD_PATTERNS.forEach((p) => hMode.append(new Option(p, p)));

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
    S.cfg.fx.head.mode = hMode.value;
    syncOverlays();
    autoRender();
  };

  PRESET_GROUPS.forEach(([title, list]) => {
    const og = document.createElement("optgroup");
    og.label = title;
    list.forEach((k) => og.append(new Option(k, k)));
    presetSel.append(og);
  });

  presetSel.onchange = () => setPreset(presetSel.value);
}
