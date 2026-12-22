/// <reference lib="dom" />
/** Voxel Rigger: undo / redo of the poses and the character (one step per burst of edits). */
import { SnapshotHistory } from "../../../../../libs/web/history.ts";
import { mountUndo } from "../../../../../libs/web/undoButtons.ts";
import { applyConfig } from "../config.ts";
import { type RigState, restoreLook, rigState } from "../rigHistory.ts";
import { $, cam, hemi, load, parts, S, species, stackState, sun, view } from "./stage.ts";
import { syncInputs } from "./pose.ts";
import { markPreset } from "./animation.ts";
import { fillParts, speciesSel } from "./parts.ts";
import { autoRender } from "./sheet.ts";

let history: SnapshotHistory<RigState> | null = null;
let refresh = () => {};

const current = () => rigState(S.cfg, S.currentPreset, S.frames);

/** Records the edits made since the last call. */
export function commitRig(): void {
  if (history) history.commit(current());
  else history = new SnapshotHistory(current());
  refresh();
}

function step(way: "undo" | "redo"): void {
  // An edit still waiting for its sheet is a step of its own.
  commitRig();
  const state = history![way]();
  if (!state) return;
  const changed = state.species !== S.cfg.species;
  if (changed) species.apply(state.species);
  restoreLook(S.cfg, state);
  applyConfig(S.cfg, {}, view, cam, hemi, sun, parts);
  S.frames = state.frames;
  markPreset(state.preset);
  speciesSel.value = state.species;
  fillParts();
  load(S.frames[S.cur]);
  syncInputs();
  stackState.dirty = true;
  autoRender();
}

export function bindUndo(): void {
  refresh = mountUndo({
    before: $("#status"),
    undo: () => step("undo"),
    redo: () => step("redo"),
    canUndo: () => !!history?.canUndo,
    canRedo: () => !!history?.canRedo,
  });
}
