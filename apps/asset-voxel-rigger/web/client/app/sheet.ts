/// <reference lib="dom" />
/** Voxel Rigger: the sprite sheet (preview, PNG, all animations). */
import {
  AZIMUTH_LABELS,
  AZIMUTHS,
  PRESET_GROUPS,
  SHEET,
} from "../../../../../libs/3d/character/constants.ts";
import { capture, loadRaw } from "../../../../../libs/3d/character/pose.ts";
import { renderSpriteSheet } from "../render/spriteSheet.ts";
import { ASSET_DIRECTORY_PATH } from "../../../../../libs/engine/config/paths.ts";
import {
  $,
  cam,
  fx,
  helpers,
  joints,
  lightTo,
  load,
  marks,
  NAMES,
  overlays,
  S,
  scene,
  showFx,
  stackState,
  stick,
  sum,
  sun,
} from "./stage.ts";
import { commitRig } from "./undo.ts";
import { tc, updMarks } from "./pose.ts";
import { applyPresetOverlays, syncOverlays } from "./animation.ts";
import { baker } from "./view.ts";

export function autoRender() {
  clearTimeout(S.autoT);
  S.autoT = setTimeout(() => {
    if (S.dragging) return;
    commitRig();
    renderSheet();
  }, 300);
}

export function startSheetAnim(sheet: HTMLCanvasElement) {
  cancelAnimationFrame(S.sheetAnim);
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
    S.sheetAnim = requestAnimationFrame(loop);
  };
  loop();
}

// ── sprite sheet ─────────────────────────────────────────────────
export const rZoom = $("#rZoom") as HTMLInputElement;

/** Render the current frames as an 8×4 sheet (stack slices or 3D view). */
export function renderFrames() {
  if (stackState.on) {
    const canvas = baker.renderSheet(AZIMUTHS, SHEET.TILE_W, SHEET.TILE_H);
    return { canvas, width: canvas.width, height: canvas.height };
  }
  return renderSpriteSheet({
    scene,
    joints,
    names: NAMES,
    frames: S.frames,
    load,
    helpers,
    marks,
    exportBackground: S.cfg.exportBackground,
    scale: +rZoom.value,
    lightTo,
    lightFrom: (c) => {
      c.remove(sun);
      c.remove(sun.target);
      lightTo(cam);
    },
  });
}

export function renderSheet() {
  tc.detach();
  const result = renderFrames();
  updMarks();
  fx.invalidate();
  showFx(S.frames[S.cur]);
  if (S.sel && !S.playing && !stackState.on) tc.attach(joints[S.sel]);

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
export const renderAllBtn = document.getElementById("renderAll") as
  | HTMLButtonElement
  | null;

export function bindSheet() {
  rZoom.value = String(SHEET.SCALE);

  $("#rZoomV").textContent = rZoom.value;

  sum("expSum", `zoom ${rZoom.value}×`);

  rZoom.oninput = () => {
    $("#rZoomV").textContent = rZoom.value;
    sum("expSum", `zoom ${rZoom.value}×`);
    autoRender();
  };

  $("#dlSheet").onclick = () => {
    const im = $("#sheet") as HTMLImageElement;
    if (!im.src) {
      $("#renderMsg").textContent = "No sheet yet: wait for the render.";
      return;
    }
    const a = document.createElement("a");
    a.href = im.src;
    a.download = `${S.cfg.species}-${S.currentPreset}.png`.toLowerCase()
      .replace(/\s+/g, "-");
    a.click();
  };

  if (renderAllBtn) {
    renderAllBtn.onclick = async () => {
      const n = Object.keys(S.presets).length;
      if (
        !confirm(
          `Render all ${n} animations and overwrite their sheets in ${ASSET_DIRECTORY_PATH}/perso-render/?`,
        )
      ) return;
      if (S.playing) $("#play").click();
      tc.detach();

      const animationEntries = Object.entries(S.presets);
      const originalFrames = S.frames;
      const originalPose = capture(joints, NAMES);
      const originalOverlays = { ...overlays };
      const originalFxCfg = structuredClone(S.cfg.fx);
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
            S.frames = createFrames();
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
        S.frames = originalFrames;
        stackState.dirty = true; // re-bake slices for the restored frames
        Object.assign(overlays, originalOverlays);
        Object.assign(S.cfg.fx.head, originalFxCfg.head);
        S.cfg.fx.speed.joints = originalFxCfg.speed.joints;
        helpers.visible = originalHelpersVisible;
        syncOverlays();
        loadRaw(joints, NAMES, originalPose);
        if (S.sel && !stackState.on) tc.attach(joints[S.sel]);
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
}
