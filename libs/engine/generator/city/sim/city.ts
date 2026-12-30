/**
 * Port of City (iso-game/map/generator/city/city.ts) and of the path drawing
 * actions of pathFactory.ts, on the simulator's map. Same steps, same order:
 *   1. `count` road steps: a crossing road if a node has the power for one,
 *      else a main road from an open end; then maybe a connecting road;
 *   2. `mainBuilding.count` buildings next to the road nodes.
 * Each road or building is one recorded step, with the tiles it changed.
 */
import type {
  CityPathParam,
  CityPathParamSection,
  CityPathParamSection_Building,
  CityPathParamSectionGrow,
} from "../params.ts";
import type { CitySectionKey } from "../fields.ts";
import { buildingPicker } from "./districts.ts";
import { CityNode } from "./graph.ts";
import { PathFactory } from "./path.ts";
import {
  type CityTile,
  type CityWorld,
  type Journal,
  newJournal,
  type TileAction,
} from "./world.ts";

// ---------- path drawing (pathFactory.ts) ----------

type XY = { x: number; y: number };

function drawSmoothLarge(list: XY[], p: CityPathParamSection): TileAction[] {
  const out: TileAction[] = [{
    func: "lvlAvgSquare",
    x: list[0].x,
    y: list[0].y,
    size: 14,
  }];
  for (const t of list) {
    out.push(
      { func: "clearItemSquare", x: t.x, y: t.y, size: 3 },
      // The game smooths around the first tile again for each tile.
      { func: "lvlAvgSquare", x: list[0].x, y: list[0].y, size: 14 },
      { func: "colorSquare", x: t.x, y: t.y, size: 3, color: p.color },
    );
  }
  return out;
}

function drawSmoothClose(list: XY[], p: CityPathParamSection): TileAction[] {
  return list.flatMap((t) => [
    { func: "lvlFlatSquare", x: t.x, y: t.y, size: 3 },
    { func: "lvlAvgSquare", x: t.x, y: t.y, size: 5 },
    { func: "colorSquare", x: t.x, y: t.y, size: 1, color: p.color2 },
  ]);
}

function drawEndPlatform(list: XY[], p: CityPathParamSection): TileAction[] {
  const e = list[list.length - 1];
  return [
    { func: "colorSquare", x: e.x, y: e.y, size: 5, color: p.color2 },
    { func: "lvlFlatSquare", x: e.x, y: e.y, size: 3 },
    { func: "setFriseSquare", x: e.x, y: e.y, size: 3 },
    { func: "lvlFAvgSquare", x: e.x, y: e.y, size: 5 },
  ];
}

const drawFrise = (list: XY[]): TileAction[] =>
  list.map((t) => ({
    func: "setFriseSquare",
    x: t.x,
    y: t.y,
    size: 3,
    isFrise: true,
  }));

export const actionDrawPathAndPlatform = (
  list: XY[],
  p: CityPathParamSection,
): TileAction[] => [
  ...drawSmoothLarge(list, p),
  ...drawSmoothClose(list, p),
  ...drawEndPlatform(list, p),
  ...drawFrise(list),
];

export const actionDrawPath = (
  list: XY[],
  p: CityPathParamSection,
): TileAction[] => [
  ...drawSmoothLarge(list, p),
  ...drawSmoothClose(list, p),
  ...drawFrise(list),
];

// ---------- recorded steps ----------

export type StepKind = "road" | "connect" | "building" | "none";

export interface CityStep {
  kind: StepKind;
  section: CitySectionKey;
  /** Road step (phase 1) or building number (phase 2). */
  loop: number;
  from: [number, number];
  to: [number, number];
  /** Path tiles as x, y pairs; null when no path was found. */
  path: number[] | null;
  building?: { id: number; type: string; tiles: number };
  /** The city centre moved to `to` (the game does this at random). */
  recentred?: boolean;
  journal: Journal;
}

