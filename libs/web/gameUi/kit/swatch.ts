/// <reference lib="dom" />
/** A tile of ground drawn in pixels, in the colour of a path or of a paint. */
import { h } from "../../dom.ts";

const EDGE = "M8 0h4v1h2v1h2v1h2v1h2v4h-2v1h-2v1h-2v1h-8v-1h-2v-1h-2v-1h-2v-4h2v-1h2v-1h2v-1h2z";
const TOP = "M8 1h4v1h2v1h2v1h2v2h-2v1h-2v1h-2v1h-4v-1h-2v-1h-2v-1h-2v-2h2v-1h2v-1h2z";

export const swatch = (color: string): HTMLElement =>
  h("span", { class: "ui-px", innerHTML: `<svg viewBox="0 0 20 11" aria-hidden="true" style="display:block;width:calc(40 * var(--u));height:calc(22 * var(--u))"><path fill="var(--line)" d="${EDGE}"/><path fill="${color}" d="${TOP}"/></svg>` });
