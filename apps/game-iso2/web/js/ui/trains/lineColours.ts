/** The colours of the lines, the same in the window of the trains and on the map. */

/** By `MonoLine.colour`. */
export const LINE_CSS = ["#4aa8d8", "#8fd05a", "#b56fd0", "#f2d15a", "#f08a4a", "#e8689a", "#4ecdb4", "#d9d9df"];
export const NO_LINE_CSS = "#8a8a90";

/** The number of a train's name, else its first letter. */
export const trainLabel = (t: { name: string }): string => /\d+/.exec(t.name)?.[0] ?? t.name.slice(0, 1).toUpperCase();
