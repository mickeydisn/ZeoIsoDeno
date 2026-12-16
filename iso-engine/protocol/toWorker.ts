/**
 * Every message the web app sends to the worker.
 *
 * The types come from the game handler list (`handlers/handlers.ts`), so a
 * new game handler is a new message here with no extra step. The import is
 * type-only: `msgToWorker` brings no worker code into the page.
 *
 *   gameWorker.postMessage(msgToWorker.setActiveTool({ toolId: "smooth" }));
 */
import type { TGameIncomingMessages } from "../handlers/handlers.ts";

/** Union of every screen → worker message. */
export type ToWorkerMsg = TGameIncomingMessages;
export type ToWorkerName = ToWorkerMsg["action"];
export type ToWorkerMsgOf<A extends ToWorkerName> = Extract<
  ToWorkerMsg,
  { action: A }
>;

type ToWorkerFactories = {
  [A in ToWorkerName]: (
    data: Omit<ToWorkerMsgOf<A>, "action">,
  ) => ToWorkerMsgOf<A>;
};

/** `msgToWorker.<action>(payload)` builds `{ ...payload, action }`. */
export const msgToWorker: ToWorkerFactories = new Proxy(
  {} as ToWorkerFactories,
  {
    get: (_target, action) => (data: object) => ({ ...data, action }),
  },
);
