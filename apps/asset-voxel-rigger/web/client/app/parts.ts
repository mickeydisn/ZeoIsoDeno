/// <reference lib="dom" />
/** Voxel Rigger: the species and the look of each part. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import {
  PART_GROUPS,
  PART_STYLE,
} from "../../../../../libs/3d/character/constants.ts";
import type { PartStyle } from "../../../../../libs/3d/character/types.ts";
import { SPECIES } from "../../../../../libs/3d/character/species.ts";
import {
  applyStyles,
  groupOf,
} from "../../../../../libs/3d/character/partStyle.ts";
import { applyConfig, defaultPalette } from "../config.ts";
import {
  $,
  cam,
  fx,
  hemi,
  load,
  parts,
  S,
  showFx,
  species,
  stackState,
  sum,
  sun,
  view,
} from "./stage.ts";
import { syncInputs } from "./pose.ts";
import { charSummary } from "./animation.ts";
import { autoRender } from "./sheet.ts";

// ── species ──────────────────────────────────────────────────────
/** Switch species: palette + modular parts; frames are rebuilt from the preset. */
export function setSpecies(name: string) {
  S.cfg.species = name;
  S.cfg.palette = { ...defaultPalette(), ...(SPECIES[name]?.palette ?? {}) };
  S.cfg.parts = {};
  S.cfg.styles = {};
  S.cfg.round = SPECIES[name]?.round ?? 0;
  species.apply(name);
  applyConfig(S.cfg, {}, view, cam, hemi, sun, parts);
  fillParts();
  S.frames = S.presets[S.currentPreset]();
  load(S.frames[S.cur]);
  speciesSel.value = name;
  charSummary();
  stackState.dirty = true;
  fx.invalidate();
  syncInputs();
  autoRender();
}

export const speciesSel = $("#species") as HTMLSelectElement;

/** The menu's group: the new characters have a body of their own (sculpted or built). */
export const speciesGroup = (n: string) =>
  SPECIES[n]?.body
    ? "New characters"
    : species.kindOf(n) === "human"
    ? "Humans"
    : "Animals";

// ── parts panel: show / color / size / round edges, per group or part ──
export const pgGroup = $("#pgGroup") as HTMLSelectElement;

export const pgPart = $("#pgPart") as HTMLSelectElement;

export const pVis = $("#pVis") as HTMLInputElement;

export const pCol = $("#pCol") as HTMLInputElement;

export const pScale = $("#pScale") as HTMLInputElement;

export const pRound = $("#pRound") as HTMLInputElement;

/** Style key being edited: one part id, or the group id. */
export const styleKey = () => pgPart.value || pgGroup.value;

export const groupParts = () =>
  parts.filter((m) => groupOf(m) === pgGroup.value);

/** Show the controls for the selected group / part. */
export function showStyle() {
  const k = styleKey();
  const s = S.cfg.styles[k] ?? {};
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
export function partSummary() {
  const n = new Set([...Object.keys(S.cfg.styles), ...Object.keys(S.cfg.parts)])
    .size;
  sum("partSum", n ? `${n} edited` : "none edited");
  ($("#pResetAll") as HTMLButtonElement).disabled = !n;
  const k = styleKey();
  ($("#pReset") as HTMLButtonElement).disabled = !(k in S.cfg.styles ||
    k in S.cfg.parts);
}

/** (Re)fill the part list of the selected group, e.g. after a species change. */
export function fillParts() {
  pgPart.replaceChildren(new Option("Whole group", ""));
  groupParts().forEach((m, i) =>
    pgPart.append(new Option(`${i + 1}. ${m.userData.role}`, m.userData.part))
  );
  showStyle();
}

export function setStyle(patch: Partial<PartStyle>) {
  const k = styleKey();
  S.cfg.styles[k] = { ...S.cfg.styles[k], ...patch };
  applyStyles(S.cfg, parts);
  partSummary();
  stackState.dirty = true;
  fx.invalidate();
  showFx(S.frames[S.cur]);
  autoRender();
}

export function bindParts() {
  for (const label of ["New characters", "Humans", "Animals"]) {
    const og = document.createElement("optgroup");
    og.label = label;
    species.names
      .filter((n) => speciesGroup(n) === label)
      .forEach((n) => og.append(new Option(n, n)));
    speciesSel.append(og);
  }

  speciesSel.onchange = () => setSpecies(speciesSel.value);

  PART_GROUPS.forEach(([id, label]) => pgGroup.append(new Option(label, id)));

  pScale.min = String(PART_STYLE.MIN_SCALE);

  pScale.max = String(PART_STYLE.MAX_SCALE);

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
    delete S.cfg.styles[k];
    delete S.cfg.parts[k];
    applyStyles(S.cfg, parts);
    stackState.dirty = true;
    showStyle();
    autoRender();
  };

  $("#pResetAll").onclick = () => {
    if (!confirm("Remove the color / size / round edits of every part?")) {
      return;
    }
    S.cfg.styles = {};
    S.cfg.parts = {};
    applyStyles(S.cfg, parts);
    stackState.dirty = true;
    showStyle();
    autoRender();
  };
}
