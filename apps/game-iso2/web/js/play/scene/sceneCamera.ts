/** The camera of the iso scene as the play controller asks it. */
import type { Pinned, LandPlace, SceneCamera } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { TILE_UP } from "../hand/aim.ts";
import { boxOf } from "../hand/marks.ts";
import type { SceneIsoParts } from "./sceneIso.ts";

function pinnedTo(parts: SceneIsoParts): Pinned {
  const inWindow = (p: LandPlace): LandPlace => {
    const { left, top } = parts.box();
    return { x: left + p.x, y: top + p.y, zoom: p.zoom };
  };
  const camera = () => parts.view.place ?? { x: 0, y: 0, zoom: 1, turn: 0 };
  return {
    camera: () => inWindow(camera()),
    // while the view turns the two do not compare
    picture: () => {
      const { drawn } = parts.view, now = camera();
      return inWindow(drawn?.turn === now.turn ? drawn : now);
    },
    onPicture: () => {},
  };
}

/** `pick` answers what is under the mouse; `stay` keeps the camera on a place asked for. */
export function sceneCamera(parts: SceneIsoParts, pick: SceneCamera["pick"], stay: (seconds: number) => void): SceneCamera {
  return {
    box: () => parts.box(),
    pick,
    screenOf: (at, up = 0) => {
      const p = parts.view.screenOf(at.x, at.y, up * TILE_UP);
      return { x: p.sx, y: p.sy, behind: false };
    },
    bodyOf: (p) => {
      const at = parts.view.centreOf?.(`bld-${p.id}`);
      if (!at) return null;
      // smaller with the zoom and on a small building: the icon stays inside the picture
      const { w, h } = boxOf(p.cells), size = Math.round(Math.max(16, Math.min(34, (w + h) * 13 * parts.view.camera.view.zoom)));
      return { x: at.sx, y: at.sy, size, behind: false };
    },
    pinned: pinnedTo(parts),
    lookAt: (at, seconds = 2) => {
      parts.view.camera.lookAt(at.x, at.y, parts.land.levelAt(Math.floor(at.x), Math.floor(at.y)));
      stay(seconds);
    },
    open: () => {}, // the worker already makes what hides the player half transparent
  };
}