export interface CityNodeInfo {
  x: number;
  y: number;
  power: number;
  links: number;
  createdAt: number;
}

export interface CityRun {
  steps: CityStep[];
  nodes: CityNodeInfo[];
  center: [number, number];
}

type EvalRoad = {
  eval: number;
  startNode: CityNode;
  endNode: CityNode;
  param: CityPathParamSection;
};

/** Radius in tiles beyond which a point scores 0 (hard-coded in the game's evalNode). */
export const CITY_RADIUS = 140;

export class SimCity {
  centerNode: CityNode;
  openNodes: CityNode[] = [];
  gridNodes: CityNode[] = [];
  buildingCount = 0;
  readonly steps: CityStep[] = [];
  private readonly pickBuilding: (x: number, y: number) => string;

  constructor(
    readonly world: CityWorld,
    x: number,
    y: number,
    readonly param: CityPathParam,
  ) {
    this.centerNode = new CityNode(world, world.getTile(x, y), 0);
    this.centerNode.createdAt = 0;
    this.pickBuilding = buildingPicker(param.mainBuilding.buildList, param.districts, x, y);
    this.gridNodes.push(this.centerNode);
    this.openNodes.push(this.centerNode);
  }

  /** Runs both phases, like the game's City constructor. */
  run(): CityRun {
    const { param } = this;
    for (let i = 0; i < param.count; i++) {
      const best = this.nextBestRoad();
      if (!best) {
        this.record({
          kind: "none",
          section: "mainRoad",
          loop: i,
          from: [-1, -1],
          to: [-1, -1],
          path: null,
        });
        continue;
      }
      const section: CitySectionKey = best.param === param.crossingRoad
        ? "crossingRoad"
        : "mainRoad";
      this.createNewRoad(
        best.startNode,
        best.endNode,
        best.param,
        "road",
        section,
        i,
      );
      best.endNode.propagatePowerAction(
        best.param.powerCost,
        best.param.powerIter,
        best.endNode,
      );

      const near = best.endNode.getNearConnectedNode(
        param.connectRoad.length,
        5,
      );
      if (near) {
        this.createNewRoad(
          best.endNode,
          CityNode.FromNodeGraph(near),
          param.connectRoad,
          "connect",
          "connectRoad",
          i,
        );
      }
    }
    for (let i = 0; i < param.mainBuilding.count; i++) {
      const best = this.nextBestBuilding();
      if (!best) {
        this.record({
          kind: "none",
          section: "mainBuilding",
          loop: i,
          from: [-1, -1],
          to: [-1, -1],
          path: null,
        });
        continue;
      }
      this.createNewBuilding(
        best.startNode,
        best.endNode,
        best.param as CityPathParamSection_Building,
        i,
      );
    }
    return {
      steps: this.steps,
      nodes: this.gridNodes.map((n) => ({
        x: n.x,
        y: n.y,
        power: n.powerAction,
        links: n.link.length,
        createdAt: n.createdAt,
      })),
      center: [this.centerNode.x, this.centerNode.y],
    };
  }

  private record(
    step: Omit<CityStep, "journal">,
    journal: Journal = newJournal(),
  ): CityStep {
    const full = { ...step, journal };
    this.steps.push(full);
    return full;
  }

  nextBestBuilding(): EvalRoad | null {
    const nodes = this.gridNodes.filter((n) =>
      n.link.length < 4 && n.childs.length > 0
    );
    return this.createBestRoadAgroundNodeList(nodes, this.param.mainBuilding);
  }

