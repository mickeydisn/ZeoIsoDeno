/** What the game page asks the server, and the file of dist-player/data/ that answers it. */
export const DATA_FILES: Record<string, string> = {
  "/game-rules/api/state": "rules.json",
  "/game-3d/api/sounds": "sounds.json",
  "/generator-map/api/state": "world.json",
  "/game-world3d/api/state": "render.json",
  "/asset-voxel-env/api/state": "plants.json",
  "/building-config/api/state": "buildings.json",
  "/generator-city/api/state": "towns.json",
};
