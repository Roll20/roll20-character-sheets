import { beforeEach, describe, expect, it, vi } from "vitest";
import { version } from "../data/Version";
import { mockRoll20 } from "./mock-roll20";

/**
 * Load the worker against a fresh mock Roll20
 * @param attributes starting attribute values
 */
const loadWorker = async (attributes: Record<string, string | number> = {}) => {
  const roll20 = mockRoll20(attributes);
  vi.resetModules();
  await import("./index");
  return roll20;
};

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe("sheet opened", () => {
  it("stamps the sheet version", async () => {
    const roll20 = await loadWorker();
    roll20.trigger("sheet:opened");
    expect(roll20.attributes.version).toBe(version);
  });
});

describe("fatigued", () => {
  it("lowers max hp by its level", async () => {
    const roll20 = await loadWorker({ fatigued: "on", fatigued_level: 2 });
    roll20.trigger("change:fatigued");
    expect(roll20.attributes.hp_mod).toBe(-2);
  });

  it("follows a change of level", async () => {
    const roll20 = await loadWorker({ fatigued: "on", fatigued_level: 3 });
    roll20.trigger("change:fatigued_level");
    expect(roll20.attributes.hp_mod).toBe(-3);
  });

  it("gives back max hp when unticked", async () => {
    const roll20 = await loadWorker({ fatigued: "0", fatigued_level: 2, hp_mod: -2 });
    roll20.trigger("change:fatigued");
    expect(roll20.attributes.hp_mod).toBe(-0);
  });
});

describe.each(["hp", "tool_durability", "harmony"])("%s above its max", (field) => {
  it("is lowered to max plus mod when the player types it", async () => {
    const roll20 = await loadWorker({ [field]: 9, [`${field}_max`]: 6, [`${field}_mod`]: -1 });
    roll20.trigger(`change:${field}`, { sourceType: "player" });
    expect(roll20.attributes[field]).toBe(5);
  });

  it("treats an empty mod as zero", async () => {
    const roll20 = await loadWorker({ [field]: 9, [`${field}_max`]: 6 });
    roll20.trigger(`change:${field}`, { sourceType: "player" });
    expect(roll20.attributes[field]).toBe(6);
  });

  it("is left alone at or under max", async () => {
    const roll20 = await loadWorker({ [field]: 6, [`${field}_max`]: 6 });
    roll20.trigger(`change:${field}`, { sourceType: "player" });
    expect(roll20.attributes[field]).toBe(6);
  });

  it("is left alone when a worker or API script sets it", async () => {
    const roll20 = await loadWorker({ [field]: 9, [`${field}_max`]: 6 });
    roll20.trigger(`change:${field}`, { sourceType: "sheetworker" });
    expect(roll20.attributes[field]).toBe(9);
  });
});

describe("roll buttons", () => {
  it.each([
    ["clicked:focus_up", "{{focus=focus}}"],
    ["clicked:go_wild", "{{wild=wild}}"],
  ])("%s rolls the action template", async (button, approach) => {
    const roll20 = await loadWorker({ style: "mighty", skill: "grab", mighty: 2, grab: 1 });
    roll20.trigger(button);
    expect(roll20.rolls[0]).toMatch(/^&\{template:action\}/);
    expect(roll20.rolls[0]).toContain(approach);
  });
});
