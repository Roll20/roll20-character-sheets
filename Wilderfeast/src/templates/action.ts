const styleDice = Array.from({ length: 10 }, (_, index) => `roll_style${index + 1}`);

/**
 * Show the block only when the property is set
 * @param property roll property
 * @param block html to show
 */
function tag(property: string, block: string): string {
  return `{{#${property}}}${block}{{/${property}}}`;
}

/**
 * Show the block only when the roll lands between low and high
 * @param roll roll property
 * @param low lowest result
 * @param high highest result
 * @param block html to show
 */
function rollBetween(roll: string, low: number, high: number, block: string): string {
  const test = `rollBetween() ${roll} ${low} ${high}`;
  return `{{#${test}}}${block}{{/${test}}}`;
}

/**
 * One style die, with a class for its face
 * @param roll roll property
 */
function styleDie(roll: string): string {
  const faces = [1, 2, 3, 4, 5, 6].map((face) => {
    const classes = `sheet-wf-style__face sheet-wf-style__face--${face}`;
    const span = `<span class="${classes}">{{${roll}}}</span>`;
    return rollBetween(roll, face, face === 6 ? 20 : face, span);
  });
  return tag(roll, faces.join(""));
}

/**
 * Every style die, under normal, advantage, or disadvantage
 * @param question circumstance from the roll query
 * @param modifier class modifier for the row
 */
function styleRoll(question: number, modifier: string): string {
  const dice = styleDice.map(styleDie).join("");
  const classes = modifier
    ? `sheet-wf-style__roll sheet-wf-style__roll--${modifier}`
    : "sheet-wf-style__roll";
  const row = `<div class="${classes}">${dice}</div>`;
  return rollBetween("question", question, question, row);
}

/**
 * The action die and how well it went
 * @param low lowest result
 * @param high highest result
 * @param modifier class modifier for the roll
 * @param key translation key
 * @param text result text
 */
function actionResult(
  low: number,
  high: number,
  modifier: string,
  key: string,
  text: string
): string {
  const classes = modifier
    ? `sheet-wf-action__roll sheet-wf-action__roll--${modifier}`
    : "sheet-wf-action__roll";
  const roll = `<span class="${classes}">{{computed::roll_action}}</span>`;
  const result = `<span class="sheet-wf-action__result" data-i18n="${key}">${text}</span>`;
  return rollBetween("computed::roll_action", low, high, roll + result);
}

const characterName = '<div class="sheet-wf-header__name"><span>{{character_name}}</span></div>';
const goesWild =
  '<div class="sheet-wf-banner"><span data-i18n="goes_wild">Goes&#10;Wild</span></div>';
const focusesUp =
  '<div class="sheet-wf-banner"><span data-i18n="focuses_up">Focuses&#10;Up</span></div>';
const advantage = '<span data-i18n="advantage">Advantage!</span>';
const disadvantage = '<span data-i18n="disadvantage">Disadvantage!</span>';
const style = '<span class="sheet-wf-header__style">{{style}}</span>';
const skill = '<span class="sheet-wf-header__skill">{{skill}}</span>';

export const action = `<rolltemplate class="sheet-rolltemplate-action">
  <div class="sheet-wf-wrapper">
    <div class="sheet-wf-header">
      ${tag("character_name", characterName)}
      ${tag("wild", goesWild)}
      ${tag("focus", focusesUp)}
      <div class="sheet-wf-banner sheet-wf-banner--circumstance">
        ${rollBetween("question", 1, 1, advantage)}
        ${rollBetween("question", -1, -1, disadvantage)}
      </div>
      <div class="sheet-wf-style-and-skill">${style}&nbsp;${skill}</div>
    </div>
    <div class="sheet-wf-dice-tray">
      <div class="sheet-wf-style">
        ${styleRoll(1, "advantage")}
        ${styleRoll(0, "")}
        ${styleRoll(-1, "disadvantage")}
      </div>
      <div class="sheet-wf-action sheet-wf-action--{{action_is}}">
        ${actionResult(0, 4, "partial", "success_partial", "Partial Success")}
        ${actionResult(5, 7, "", "success_standard", "Standard Success")}
        ${actionResult(8, 20, "critical", "success_critical", "Critical Success")}
      </div>
    </div>
  </div>
</rolltemplate>`;
