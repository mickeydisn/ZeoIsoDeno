import type { FactoryMap } from "../../map/factory/factoryMap.ts";
import { Tile } from "../../map/object/tile.ts";
import { World } from "../../world/world.ts";
import { GraphTileNode } from "./graph.ts";

import { NodeMap } from "./nodeMap.ts";

export class CityNode extends GraphTileNode {
  x: number;
  y: number;

  static FromNodeGraph(nodeGraph: GraphTileNode) {
    return Object.assign(
      new CityNode(nodeGraph.world, nodeGraph.tile, nodeGraph.nodeMap.alpha),
      nodeGraph,
    );
  }
  static FromNodeMap(world: World, fm: FactoryMap, nodeMap: NodeMap) {
    return new CityNode(
      world,
      fm.getTile(nodeMap.x, nodeMap.y),
      nodeMap.alpha,
    );
  }

  constructor(world: World, tile: Tile, alphaPath: number) {
    super(world, tile, alphaPath);
    this.x = tile.x;
    this.y = tile.y;
  }
}
