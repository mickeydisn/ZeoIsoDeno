# Display speed, shaders, night

**Mission.** Make the night and effects beautiful in pixel art, and walking smooth.

**Results.** Stepped dithered fire light and night tints; building masks so walls block light; sun, cloud
and tree shadows from voxel models; wind grass, flowers, fireflies, mist, wet ground; settings in four tabs;
lamps and crystals placed one by one; camera and player glide; night colours prepared over frames; rules 2.3
times faster on a big town.

**Commits.** 0678af50f, e84c30a59, a4545c20d, 225a5ad7e, c3ec015f7, 5bba8091c, bd1fbc94c, 8a6efcb89,
a312ff956, 13c2d3156.

**Tools.** `deno task lights`. Speed trial scripts (walk, frame pacing, flicker, profile sum, rules bench)
were left in a session scratchpad, to be collected into `agent-tools/`.

**Open.** About 1 picture in 20 late on the age 7 save; tremble and lag at middle zoom with effects; pixel
edges flicker slightly when walking; phone, rain, snow not checked.

Lessons: `../behavior/rendering-and-speed.md`.
