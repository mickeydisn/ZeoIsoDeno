/// <reference lib="dom" />
/** Voxel Rigger: the raw JSON of the settings. */
import { SPECIES } from "../../../../../libs/3d/character/species.ts";
import { applyConfig, dumpConfig } from "../config.ts";
import { $, cam, hemi, parts, S, stackState, sun, view } from "./stage.ts";
import { syncOverlays } from "./animation.ts";
import { fillParts, setSpecies } from "./parts.ts";
import { autoRender } from "./sheet.ts";

// ── config panel ─────────────────────────────────────────────────
export const dumpToPanel =
  () => (($("#cfg") as HTMLTextAreaElement).value = dumpConfig(
    S.cfg,
    cam,
    hemi,
    sun,
    parts,
  ));

export function bindConfigPanel() {
  $("#cfgApply").onclick = () => {
    try {
      const raw = JSON.parse(($("#cfg") as HTMLTextAreaElement).value);
      if (
        raw.species && raw.species !== S.cfg.species && raw.species in SPECIES
      ) {
        // A new species brings its own palette: drop the dumped palette / parts
        // of the previous species, which would paint over it.
        setSpecies(raw.species);
        delete raw.palette;
        delete raw.parts;
        delete raw.styles;
        delete raw.round;
      }
      applyConfig(S.cfg, raw, view, cam, hemi, sun, parts);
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
}
