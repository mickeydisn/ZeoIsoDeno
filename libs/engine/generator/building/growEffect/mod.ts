/**
 * The effect of a building that grows, or loses a part: a small building scene. It knows tiles and time only, nothing of
 * the game. Pure but for the two calls that draw. The same input gives the same picture.
 *
 *   // a step: the tiles before and after, from layoutOf (generator/building/grow/layout.ts)
 *   const plan = planGrowth({ from: before, to: after, seed: 7 });      // a removal: `to` has fewer tiles, or none
 *   // each frame, `t` seconds after the start, until plan.seconds:
 *   for (const tile of plan.still) drawAsUsual(tile);                    // what does not change
 *   const pieces = growFrame(plan, t);                                   // what changes, with dust, chips, scaffolding
 *   earthTiles(plan, t)                                                  // the open ground laid so far, for who paints it
 *   // the pieces and the still tiles share one order: the largest x + y first (`depthOf`)
 *
 *   growBeats(plan)                                                      // when each beat falls: for the sounds
 *
 *   // before it: the marked ground, the piles and the scaffolding, `progress` 0..1
 *   const pieces = waitFrame({ coming: newTiles(before, after), standing: before, seed: 7, progress: 0.4, piles: [{ material: "wood", share: 1 }] });
 *
 *   // to draw on a 2D canvas: everything at once, or only the shapes when pictures are drawn elsewhere
 *   drawFrame(ctx, pieces, { zoom, at: (x, y) => [sx, sy], picture: (ctx, p, sx, sy) => { ... } });
 *   drawShape(ctx, piece, sx, sy, zoom);
 */
export type { GrowContext, GrowMaterial, GrowPicture, GrowPiece, GrowPlan, GrowPuff, GrowScene, GrowShape, GrowTurn, GrowView, GrowWait } from "./types.ts";
export { earthTiles, growBeats, growFrame, newTiles, planGrowth, puffAt } from "./frames.ts";
export { waitFrame } from "./wait.ts";
export { depthOf, drawFrame, drawShape } from "./draw.ts";
export { materialOf, SMOKE } from "./look.ts";