  nextBestRoad(): EvalRoad | null {
    const cross = this.gridNodes
      .filter((n) =>
        n.link.length < 3 && n.childs.length > 0 &&
        n.powerAction >= (this.param.crossingRoad.powerCondition | 0)
      )
      .filter((n) => {
        const near = [...new Set(n.getGraphNodeFrom(0))];
        return near.map((g) => g.node.link.length).reduce(
          (acc, v) => acc + v,
          0,
        ) <= 6;
      });
    if (cross.length > 0) {
      const best = this.createBestRoadAgroundNodeList(
        cross,
        this.param.crossingRoad,
      );
      if (best) return best;
    }
    this.openNodes = this.openNodes.filter((n) => n.link.length < 2);
    return this.createBestRoadAgroundNodeList(
      this.openNodes,
      this.param.mainRoad,
    );
  }

  createBestRoadAgroundNodeList(
    nodes: CityNode[],
    param: CityPathParamSectionGrow,
  ): EvalRoad | null {
    const list: EvalRoad[] = nodes.map((startNode) => {
      const newNode = startNode.getBestNearNode(param);
      if (newNode) {
        const endNode = CityNode.FromNodeGraph(newNode);
        return { eval: this.evalNode(endNode), startNode, endNode, param };
      }
      return { eval: 0, startNode, endNode: startNode, param };
    }).filter((e) => e.eval > 0).sort((a, b) => -a.eval + b.eval);
    return list.length < 1 ? null : list[0];
  }

  evalNode(node: CityNode): number {
    const centerDistance = this.centerNode.nodeMap.nodeDistance(node.nodeMap);
    const centerFactor = centerDistance > CITY_RADIUS
      ? 0
      : 1 - centerDistance / CITY_RADIUS;
    const minDistance = node.nodeMap.nodeMeanMinDisance(
      this.gridNodes.map((n) => n.nodeMap),
    );
    return centerFactor * minDistance;
  }

  private pathTiles(a: CityNode, b: CityNode): CityTile[] | null {
    const pf = new PathFactory(this.world);
    pf.axeCount = 4;
    return pf.createPath({ x: a.x, y: a.y }, { x: b.x, y: b.y });
  }

  createNewRoad(
    startNode: CityNode,
    newNode: CityNode,
    param: CityPathParamSection,
    kind: StepKind,
    section: CitySectionKey,
    loop: number,
  ): void {
    const journal = newJournal();
    this.world.journal = journal;
    startNode.addChild(newNode);
    newNode.addParent(startNode);
    newNode.createdAt = this.steps.length;
    this.gridNodes.push(newNode);
    this.openNodes.push(newNode);

    let recentred = false;
    if ((newNode.tile.rFlore * 1000) % 42 < 3) {
      this.centerNode = newNode;
      recentred = true;
    }
    const tiles = this.pathTiles(startNode, newNode);
    if (tiles) this.world.doActions(actionDrawPathAndPlatform(tiles, param));
    this.world.journal = null;
    this.record({
      kind,
      section,
      loop,
      from: [startNode.x, startNode.y],
      to: [newNode.x, newNode.y],
      path: tiles ? tiles.flatMap((t) => [t.x, t.y]) : null,
      ...(recentred ? { recentred } : {}),
    }, journal);
  }

  createNewBuilding(
    startNode: CityNode,
    newNode: CityNode,
    param: CityPathParamSection_Building,
    loop: number,
  ): void {
    const journal = newJournal();
    this.world.journal = journal;
    startNode.addChild(newNode);
    newNode.addParent(startNode);

    const type = this.pickBuilding(newNode.x, newNode.y);
    const id = this.buildingCount++;
    const covered = this.world.createBuilding(newNode.x, newNode.y, id, type);

    // Like the game: the path is drawn after the building, whose tiles it cannot cross.
    const tiles = this.pathTiles(startNode, newNode);
    if (tiles) this.world.doActions(actionDrawPath(tiles, param));
    this.world.journal = null;
    this.record({
      kind: "building",
      section: "mainBuilding",
      loop,
      from: [startNode.x, startNode.y],
      to: [newNode.x, newNode.y],
      path: tiles ? tiles.flatMap((t) => [t.x, t.y]) : null,
      building: { id, type, tiles: covered },
    }, journal);
  }
}
