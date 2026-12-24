/** Counts the tiles of the maps away from the page (some seconds). */
import { worldsFrom, type WorldsInput } from "./places.ts";

const scope = self as unknown as {
  onmessage: (e: MessageEvent<WorldsInput>) => void;
  postMessage: (worlds: unknown) => void;
};
scope.onmessage = (e: MessageEvent<WorldsInput>) => scope.postMessage(worldsFrom(e.data));
