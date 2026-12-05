import { vi } from "vitest";

type Handler = (event: Partial<EventInfo>) => void;

/**
 * Stand in for the Roll20 sheet worker functions, keeping attributes in memory
 * @param attributes starting attribute values
 */
export const mockRoll20 = (attributes: Record<string, string | number> = {}) => {
  const handlers = new Map<string, Handler[]>();
  const rolls: string[] = [];
  const finished: Record<string, number>[] = [];
  let actionResult = 0;

  vi.stubGlobal("on", (events: string, handler: Handler) => {
    for (const name of events.split(" ")) {
      handlers.set(name, [...(handlers.get(name) ?? []), handler]);
    }
  });

  vi.stubGlobal("getAttrs", (names: string[], callback: (values: object) => void) => {
    const values = Object.fromEntries(names.map((name) => [name, String(attributes[name] ?? "")]));
    callback(values);
  });

  vi.stubGlobal("setAttrs", (values: Record<string, string | number>) => {
    Object.assign(attributes, values);
  });

  vi.stubGlobal("getTranslationByKey", () => false);

  vi.stubGlobal("startRoll", async (roll: string) => {
    rolls.push(roll);
    return { rollId: "roll", results: { roll_action: { result: actionResult } } };
  });

  vi.stubGlobal("finishRoll", (_rollId: string, computed: Record<string, number>) => {
    finished.push(computed);
  });

  return {
    attributes,
    rolls,
    finished,

    /**
     * Fire every handler listening to the event
     * @param name event name, like change:hp or clicked:focus_up
     * @param event event details, like sourceType
     */
    trigger: (name: string, event: Partial<EventInfo> = {}) => {
      for (const handler of handlers.get(name) ?? []) handler(event);
    },

    /**
     * Set what the next action die lands on
     * @param result action die total
     */
    rollActionDie: (result: number) => {
      actionResult = result;
    },
  };
};

/**
 * Wait for async roll handlers to finish
 */
export const settle = () => new Promise((resolve) => setTimeout(resolve));
