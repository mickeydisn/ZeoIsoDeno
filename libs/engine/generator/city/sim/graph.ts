/**
 * Port of NodeMap, GraphTileNode and CityNode (iso-game/map/generator/city/)
 * on the simulator's map. The logic and the order of every sort are the
 * game's; array lookups became sets where the result is the same.
 */
import type { CityPathParamSectionGrow } from "../conf.ts";
import { PathFactory } from "./path.ts";
import type { CityTile, PathWorld } from "./world.ts";

export class NodeMap {
  x: number;
  y: number;
  alpha: number;

  constructor(x: number, y: number, alpha: number) {
    this.x = Math.round(x);
    this.y = Math.round(y);
    this.alpha = alpha;
  }

  nodeDistance(node: NodeMap): number {
    const x = Math.abs(this.x - node.x);
    const y = Math.abs(this.y - node.y);
    return Math.sqrt(x * x + y * y);
  }

  nodesDistance(nodes: NodeMap[]): [number, NodeMap][] {
    return nodes.map((n): [number, NodeMap] => [this.nodeDistance(n), n]).sort((
      a,
      b,
    ) => a[0] - b[0]);
  }

  nodeMeanMinDisance(nodes: NodeMap[]): number {
    const d = this.nodesDistance(nodes);
    const count = Math.min(d.length, 3);
    let sum = 0;
    for (let i = 0; i < count; i++) sum += d[i][0];
    return sum / count;
  }

  getNodesAround(radius: number, step: number): NodeMap[] {
    const alpha = (2 * Math.PI) / step;
    const arr: NodeMap[] = [];
    for (let i = 0; i < step; i++) {
      const a = alpha * i + this.alpha;
      arr.push(
        new NodeMap(
          Math.round(this.x + radius * Math.cos(a)),
          Math.round(this.y + radius * Math.sin(a)),
          a,
        ),
      );
    }
    return arr;
  }
}

export type GraphNodeDepth = {
  node: GraphTileNode;
  depth: number;
  parent?: GraphNodeDepth;
  distance: number;
};

export class GraphTileNode {
  world: PathWorld;
  tile: CityTile;
  nodeMap: NodeMap;
  parents: GraphTileNode[];
  childs: GraphTileNode[];
  isEnd: boolean;
  powerAction: number;

  constructor(world: PathWorld, tile: CityTile, alphaPath: number) {
    this.world = world;
    this.tile = tile;
    this.nodeMap = new NodeMap(tile.x, tile.y, alphaPath);
    this.parents = [];
    this.childs = [];
    this.isEnd = false;
    this.powerAction = 0;
  }

  addParent(node: GraphTileNode): void {
    if (!this.parents.includes(node)) this.parents.push(node);
  }
  addChild(node: GraphTileNode): void {
    if (!this.childs.includes(node)) this.childs.push(node);
  }
  get link(): GraphTileNode[] {
    return [...this.parents, ...this.childs];
  }

  getGraphNodeFrom(pIterMax = 5): GraphNodeDepth[] {
    const startNode: GraphNodeDepth = { depth: 0, node: this, distance: 0 };
    const openNode: GraphNodeDepth[] = [startNode];
    const allNode: GraphNodeDepth[] = [startNode];
    const seen = new Set<GraphTileNode>([this]);
    let current = openNode.shift();
    while (current) {
      const pIter = current.depth + 1;
      for (const bro of [...current.node.parents, ...current.node.childs]) {
        if (seen.has(bro)) continue;
        seen.add(bro);
        const distance = this.nodeMap.nodeDistance(bro.nodeMap);
        allNode.push({ depth: pIter, node: bro, parent: current, distance });
        if (pIter < pIterMax) {
          openNode.push({ depth: pIter, node: bro, parent: current, distance });
        }
      }
      current = openNode.shift();
    }
    return allNode.sort((a, b) =>
      a.depth - b.depth ? a.depth - b.depth : a.distance - b.distance
    );
  }

  graphNodeDistance(nodeGraph: GraphNodeDepth[]): GraphNodeDepth[] {
    return nodeGraph
      .map((nG) => ({
        ...nG,
        distance: this.nodeMap.nodeDistance(nG.node.nodeMap),
      }))
      .sort((a, b) => a.distance - b.distance);
  }

