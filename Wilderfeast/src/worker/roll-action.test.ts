import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockRoll20, settle } from "./mock-roll20";
import { type Approach, rollAction, rollText } from "./roll-action";

/**
 * Roll with mighty and grab, and return the roll text sent to Roll20
 * @param approach focus or wild
 * @param attributes attributes on top of the defaults
 */
const roll = async (approach: Approach, attributes: Record<string, string | number> = {}) => {
  const roll20 = mockRoll20({ style: "mighty", skill: "grab", mighty: 3, grab: 2, ...attributes });
  rollAction(approach);
  await settle();
  return { text: roll20.rolls[0], roll20 };
};

/**
 * Count the style dice in a roll text
 * @param text roll text
 */
const styleDice = (text: string) => text.match(/\{\{roll_style\d+=\[\[1d6\]\]\}\}/g)?.length ?? 0;

beforeEach(() => {
  vi.unstubAllGlobals();
});

describe("style dice", () => {
  it("focus rolls one die per point of style", async () => {
    const { text } = await roll("focus", { mighty: 3 });
    expect(styleDice(text)).toBe(3);
  });

  it("wild rolls one die fewer", async () => {
    const { text } = await roll("wild", { mighty: 3 });
    expect(styleDice(text)).toBe(2);
  });

  it("wild with style 1 rolls none", async () => {
    const { text } = await roll("wild", { mighty: 1 });
    expect(styleDice(text)).toBe(0);
  });

  it("an empty style rolls none, even when wild", async () => {
    const { text } = await roll("wild", { mighty: "" });
    expect(styleDice(text)).toBe(0);
  });
});

describe("action die", () => {
  it("focus rolls a d8", async () => {
    const { text } = await roll("focus");
    expect(text).toContain("{{roll_action=[[1d8[Action]]]}}");
  });

  it("wild rolls a d20", async () => {
    const { text } = await roll("wild");
    expect(text).toContain("{{roll_action=[[1d20[Action]]]}}");
  });

  it("frightened takes its level off", async () => {
    const { text } = await roll("focus", { frightened: "on", frightened_level: 2 });
    expect(text).toContain("{{roll_action=[[1d8[Action] - 2[Frightened]]]}}");
  });

  it("unticked frightened takes nothing off", async () => {
    const { text } = await roll("focus", { frightened: "0", frightened_level: 2 });
    expect(text).toContain("{{roll_action=[[1d8[Action]]]}}");
  });

  it("never finishes below zero", async () => {
    const roll20 = mockRoll20({ style: "mighty", skill: "grab", mighty: 1, grab: 0 });
    roll20.rollActionDie(-2);
    rollAction("focus");
    await settle();
    expect(roll20.finished[0]).toEqual({ roll_action: 0 });
  });

  it("keeps a result above zero", async () => {
    const roll20 = mockRoll20({ style: "mighty", skill: "grab", mighty: 1, grab: 0 });
    roll20.rollActionDie(6);
    rollAction("focus");
    await settle();
    expect(roll20.finished[0]).toEqual({ roll_action: 6 });
  });
});

describe("roll header", () => {
  it("names the style and skill, with the skill bonus", async () => {
    const { text } = await roll("focus", { grab: 2 });
    expect(text).toContain("{{style=^{mighty}}}");
    expect(text).toContain("{{skill=^{grab} (+2)}}");
  });

  it("asks about circumstances", async () => {
    const { text } = await roll("focus");
    expect(text).toContain(
      "{{question=[[?{Circumstances|Normal,0|Advantage,1|Disadvantage,-1}]]}}"
    );
  });
});

describe("rollText", () => {
  it("joins the template and properties", () => {
    expect(rollText("action", { a: "1", b: "[[1d6]]" })).toBe(
      "&{template:action}{{a=1}}{{b=[[1d6]]}}"
    );
  });
});
