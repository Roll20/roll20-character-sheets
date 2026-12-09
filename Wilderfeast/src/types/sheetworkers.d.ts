// Roll20 sheetworker functions (getAttrs, setAttrs, on, startRoll...)
// Roll20 also has underscore.js as `_`. To use it, add @types/underscore and
// /// <reference types="underscore" />

type AttrInput = string | number | boolean;

type AttrValues<K extends string = string> = Record<K, string> & Record<string, string | undefined>;

type GetAttrsResponse = AttrValues;

type SheetEventName =
  | `change:${string}`
  | `clicked:${string}`
  | `remove:repeating_${string}`
  | "sheet:opened"
  | "sheet:compendium-drop"
  | `page:${string}`
  | `mancerchange:${string}`
  | `mancerroll:${string}`
  | `mancerfinish:${string}`
  | "mancer:cancel";

type SheetEventList<S extends string, Full extends string = S> = string extends S
  ? S
  : S extends `${infer Head} ${infer Tail}`
    ? Head extends SheetEventName | ""
      ? SheetEventList<Tail, Full>
      : `Unknown sheet event "${Head}"`
    : S extends SheetEventName
      ? Full
      : `Unknown sheet event "${S}"`;

interface EventInfo {
  sourceAttribute: string;
  sourceType: "player" | "sheetworker" | (string & {});
  triggerName: string;
  // Roll20 leaves these out when the value is empty or 0
  previousValue?: string;
  newValue?: string;
  removedInfo?: Record<string, string>;
  htmlAttributes?: Record<string, string>;
  triggerType?: string;
  sourceSection?: string;
  originalRollId?: string;
  currentStep?: string;
  roll?: unknown;
  data?: CharmancerData;
}

interface SubRoll {
  dice: number;
  sides: number;
  results: number[];
}

interface RollResult {
  result: number;
  dice: number[];
  expression: string;
  rolls: SubRoll[];
}

type RollResults = Record<string, RollResult>;

interface StartRollResult {
  rollId: string;
  results: RollResults;
}

interface CompendiumPage {
  name: string;
  data: Record<string, string>;
  id?: string;
  category?: string;
  content?: string;
  expansion?: number | string;
}

interface CharmancerSlide {
  values: Record<string, string>;
  data: Record<string, unknown>;
  repeating?: string[];
}

type CharmancerData = Record<string, CharmancerSlide>;

interface CharmancerOptionSettings {
  category?: string;
  disable?: string[];
  selected?: string;
  add?: string[];
  show_source?: boolean;
}

interface ListOption {
  value: string;
  label?: string;
  i18n?: string;
  selected?: boolean | string;
  disabled?: boolean | string;
}

interface PopulateListOptions {
  elemSelector: string;
  optionsArray: ListOption[];
  callback?: () => void;
  overwrite?: boolean;
}

interface JQueryEventInfo {
  htmlAttributes: Record<string, string>;
  altKey: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  pageX: number;
  pageY: number;
}

interface Roll20JQuery {
  on(
    event: "change" | "click" | "hover" | "mouseenter" | "mouseleave",
    callback: (eventInfo: JQueryEventInfo) => void
  ): void;
  addClass(className: string): void;
  removeClass(className: string): void;
  toggleClass(className: string): void;
}

declare function on<S extends string>(
  events: S extends SheetEventList<S> ? S : SheetEventList<S>,
  callback: (eventInfo: EventInfo) => void
): void;

// Heads up: a number from setAttrs can come back as a number (not a string)
// until the character reloads
declare function getAttrs<K extends string>(
  names: readonly K[],
  callback: (values: AttrValues<K>) => void
): void;

declare function setAttrs(
  values: Record<string, AttrInput>,
  options?: { silent?: boolean },
  callback?: () => void
): void;
declare function setAttrs(values: Record<string, AttrInput>, callback: () => void): void;

declare function getSectionIDs(section: string, callback: (ids: string[]) => void): void;

declare function generateRowID(): string;

declare function generateUUID(): string;

declare function getActiveRepeatingField(): string | false;

declare function forceSheetRender(): void;

declare function removeRepeatingRow(rowId: string): void;

declare function setSectionOrder(section: string, order: string[], callback?: () => void): void;

declare function getTranslationByKey(key: string): string | false;

declare function getTranslationLanguage(): string;

declare function setDefaultToken(values: Record<string, AttrInput>): void;

declare function getActiveCharacterId(): string | false;

declare function populateListOptions(options: PopulateListOptions): void;

declare function startRoll(roll: string): Promise<StartRollResult>;
declare function startRoll(roll: string, callback: (result: StartRollResult) => void): void;

declare function finishRoll<T extends { [K in keyof T]: string | number | undefined }>(
  rollId: string,
  computedResults?: T
): void;

declare function getCompendiumPage(
  page: string,
  callback: (page: CompendiumPage | CompendiumPage[]) => void
): void;
declare function getCompendiumPage(
  page: string[],
  callback: (pages: CompendiumPage[]) => void
): void;
declare function getCompendiumPage(
  page: string | string[],
  saveTo: string | string[] | boolean,
  callback: (page: CompendiumPage | CompendiumPage[]) => void
): void;

declare function getCompendiumQuery(
  query: string | string[],
  callback: (pages: CompendiumPage[]) => void
): void;

declare function startCharactermancer(slide: string): void;

declare function finishCharactermancer(): void;

declare function changeCharmancerPage(slide: string, callback?: () => void): void;

declare function changeCompendiumPage(iframeSelector: string, page: string): void;

declare function getCharmancerData(): CharmancerData;

declare function deleteCharmancerData(
  slides?: string | string[],
  callback?: (data: unknown) => void
): void;

declare function setCharmancerText(update: Record<string, string>): void;

declare function setCharmancerOptions(
  className: string,
  options: string | string[],
  settings?: CharmancerOptionSettings,
  callback?: (values: string[]) => void
): void;

declare function disableCharmancerOptions(
  className: string,
  options: string[],
  settings?: CharmancerOptionSettings
): void;

declare function showChoices(classNames: string[]): void;

declare function hideChoices(classNames: string[]): void;

declare function addRepeatingSection(
  target: string,
  section: string,
  callback?: (rowId: string) => void
): void;
declare function addRepeatingSection(
  target: string,
  section: string,
  newName: string,
  callback?: (rowId: string) => void
): void;

declare function clearRepeatingSections(target: string, callback?: () => void): void;

declare function clearRepeatingSectionById(
  rowIds: string[],
  callback?: (result: unknown) => void
): void;

declare function getRepeatingSections(
  target: string,
  callback: (repeating: Record<string, unknown>) => void
): void;
declare function getRepeatingSections(callback: (repeating: Record<string, unknown>) => void): void;

declare function $20(selector: string): Roll20JQuery;
