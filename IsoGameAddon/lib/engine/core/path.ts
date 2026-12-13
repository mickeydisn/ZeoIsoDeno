/**
 * Path and name helpers, pure (browser, worker and server).
 */

/** "a\\b/./../c/" -> "a/b/c": a relative path that cannot leave its root. */
export function cleanRel(path: unknown): string {
  return String(path ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

/** A file name without characters Windows or macOS refuse, at most 80 chars. */
export function safeFileName(name: string, fallback = "file"): string {
  return (name.replace(/[\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim() || fallback).slice(0, 80);
}

/** Sorts names like a file browser: "row2" before "row10", case ignored. */
export const naturalCompare = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** Error text for a status line. */
export const errorText = (error: unknown): string => (error as Error)?.message ?? String(error);
