/**
 * Edits applied to a BuildingConfig, in place. The UI calls these and then
 * re-renders; none of them touch the DOM.
 */
import type { BuildingConfig } from "../types.ts";
import { labelsOfLayer, layerOf, tileLayer } from "./model.ts";
import { createTile } from "./tileFactory.ts";

// ---- phases ----

export function addGrowPhase(cfg: BuildingConfig): void {
  cfg.phases.push({ kind: "grow", count: 10, target: "", bias: "radial", targetFirst: false });
}

export function addClosePhase(cfg: BuildingConfig): void {
  cfg.phases.push({ kind: "close", maxSteps: 200, select: "nearestToNull" });
}

export function removePhase(cfg: BuildingConfig, index: number): void {
  cfg.phases.splice(index, 1);
}

/** Moves a phase up (-1) or down (+1). */
export function movePhase(cfg: BuildingConfig, index: number, delta: -1 | 1): void {
  const to = index + delta;
  if (to < 0 || to >= cfg.phases.length) return;
  const [p] = cfg.phases.splice(index, 1);
  cfg.phases.splice(to, 0, p);
}

// ---- edges ----

export function addEdge(cfg: BuildingConfig, layer: string, type: string): void {
  const t = type.trim();
  if (t) cfg.edgeFactor[`${layer}_${t}`] = 1;
}

/** Removes an edge label, its links, and clears it from tile faces. */
export function deleteEdge(cfg: BuildingConfig, label: string): void {
  delete cfg.edgeFactor[label];
  delete cfg.faceLinkWeight[label];
  const keep = (p: Link) => !p.includes(label);
  cfg.faceLinks = cfg.faceLinks.filter(keep);
  if (cfg.disabledFaceLinks) cfg.disabledFaceLinks = cfg.disabledFaceLinks.filter(keep);
  cfg.listFaceKey.forEach((t) => (t.face = t.face.map((x) => (x === label ? null : x))));
}

// ---- layers ----

export function deleteLayer(cfg: BuildingConfig, layer: string): void {
  for (const map of [cfg.edgeFactor, cfg.faceLinkWeight]) {
    Object.keys(map).forEach((l) => {
      if (layerOf(l) === layer) delete map[l];
    });
  }
  const keep = (p: Link) => !p.some((l) => layerOf(l) === layer);
  cfg.faceLinks = cfg.faceLinks.filter(keep);
  if (cfg.disabledFaceLinks) cfg.disabledFaceLinks = cfg.disabledFaceLinks.filter(keep);
  cfg.listFaceKey = cfg.listFaceKey.filter((t) => tileLayer(t) !== layer);
  delete cfg.layerColor[layer];
}

// ---- links ----

/** A link in `faceLinks` (on) or in `disabledFaceLinks` (off). */
export interface LinkRef {
  off: boolean;
  index: number;
}

export type Link = [string, string];

export function linkList(cfg: BuildingConfig, off: boolean): Link[] {
  if (!off) return cfg.faceLinks;
  return (cfg.disabledFaceLinks ??= []);
}

export function getLink(cfg: BuildingConfig, ref: LinkRef): Link | undefined {
  return linkList(cfg, ref.off)[ref.index];
}

/** Every link with its ref, active ones first. */
export function allLinks(cfg: BuildingConfig): { ref: LinkRef; link: Link }[] {
  const on = cfg.faceLinks.map((link, index) => ({ ref: { off: false, index }, link }));
  const off = (cfg.disabledFaceLinks ?? []).map((link, index) => ({ ref: { off: true, index }, link }));
  return [...on, ...off];
}

const sameLink = ([a, b]: Link, [c, d]: Link) => (a === c && b === d) || (a === d && b === c);

/** Ref of the link joining a and b (either list), or null. */
export function findLink(cfg: BuildingConfig, a: string, b: string): LinkRef | null {
  return allLinks(cfg).find((x) => sameLink(x.link, [a, b]))?.ref ?? null;
}

/** Adds an active link a <-> b unless it exists. Returns its ref. */
export function addLink(cfg: BuildingConfig, a: string, b: string): LinkRef {
  const existing = findLink(cfg, a, b);
  if (existing) return existing;
  cfg.faceLinks.push([a, b]);
  return { off: false, index: cfg.faceLinks.length - 1 };
}

export function addInnerLink(cfg: BuildingConfig, layer: string): void {
  const first = labelsOfLayer(cfg, layer)[0];
  cfg.faceLinks.push([first, first]);
}

export function setLinkEnd(cfg: BuildingConfig, ref: LinkRef, end: 0 | 1, label: string): void {
  const link = getLink(cfg, ref);
  if (link) link[end] = label;
}

export function deleteLink(cfg: BuildingConfig, ref: LinkRef): void {
  linkList(cfg, ref.off).splice(ref.index, 1);
  if (cfg.disabledFaceLinks?.length === 0) delete cfg.disabledFaceLinks;
}

/** Moves a link between the active and disabled lists. Returns its new ref. */
export function setLinkEnabled(cfg: BuildingConfig, ref: LinkRef, enabled: boolean): LinkRef {
  if (ref.off === !enabled) return ref;
  const [link] = linkList(cfg, ref.off).splice(ref.index, 1);
  const to = linkList(cfg, !enabled);
  to.push(link);
  const moved = { off: !enabled, index: to.length - 1 };
  if (cfg.disabledFaceLinks?.length === 0) delete cfg.disabledFaceLinks;
  return moved;
}

// ---- tiles ----

export function addTile(cfg: BuildingConfig, layer: string): void {
  const first = labelsOfLayer(cfg, layer)[0];
  cfg.listFaceKey.push(
    createTile([first, first, first, first], {
      isFrise: layer !== "F",
      color: "#aaa",
      layer,
    }),
  );
}

export function deleteTile(cfg: BuildingConfig, index: number): void {
  cfg.listFaceKey.splice(index, 1);
}

export function setTileEdge(
  cfg: BuildingConfig,
  index: number,
  side: number,
  label: string | null,
): void {
  cfg.listFaceKey[index].face[side] = label;
}

export function setTileEmpty(cfg: BuildingConfig, index: number, empty: boolean): void {
  const t = cfg.listFaceKey[index];
  if (empty) t.empty = true;
  else delete t.empty;
}
