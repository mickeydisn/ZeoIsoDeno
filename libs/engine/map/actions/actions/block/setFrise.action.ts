import { defineAction } from "../../utils/types.ts";
import { withShape } from "../../utils/withShape.ts";
import { BaseTileActionConfig } from "../../utils/types.ts";

// ---------------------
// Config
// ---------------------

export type SetFriseConfig = BaseTileActionConfig & {
  isFrise?: boolean;
};

// ---------------------
// Single-tile action
// ---------------------

export const setFrise = defineAction<"setFrise", SetFriseConfig>(
  "setFrise",
  (conf, ctx) => {
    const tile = ctx.map.getTile(conf.x, conf.y);
    tile.isFrise = conf.isFrise ?? false;
  },
  {
    label: "Toggle-Frise",
    fields: [
      { key: "isFrise", type: "boolean", label: "Frise", default: true },
    ],
  },
);

// ---------------------
// Square variant (auto-generated)
// ---------------------

export const setFriseSquare = withShape(setFrise, "setFriseSquare");
