/** Which issues of the analyzer the page shows. Pure. */

interface Shown {
  severity: "error" | "warning" | "info";
  refs: string[];
  causedBy?: string[];
}

/**
 * Errors always, so that a broken tree is never missed, and what follows from them; warnings, info and what
 * follows from those only when `warnings` is on.
 */
export function shownIssues<T extends Shown>(issues: T[], warnings: boolean): T[] {
  if (warnings) return issues;
  const broken = new Set(issues.filter((i) => i.severity === "error").flatMap((i) => i.refs));
  return issues.filter((i) => i.severity === "error" || i.causedBy?.some((c) => broken.has(c)));
}

/** The warnings the toggle counts: the roots, as the tree check says them. */
export const warningCount = (issues: Shown[]): number => issues.filter((i) => i.severity === "warning" && !i.causedBy).length;

/** What "Problems only" says when it has nothing to draw. */
export const noProblemText = (warnings: boolean, count: number): string =>
  warnings || !count ? "No problems in the tree." : `No errors. Turn on Warnings to see ${count} warning${count === 1 ? "" : "s"}.`;
