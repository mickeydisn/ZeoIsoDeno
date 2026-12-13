export interface PhaseStats {
  index: number;
  kind: "grow" | "close";
  placed: number;
  /** Steps run (failed ones included). */
  steps: number;
  errors: number;
  /** Close phase: repairs (tiles removed around a stuck cell, then refilled). */
  repairs?: number;
  /** count (grow) or maxSteps (close). */
  limit: number;
  /** Close phase used every step and cells are still open. */
  stoppedAtMax?: boolean;
}
