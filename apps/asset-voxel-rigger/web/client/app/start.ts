/// <reference lib="dom" />
/** Voxel Rigger: first frame: loads the settings and binds every panel. */
import { bindUndo } from "./undo.ts";
import { CAMERA } from "../../../../../libs/3d/character/constants.ts";
import { buildPresets } from "../../../../../libs/3d/character/presets.ts";
import { SPECIES } from "../../../../../libs/3d/character/species.ts";
import { applyConfig, loadAppearance } from "../config.ts";
import {
  bindStage,
  cam,
  hemi,
  joints,
  NAMES,
  orbit,
  parts,
  S,
  species,
  sun,
  target,
  view,
} from "./stage.ts";
import { bindPose, select, setFrame } from "./pose.ts";
import {
  bindAnimation,
  charSummary,
  markPreset,
  syncOverlays,
} from "./animation.ts";
import { FigurePanel } from "../figures/panel.ts";
import { speciesId } from "../figures/items.ts";
import { bindView, setAng } from "./view.ts";
import { bindParts, fillParts, setSpecies, speciesGroup, speciesSel } from "./parts.ts";
import { bindConfigPanel, dumpToPanel } from "./configPanel.ts";
import { autoRender, bindSheet } from "./sheet.ts";
import { bindLoop, resize, tick } from "./loop.ts";

// ── boot ─────────────────────────────────────────────────────────
export async function boot() {
  S.cfg = await loadAppearance();
  species.apply(S.cfg.species);
  S.cfg.round ??= SPECIES[S.cfg.species]?.round ?? 0;
  applyConfig(S.cfg, S.cfg, view, cam, hemi, sun, parts);
  fillParts();

  // every preset gets a free tail / ear sway on top of its poses
  S.presets = Object.fromEntries(
    Object.entries(buildPresets(joints, NAMES)).map((
      [k, make],
    ) => [k, () => species.decorate(make())]),
  ) as ReturnType<typeof buildPresets>;
  S.frames = S.presets.Walk();
  markPreset("Walk");
  speciesSel.value = S.cfg.species;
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

bindStage();
bindPose();
bindAnimation();
bindView();
bindParts();
bindConfigPanel();
bindSheet();
bindLoop();
bindUndo();
await boot();

const figures = new FigurePanel({
  species: species.names.map((name) => ({ name, group: speciesGroup(name) })),
  rendered: S.cfg.species,
  setSpecies,
});
speciesSel.addEventListener("change", () => figures.mark(speciesId(speciesSel.value)));
await figures.start();
