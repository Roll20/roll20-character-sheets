import { describe, expect, it } from "vitest";
import { action } from "./action";

/**
 * Every rollBetween test in the template for one roll property, as [low, high]
 * @param roll roll property
 */
const ranges = (roll: string) =>
  [...action.matchAll(/\{\{#rollBetween\(\) (\S+) (-?\d+) (-?\d+)\}\}/g)]
    .filter((match) => match[1] === roll)
    .map((match) => [Number(match[2]), Number(match[3])]);

describe("action result", () => {
  it("is partial at 0-4, standard at 5-7, critical at 8-20", () => {
    expect(ranges("computed::roll_action")).toEqual([
      [0, 4],
      [5, 7],
      [8, 20],
    ]);
  });

  it("covers every result from 0 to 20 once", () => {
    const bands = ranges("computed::roll_action");
    for (let result = 0; result <= 20; result++) {
      const matching = bands.filter(([low, high]) => low <= result && result <= high);
      expect(matching, `result ${result}`).toHaveLength(1);
    }
  });
});

describe("style dice", () => {
  it("has a slot for every die of the highest style", () => {
    // Styles go up to 5 on the sheet
    expect(action).toContain("{{#roll_style5}}");
  });

  it("shows each face 1-6 once in a row", () => {
    // Each die appears in the normal, advantage, and disadvantage rows
    const faces = ranges("roll_style1").slice(0, 6);
    for (let face = 1; face <= 6; face++) {
      const matching = faces.filter(([low, high]) => low <= face && face <= high);
      expect(matching, `face ${face}`).toHaveLength(1);
    }
  });

  it("has a row for normal, advantage, and disadvantage", () => {
    expect(ranges("question")).toEqual([
      [1, 1],
      [-1, -1],
      [1, 1],
      [0, 0],
      [-1, -1],
    ]);
  });
});
