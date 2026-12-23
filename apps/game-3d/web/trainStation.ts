/**
 * A small station beside the track, drawn by the train kit (trainLine.ts): the platform, the shed,
 * the water crane and the goods. The track runs along z and the platform is towards +x.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { station } from "@iso-engine/generator/voxelBuilding/kits/trainLine.ts";
import { pool } from "./trainLights.ts";
import { kitGeometry, kitMesh } from "./trainMesh.ts";

export function stationModel(): THREE.Group {
  const g = new THREE.Group(), lamp = pool(0.7, 0.42, 0.9, 0.9), window = pool(1.0, -0.55, 0.75, 0.85);
  lamp.position.y = 0.2;
  window.position.y = 0.19;
  g.add(kitMesh(kitGeometry("station", station)), lamp, window);
  return g;
}
