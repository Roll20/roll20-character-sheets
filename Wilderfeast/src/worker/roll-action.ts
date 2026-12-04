import { skills } from "../data/Skills";
import { styles } from "../data/Styles";

export type Approach = "focus" | "wild";

/**
 * Roll the chosen style and skill using the `action` rolltemplate
 * @param approach `focus` rolls a d8 action die; `wild` rolls a d20 but one less style die
 */
export function rollAction(approach: Approach): void {
  const names = [
    "style",
    "skill",
    "frightened",
    "frightened_level",
    ...styles.map((style) => style.name),
    ...skills.map((skill) => skill.name),
  ];

  getAttrs(names, async (values) => {
    const styleName = values.style;
    const skillName = values.skill;
    const style = Number(values[styleName]);
    const skill = Number(values[skillName]);
    const wild = approach === "wild";

    const properties: Record<string, string> = {
      character_name: "@{character_name}",
      style: `^{${styleName}}`,
      skill: `^{${skillName}} (+${skill})`,
      [approach]: approach,
      action_is: approach,
      question: "[[?{Circumstances|Normal,0|Advantage,1|Disadvantage,-1}]]",
    };

    const styleDice = wild ? style - 1 : style;
    for (let die = 1; die <= styleDice; die++) {
      properties[`roll_style${die}`] = "[[1d6]]";
    }

    const action = getTranslationByKey("action") || "Action";
    const frightened = getTranslationByKey("frightened") || "Frightened";
    // Frightened lowers the action die, but zero is the minimum
    const frightenedLevel = values.frightened === "on" ? Number(values.frightened_level) : 0;
    const frightenedPenalty = frightenedLevel > 0 ? ` - ${frightenedLevel}[${frightened}]` : "";
    properties.roll_action = `[[1d${wild ? 20 : 8}[${action}]${frightenedPenalty}]]`;

    const roll = await startRoll(rollText("action", properties));
    finishRoll(roll.rollId, {
      roll_action: Math.max(0, roll.results.roll_action.result),
    });
  });
}

/**
 * Create roll string including template and roll properties
 * @param template name of rolltemplate to use
 * @param properties key value pairs
 * @returns finished roll string
 */
export function rollText(template: string, properties: Record<string, string>): string {
  const fields = Object.entries(properties).map(([name, value]) => `{{${name}=${value}}}`);
  return `&{template:${template}}${fields.join("")}`;
}
