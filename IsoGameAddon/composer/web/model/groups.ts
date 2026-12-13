/**
 * Group edits. Pure (no DOM): each returns true when the state changed, and
 * throws an EditError (shown in the status line) for an edit that cannot be
 * done: GroupNameError for a name that cannot be used, LayoutError for a row
 * whose layout differs from its target group's.
 */
import { BAD_NAME_CHARS, NOT_USED } from "../constants.ts";
import type { ComposerState } from "../types.ts";
import { notUsed } from "./config.ts";
import { groupLayout, layoutLabel, layoutOf } from "./layout.ts";

export class EditError extends Error {}
export class GroupNameError extends EditError {}
export class LayoutError extends EditError {}

const NAME_RULE = `Use a new name, not ${NOT_USED}, and no / \\ : * ? " < > |.`;

function checkNewName(state: ComposerState, name: string): void {
  if (name === NOT_USED || BAD_NAME_CHARS.test(name) || state.groups.some((g) => g.name === name)) {
    throw new GroupNameError(NAME_RULE);
  }
}

export function addGroup(state: ComposerState, name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  checkNewName(state, trimmed);
  state.groups.push({ name: trimmed, rows: [] });
  return true;
}

/** Deletes a group; its rows go back to NOT_USED. */
export function deleteGroup(state: ComposerState, name: string): boolean {
  if (name === NOT_USED) return false;
  const group = state.groups.find((g) => g.name === name);
  if (!group) return false;
  notUsed(state).rows.push(...group.rows);
  state.groups = state.groups.filter((g) => g !== group);
  if (state.activeGroup === name) state.activeGroup = NOT_USED;
  return true;
}

export function renameGroup(state: ComposerState, oldName: string, newName: string): boolean {
  const trimmed = newName.trim();
  if (!trimmed || trimmed === oldName) return false;
  if (oldName === NOT_USED) throw new GroupNameError(`${NOT_USED} cannot be renamed.`);
  checkNewName(state, trimmed);
  const group = state.groups.find((g) => g.name === oldName);
  if (!group) return false;
  group.name = trimmed;
  if (state.activeGroup === oldName) state.activeGroup = trimmed;
  return true;
}

/**
 * Moves a row into group `toName`, at `insertAt` (end when omitted).
 * `insertAt` counts the target rows without the moving one. A group exports
 * one sheet, so its rows share a layout (NOT_USED takes any): LayoutError.
 */
export function moveRow(
  state: ComposerState,
  file: string,
  index: number,
  toName: string,
  insertAt?: number,
): boolean {
  const isRow = (r: { file: string; index: number }) => r.file === file && r.index === index;
  const from = state.groups.find((g) => g.rows.some(isRow));
  const to = state.groups.find((g) => g.name === toName);
  if (!from || !to) return false;
  const layout = layoutOf(state, file);
  const target = from === to ? layout : groupLayout(state, toName);
  if (to.name !== NOT_USED && target && target !== layout) {
    throw new LayoutError(
      `${file} is "${layoutLabel(layout)}", ${toName} is "${layoutLabel(target)}": a group holds one layout.`,
    );
  }
  const fromIndex = from.rows.findIndex(isRow);
  if (from === to && (insertAt === undefined ? fromIndex === from.rows.length - 1 : insertAt === fromIndex)) {
    return false;
  }
  const [item] = from.rows.splice(fromIndex, 1);
  const at = Math.max(0, Math.min(to.rows.length, insertAt ?? to.rows.length));
  to.rows.splice(at, 0, item);
  return true;
}

/** Moves group `name` before (or after) group `target`. NOT_USED stays first. */
export function reorderGroup(state: ComposerState, name: string, target: string, after: boolean): boolean {
  if (name === NOT_USED || name === target) return false;
  const moving = state.groups.find((g) => g.name === name);
  if (!moving) return false;
  const rest = state.groups.filter((g) => g.name !== name && g.name !== NOT_USED);
  let at = rest.findIndex((g) => g.name === target);
  if (target === NOT_USED) at = 0;
  else if (at < 0) at = rest.length;
  else if (after) at += 1;
  rest.splice(at, 0, moving);
  state.groups = [notUsed(state), ...rest];
  return true;
}

/** Selects the group shown on the stage. */
export function showGroup(state: ComposerState, name: string): boolean {
  if (state.activeGroup === name || !state.groups.some((g) => g.name === name)) return false;
  state.activeGroup = name;
  return true;
}