  _isValideNearNode(node: GraphTileNode): boolean {
    const tile = node.tile;
    return !tile.isFrise && !tile.isBlock && !tile.building;
  }

  getNodesAround(radius: number, step: number): GraphTileNode[] {
    return this.nodeMap.getNodesAround(radius, step).map((n) => {
      const g = new GraphTileNode(
        this.world,
        this.world.getTile(n.x, n.y),
        n.alpha,
      );
      g.parents.push(this);
      return g;
    });
  }

  getNearConnectedNode(
    crossDist: number,
    depthMin: number,
  ): GraphTileNode | null {
    const near = this.graphNodeDistance(this.getGraphNodeFrom(40))
      .filter((nG) => nG.depth >= depthMin && nG.distance <= crossDist);
    return near.length
      ? near.sort((a, b) => a.distance - b.distance)[0].node
      : null;
  }

  getBestNearNode(config: CityPathParamSectionGrow): GraphTileNode | null {
    const ITER_LIMIT = 40;
    const CROSS_ITER_MIN = 40;
    const nodeGraph = this.getGraphNodeFrom(ITER_LIMIT);

    if (config.crossDist) {
      const cross = this.graphNodeDistance(nodeGraph)
        .filter((nG) =>
          nG.depth >= CROSS_ITER_MIN && nG.distance <= config.crossDist
        );
      if (cross.length) {
        return cross.sort((a, b) => a.distance - b.distance)[0].node;
      }
    }

    const valid = this.getNodesAround(config.length, config.alphaStep).filter((
      n,
    ) => this._isValideNearNode(n));
    if (valid.length == 0) return null;

    const info = valid.map((n) => {
      const d = n.graphNodeDistance(nodeGraph);
      return {
        node: n,
        minDist: d[0].distance,
        avgNearDist: d.filter((nG) => nG.depth <= config.fareDepthLimit).reduce(
          (acc, a) => acc + a.distance,
          0,
        ),
        avgFareDist: d.filter((nG) => nG.depth > config.fareDepthLimit).reduce(
          (acc, a) => acc + a.distance,
          0,
        ),
      };
    });

    const filterA = info.filter((i) => i.minDist > config.minDist);
    if (filterA.length == 0) return null;

    const filterB = filterA
      .sort((a, b) => b.avgNearDist - a.avgNearDist)
      .slice(0, Math.min(filterA.length, config.fareKeep));

    const filterC = config.extend
      ? filterB.sort((a, b) =>
        (b.avgFareDist - a.avgFareDist) || b.avgNearDist - a.avgNearDist
      )
      : filterB.sort((a, b) =>
        (a.avgFareDist - b.avgFareDist) || b.avgNearDist - a.avgNearDist
      );

    let best = filterC.shift();
    while (best) {
      const tiles = new PathFactory(this.world).createPath(
        { x: this.tile.x, y: this.tile.y },
        { x: best.node.tile.x, y: best.node.tile.y },
      );
      if (!tiles || tiles.length == 0) return null;
      if (tiles.length < config.length + 10) return best.node;
      best = filterC.shift();
    }
    return null;
  }

  propagatePowerAction(
    value: number,
    pIter: number,
    parentNode: GraphTileNode,
  ): void {
    this.powerAction += value;
    if (pIter == 0) return;
    for (const next of this.link) {
      if (next != parentNode) next.propagatePowerAction(value, pIter - 1, this);
    }
  }
}

export class CityNode extends GraphTileNode {
  x: number;
  y: number;
  /** Step that added the node to the city (simulator only). */
  createdAt = -1;

  /** Like the game: a new object that shares the source's parents and childs arrays. */
  static FromNodeGraph(nodeGraph: GraphTileNode): CityNode {
    return Object.assign(
      new CityNode(nodeGraph.world, nodeGraph.tile, nodeGraph.nodeMap.alpha),
      nodeGraph,
    );
  }

  constructor(world: PathWorld, tile: CityTile, alphaPath: number) {
    super(world, tile, alphaPath);
    this.x = tile.x;
    this.y = tile.y;
  }
}
