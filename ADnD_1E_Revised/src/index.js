//-------------------------------------------------------------------------------------
// orcsAsync: https://github.com/onyxring/orcsAsync
// Compensates for a defect in the underlying Roll20 system, where it "loses context"
// (forgets which player is active) during asynchronous methods and callbacks,
// resulting in error messages like:
//
//      Error: Trying to do getAttrs when no character is active in sandbox.
//
// Include this script at the top of your character sheet's code section to have
// setTimeout() and setInterval() just start working as expected; no additional setup
// required.  Additionally, async-safe versions of the typical attribute functions will
// be available:
//
//      getAttrsAsync
//      setAttrsAsync
//      getSectionIDsAsync
//
const isRunningOnServer = () => {
  return self.dispatchEvent == undefined;
};

const setActiveCharacterId = (charId) => {
  let oldAcid = getActiveCharacterId();
  let msg = {id: '0', type: 'setActiveCharacter', data: charId};

  if (isRunningOnServer() == false) {
    //if in a browser, use "dispatchEvent" to process the message
    let ev = new CustomEvent('message');
    ev.data = msg;
    self.dispatchEvent(ev);
  } else {
    //otherwise, use the API (server) message processor, "onmessage"
    self.onmessage({data: msg});
  }
  return oldAcid; //return what the value used to be, so calling code can be a little cleaner
};

let _sIn = setInterval;
setInterval = function (callback, timeout) {
  let acid = getActiveCharacterId();
  _sIn(function () {
    let prevAcid = setActiveCharacterId(acid);
    callback();
    setActiveCharacterId(prevAcid);
  }, timeout);
};

let _sto = setTimeout;
setTimeout = function (callback, timeout) {
  let acid = getActiveCharacterId();
  _sto(function () {
    let prevAcid = setActiveCharacterId(acid);
    callback();
    setActiveCharacterId(prevAcid);
  }, timeout);
};

// A simple helper to use your setTimeout as a promise
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getAttrsAsync = (props) => {
  let acid = getActiveCharacterId(); //save the current activeCharacterID in case it has changed when the promise runs
  let prevAcid = null; //local variable defined here, because it needs to be shared across the promise callbacks defined below
  return new Promise((resolve, reject) => {
    prevAcid = setActiveCharacterId(acid); //in case the activeCharacterId has changed,
    // restore it to what we were expecting and save the current value to restore later
    try {
      getAttrs(props, (values) => {
        resolve(values);
      });
    } catch {
      reject();
    }
  }).finally(() => {
    setActiveCharacterId(prevAcid); //restore activeCharacterId to what it was when the promise first ran
  });
};

const setAttrsAsync = (propObj, options) => {
  let acid = getActiveCharacterId();
  let prevAcid = null;
  return new Promise((resolve, reject) => {
    prevAcid = setActiveCharacterId(acid);
    try {
      setAttrs(propObj, options, (values) => {
        resolve(values);
      });
    } catch {
      reject();
    }
  }).finally(() => {
    setActiveCharacterId(prevAcid);
  });
};

const getSectionIDsAsync = (sectionName) => {
  let acid = getActiveCharacterId();
  let prevAcid = null;
  return new Promise((resolve, reject) => {
    prevAcid = setActiveCharacterId(acid);
    try {
      getSectionIDs(sectionName, (values) => {
        resolve(values);
      });
    } catch {
      reject();
    }
  }).finally(() => {
    setActiveCharacterId(prevAcid);
  });
};
//-------------------------------------------------------------------------------------

// GiGs custom handling for number type and logs
const int = (score, error = 0) => {
  const n = parseInt(score, 10);
  return isNaN(n) ? error : n;
};
const float = (score, error = 0) => {
  const n = parseFloat(score);
  return isNaN(n) ? error : n;
};
const clog = (text, color = 'green') => {
  const message = `%c ${text}`;
  console.log(message, `color: ${color}; font-weight:bold`);
};

// during version updates, we need to check that an attribute exists and is not equal to its default, before updating it.
const doUpdate = (stat, def = 0) => typeof stat !== 'undefined' && stat !== def;

// handles regex for testing and replacing macrotext attributes
const replaceSet = (attr, set) => {
  // set must be an object, with key: value pairs of 'itemToReplace': 'replaceWith'.
  let modifiedAttr = attr; // Create a new variable to store the modified string
  _.each(Object.entries(set), ([toReplace, replaceWith]) => {
    modifiedAttr = modifiedAttr.replace(new RegExp(toReplace.replace('{', '{'), 'gi'), replaceWith);
  });
  return modifiedAttr;
};

// Character Name Validation
const isAlphaNumericWithSpaces = async (attr) => {
  // Check for alpha-numeric characters and spaces
  if (/^[a-zA-Z0-9\s]+$/.test(attr)) {
    return true;
  }
  // Check for specific characters '), |, or }' that can break a macro
  if (/[)|\}]/.test(attr)) {
    return false;
  }
  return true;
};

// Number Validation
const numbersOnly = async (attr, isDec) => {
  // numbers and/or - + symbols before number are allowed
  if (isDec) {
    return /^[-+]?[0-9]+(?:\.[0-9]+)?$/.test(attr) ? 1 : 0;
  } else {
    return /^[-+]?[0-9]+$/.test(attr) ? 1 : 0;
  }
};

// generate a unique ID 100 % of the time
const uniqueids = {};
const generateUniqueRowID = () => {
  let generated = generateRowID();
  while (uniqueids[generated] === true) {
    // clog(`generateUniqueRowID: ${generated} is not a unique ID, trying again.`);
    generated = generateRowID();
  }
  // clog(`generateUniqueRowID: ${generated} verified as unique, returning.`);
  uniqueids[generated] = true;
  return generated;
};

// Validate character name for illegal characters
on('change:character_name', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const v = await getAttrsAsync(['character_name']);
  const output = {};
  const attr = v[`${eventInfo.sourceAttribute}`];
  // validate input
  const isText = await isAlphaNumericWithSpaces(attr);
  // clog(`Valid Input?: ${isText}`);
  // write to a hidden checkbox in html ie 'X_error', CSS to style
  output[`${eventInfo.sourceAttribute}_error`] = isText;
  await setAttrsAsync(output, {silent: true});
});

// Validate input for +/- adjustment
on(
  'change:armortype_magic change:armortype2_magic change:armorshield_magic change:armorhelmet_magic change:armorother_magic change:armorother2_magic change:armorother3_magic change:armorother4_magic change:armorother5_magic change:armorother6_magic change:armorshield_mod change:armorother_mod change:armorother2_mod change:armorother3_mod change:armorother4_mod change:armorother5_mod change:armorother6_mod change:repeating_equipment:equipment_armor_mod change:repeating_equipment:equipment_armor_magic change:hitpoints_1_class change:hitpoints_2_class change:hitpoints_3_class',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    const id = eventInfo.sourceAttribute.split('_')[2];
    const v = await getAttrsAsync([
      'armortype_magic',
      'armortype2_magic',
      'armorshield_magic',
      'armorhelmet_magic',
      'armorother_magic',
      'armorother2_magic',
      'armorother3_magic',
      'armorother4_magic',
      'armorother5_magic',
      'armorother6_magic',
      'armorshield_mod',
      'armorother_mod',
      'armorother2_mod',
      'armorother3_mod',
      'armorother4_mod',
      'armorother5_mod',
      'armorother6_mod',
      `repeating_equipment_${id}_equipment_armor_magic`,
      `repeating_equipment_${id}_equipment_armor_mod`,
      'hitpoints_1_class',
      'hitpoints_2_class',
      'hitpoints_3_class',
    ]);
    const output = {};
    let isDec = 0;
    const attr = v[`${eventInfo.sourceAttribute}`];
    if (`${eventInfo.sourceAttribute} === 'hitpoints_1_class' || ${eventInfo.sourceAttribute} === 'hitpoints_2_class' || ${eventInfo.sourceAttribute} === 'hitpoints_3_class'`) {
      isDec = 1;
    }
    // validate input
    const isNumber = await numbersOnly(attr, isDec);
    // clog(`NUMBER?: ${isNumber}`);
    // write to a hidden checkbox in html ie 'X_error', CSS to style
    output[`${eventInfo.sourceAttribute}_error`] = isNumber;
    await setAttrsAsync(output, {silent: true});
  },
);

// DO NOT FORGET TO UPDATE MACRO IN ALL LOCATIONS
// HTML, weaponMacroUpdate(), and sheet.json
const attackMacroDefault =
  '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + ( @{weapon_backstab_bonus}[BACKSTAB] ) + ( @{weapon_tohitbonus}[HIT_BON] ) + ( @{weapon_prof_pen}[PROF_PEN] ) + ( @{weapon_dual_pen}[DUAL_PEN] ) + ( @{weapon_magicbonus}[MAG_BON] ) + ( ?{To Hit Modifier?|0}[MISC_MOD] ) ]]}} {{bestAChit=[[0]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{critdamagevsSMchatmenu=@{weapon_critdamagesmallmedium_chat_menu}}} {{critdamagevsLchatmenu=@{weapon_critdamagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} {{ammoTracking=[[0]]}} {{ammo=[[0]]}} {{ammoMax=[[0]]}} {{ammoRaw=@{weapon_ammo}/@{weapon_ammo|max}}} {{crit=[[ @{toggle_critdamage} ]]}} @{weapon_tohitacadj}';

const armorRowIDs = [
  'unarmored_row_id',
  'armortype1_row_id',
  'armortype2_row_id',
  'armorshield_row_id',
  'armorhelmet_row_id',
  'armorother1_row_id',
  'armorother2_row_id',
  'armorother3_row_id',
  'armorother4_row_id',
  'armorother5_row_id',
  'armorother6_row_id',
];

const armorAttrs = [
  'unarmored_worn',
  'unarmored',
  'unarmored_ac',
  'unarmored_base',
  'unarmored_bulk',
  'unarmored_carried',
  'unarmored_weight',
  'unarmored_cost',
  'armortype_worn',
  'armortype',
  'armortype_ac',
  'armortype_base',
  'armortype_magic',
  'armortype_bulk',
  'armortype_carried',
  'armor_weight',
  'armor_cost',
  'armortype2_worn',
  'armortype2',
  'armortype2_ac',
  'armortype2_base',
  'armortype2_magic',
  'armortype2_bulk',
  'armortype2_carried',
  'armortype2_weight',
  'armortype2_cost',
  'armorshield_worn',
  'armorshield',
  'armorshield_ac',
  'armorshield_base',
  'armorshield_magic',
  'armorshield_mod',
  'armorshield_bulk',
  'armorshield_carried',
  'armorshield_weight',
  'armorshield_cost',
  'armorhelmet_worn',
  'armorhelmet',
  'armorhelmet_ac',
  'armorhelmet_magic',
  'armorhelmet_bulk',
  'armorhelmet_carried',
  'armorhelmet_weight',
  'armorhelmet_cost',
  'armorother_worn',
  'armorother',
  'armorother_ac',
  'armorother_base',
  'armorother_magic',
  'armorother_mod',
  'armorother2_worn',
  'armorother2',
  'armorother2_ac',
  'armorother2_base',
  'armorother2_magic',
  'armorother2_mod',
  'armorother3_worn',
  'armorother3',
  'armorother3_ac',
  'armorother3_base',
  'armorother3_magic',
  'armorother3_mod',
  'armorother4_worn',
  'armorother4',
  'armorother4_ac',
  'armorother4_base',
  'armorother4_magic',
  'armorother4_mod',
  'armorother5_worn',
  'armorother5',
  'armorother5_ac',
  'armorother5_base',
  'armorother5_magic',
  'armorother5_mod',
  'armorother6_worn',
  'armorother6',
  'armorother6_ac',
  'armorother6_base',
  'armorother6_magic',
  'armorother6_mod',
];

// create Armor Details arrays to determine which row to create/update/reset
const unarmoredAttrs = ['unarmored_worn', 'unarmored', 'unarmored_ac', 'unarmored_base', 'unarmored_bulk', 'unarmored_carried', 'unarmored_weight', 'unarmored_cost'];
const armor1Attrs = ['armortype_worn', 'armortype', 'armortype_ac', 'armortype_base', 'armortype_magic', 'armortype_bulk', 'armortype_carried', 'armor_weight', 'armor_cost'];
const armor2Attrs = [
  'armortype2_worn',
  'armortype2',
  'armortype2_ac',
  'armortype2_base',
  'armortype2_magic',
  'armortype2_bulk',
  'armortype2_carried',
  'armortype2_weight',
  'armortype2_cost',
];
const shieldAttrs = [
  'armorshield_worn',
  'armorshield',
  'armorshield_ac',
  'armorshield_base',
  'armorshield_magic',
  'armorshield_mod',
  'armorshield_bulk',
  'armorshield_carried',
  'armorshield_weight',
  'armorshield_cost',
];
const helmetAttrs = ['armorhelmet_worn', 'armorhelmet', 'armorhelmet_ac', 'armorhelmet_magic', 'armorhelmet_bulk', 'armorhelmet_carried', 'armorhelmet_weight', 'armorhelmet_cost'];
const other1Attrs = ['armorother_worn', 'armorother', 'armorother_ac', 'armorother_base', 'armorother_magic', 'armorother_mod'];
const other2Attrs = ['armorother2_worn', 'armorother2', 'armorother2_ac', 'armorother2_base', 'armorother2_magic', 'armorother2_mod'];
const other3Attrs = ['armorother3_worn', 'armorother3', 'armorother3_ac', 'armorother3_base', 'armorother3_magic', 'armorother3_mod'];
const other4Attrs = ['armorother4_worn', 'armorother4', 'armorother4_ac', 'armorother4_base', 'armorother4_magic', 'armorother4_mod'];
const other5Attrs = ['armorother5_worn', 'armorother5', 'armorother5_ac', 'armorother5_base', 'armorother5_magic', 'armorother5_mod'];
const other6Attrs = ['armorother6_worn', 'armorother6', 'armorother6_ac', 'armorother6_base', 'armorother6_magic', 'armorother6_mod'];

// concatenates repeating attribute names
const concatRepAttrName = (sectionName, id, field) => `repeating_${sectionName}_${id}_${field}`;

// fixes attribute name conflict
const dmgSwap = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_DmgBonus`, `repeating_weapon_${id}_macro-text`]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const macrodefault =
    '&{template:attacks} {{name=@{character_name}}} {{subtag=@{WeaponName}}} {{attack1=[[1d20 + @{ToHitBonus}[BON] + @{MagicBonus}[MAG] + ?{To Hit Modifier?|0}[MOD] ]]}} {{damage1vsSM=[[@{DamageSmallMedium} + @{DmgBonus}[BON] + @{MagicBonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{damage1vsL=[[@{DamageLarge} + @{DmgBonus}[BON] + @{MagicBonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{WeaponNotes=@{WeaponNotes}}} @{whisper_to-hit}';
  _.each(idArray, (id) => {
    const prefix = `repeating_weapon_${id}_`;
    const macrotext = v[`${prefix}macro-text`] || macrodefault;

    // replaces old attribute call with new one in the macro string
    output[`${prefix}macro-text`] = macrotext.replace(/@{DmgBonus}/g, '@{AttackDmgBonus}');

    // copy old numeric value to the new attribute key
    output[`${prefix}AttackDmgBonus`] = int(v[`${prefix}DmgBonus`]);
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: dmgSwap completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fixes attribute name conflict
const maxSwap = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_ability');
  const fields = idArray.map((id) => `repeating_ability_${id}_max`);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const oldAttr = `repeating_ability_${id}_max`;
    const newAttr = `repeating_ability_${id}_current_max`;
    output[newAttr] = int(v[oldAttr]);
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: maxSwap completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// replace default macro-text of non-weapon proficiencies ONLY IF they haven't been edited
const nwpMacroUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_nonweaponproficiencies');
  const fields = idArray.map((id) => `repeating_nonweaponproficiencies_${id}_macro-text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const replacements = {
    nwp_old:
      '&{template:general} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{name}}} {{=@{short_description}}}{{Success Amount=[[((@{rAttribute})+(@{rSlots}-1)-1d20)cs>1cf<-1]]}}',
    nwp_new:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{name}}} {{Proficiency Check=[[ 1d20 + [[@{rmodifier}]][MOD] + [[?{Additional modifier?|0}]][MOD] ]] vs [[ @{rAttribute}[ATTR] ]]}}{{freetext=@{short_description}}}',
  };
  _.each(idArray, (id) => {
    const attrName = `repeating_nonweaponproficiencies_${id}_macro-text`;
    const currentMacro = v[attrName];
    if (currentMacro) {
      // replace only if it exactly matches the old default string
      output[attrName] = currentMacro.replace(replacements.nwp_old, replacements.nwp_new);
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: nwpMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fix duplicated repeating attribute names for weapons
const weaponNameFix = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [
    `repeating_weapon_${id}_roll`,
    `repeating_weapon_${id}_weaponname`,
    `repeating_weapon_${id}_tohitbonus`,
    `repeating_weapon_${id}_magicbonus`,
    `repeating_weapon_${id}_attackdmgbonus`,
    `repeating_weapon_${id}_whisper_to-hit`,
    `repeating_weapon_${id}_macro-text`,
    `repeating_weapon_${id}_damagesmallmedium`,
    `repeating_weapon_${id}_damagelarge`,
    `repeating_weapon_${id}_rateoffire`,
    `repeating_weapon_${id}_range`,
    `repeating_weapon_${id}_quantity`,
    `repeating_weapon_${id}_weight`,
    `repeating_weapon_${id}_weaponspeed`,
    `repeating_weapon_${id}_cost`,
    `repeating_weapon_${id}_weaponnotes`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const namesToFix = {
    '@{rateoffire}': '@{weapon_rateoffire}',
    '@{weaponname}': '@{weapon_name}',
    '@{tohitbonus}': '@{weapon_tohitbonus}',
    '@{magicbonus}': '@{weapon_magicbonus}',
    '@{attackdmgbonus}': '@{weapon_attackdmgbonus}',
    '@{whisper_to-hit}': '@{weapon_whisper_to_hit}',
    '@{damagesmallmedium}': '@{weapon_damagesmallmedium}',
    '@{damagelarge}': '@{weapon_damagelarge}',
    '@{range}': '@{weapon_range}',
    '@{quantity}': '@{weapon_quantity}',
    '@{weight}': '@{weapon_weight}',
    '@{weaponspeed}': '@{weapon_speed}',
    '@{cost}': '@{weapon_cost}',
    '@{macro-text}': '@{weapon_macro_text}',
    '@{weaponnotes}': '@{weapon_notes}',
  };
  const oldMacrotext =
    '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{WeaponName}}} {{attack1=[[1d20 + @{ToHitBonus}[BON] + @{MagicBonus}[MAG] + ?{To Hit Modifier?|0}[MOD]) ]]}} {{damage1vsSM=[[@{DamageSmallMedium} + @{AttackDmgBonus}[BON] + @{MagicBonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{damage1vsL=[[@{DamageLarge} + @{AttackDmgBonus}[BON] + @{MagicBonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{WeaponNotes=@{WeaponNotes}}} @{whisper_to-hit}';
  _.each(idArray, (id) => {
    const prefix = `repeating_weapon_${id}_`;
    if (doUpdate(v[`${prefix}rateoffire`])) output[`${prefix}weapon_rateoffire`] = int(v[`${prefix}rateoffire`]);
    if (doUpdate(v[`${prefix}roll`])) output[`${prefix}weapon_roll`] = v[`${prefix}roll`];
    if (doUpdate(v[`${prefix}weaponname`])) output[`${prefix}weapon_name`] = v[`${prefix}weaponname`];
    if (doUpdate(v[`${prefix}tohitbonus`])) output[`${prefix}weapon_tohitbonus`] = int(v[`${prefix}tohitbonus`]);
    if (doUpdate(v[`${prefix}magicbonus`])) output[`${prefix}weapon_magicbonus`] = int(v[`${prefix}magicbonus`]);
    if (doUpdate(v[`${prefix}attackdmgbonus`])) output[`${prefix}weapon_attackdmgbonus`] = int(v[`${prefix}attackdmgbonus`]);
    if (doUpdate(v[`${prefix}whisper_to-hit`])) output[`${prefix}weapon_whisper_to_hit`] = v[`${prefix}whisper_to-hit`];
    // Safety check for replaceSet
    if (doUpdate(v[`${prefix}macro-text`], oldMacrotext)) {
      output[`${prefix}weapon_macro_text`] = replaceSet(v[`${prefix}macro-text`] || '', namesToFix);
    }
    if (doUpdate(v[`${prefix}damagesmallmedium`])) output[`${prefix}weapon_damagesmallmedium`] = v[`${prefix}damagesmallmedium`];
    if (doUpdate(v[`${prefix}damagelarge`])) output[`${prefix}weapon_damagelarge`] = v[`${prefix}damagelarge`];
    if (doUpdate(v[`${prefix}range`])) output[`${prefix}weapon_range`] = v[`${prefix}range`];
    if (doUpdate(v[`${prefix}quantity`])) output[`${prefix}weapon_quantity`] = float(v[`${prefix}quantity`]);
    if (doUpdate(v[`${prefix}weight`])) output[`${prefix}weapon_weight`] = float(v[`${prefix}weight`]);
    if (doUpdate(v[`${prefix}weaponspeed`])) output[`${prefix}weapon_speed`] = int(v[`${prefix}weaponspeed`]);
    if (doUpdate(v[`${prefix}cost`])) output[`${prefix}weapon_cost`] = float(v[`${prefix}cost`]);
    if (doUpdate(v[`${prefix}weaponnotes`])) output[`${prefix}weapon_notes`] = v[`${prefix}weaponnotes`];
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: weaponNameFix completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fix duplicated repeating attribute names for spells
const spellNameFix = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_spells');
  const fields = idArray.flatMap((id) => [
    `repeating_spells_${id}_roll`,
    `repeating_spells_${id}_memorized`,
    `repeating_spells_${id}_level`,
    `repeating_spells_${id}_name`,
    `repeating_spells_${id}_school`,
    `repeating_spells_${id}_range`,
    `repeating_spells_${id}_duration`,
    `repeating_spells_${id}_aoe`,
    `repeating_spells_${id}_components`,
    `repeating_spells_${id}_ct`,
    `repeating_spells_${id}_save`,
    `repeating_spells_${id}_macro-text`,
    `repeating_spells_${id}_description`,
    `repeating_spells_${id}_description-show`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const namesToFix = {
    '@{memorized}': '@{spell_memorized}',
    '@{level}': '@{spell_level}',
    '@{name}': '@{spell_name}',
    '@{school}': '@{spell_school}',
    '@{range}': '@{spell_range}',
    '@{duration}': '@{spell_duration}',
    '@{aoe}': '@{spell_aoe}',
    '@{components}': '@{spell_components}',
    '@{ct}': '@{spell_ct}',
    '@{save}': '@{spell_save}',
    '@{macro-text}': '@{spell_macro_text}',
    '@{description}': '@{spell_description}',
  };
  const oldMacrotext =
    '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Casts: @{name}}} {{Level:=@{level}}} {{Range:=@{range}}} {{Duration:=@{duration}}} {{AOE:=@{aoe}}} {{Comp:=@{components}}} {{CT:=@{ct}}} {{Save:=@{save}}} {{freetext=@{description}}}';

  _.each(idArray, (id) => {
    const prefix = `repeating_spells_${id}_`;
    if (doUpdate(v[`${prefix}roll`])) output[`${prefix}spell_roll`] = v[`${prefix}roll`];
    if (doUpdate(v[`${prefix}memorized`])) output[`${prefix}spell_memorized`] = int(v[`${prefix}memorized`]);
    if (doUpdate(v[`${prefix}level`])) output[`${prefix}spell_level`] = v[`${prefix}level`];
    if (doUpdate(v[`${prefix}name`])) output[`${prefix}spell_name`] = v[`${prefix}name`];
    if (doUpdate(v[`${prefix}school`])) output[`${prefix}spell_school`] = v[`${prefix}school`];
    if (doUpdate(v[`${prefix}range`])) output[`${prefix}spell_range`] = v[`${prefix}range`];
    if (doUpdate(v[`${prefix}duration`])) output[`${prefix}spell_duration`] = v[`${prefix}duration`];
    if (doUpdate(v[`${prefix}aoe`])) output[`${prefix}spell_aoe`] = v[`${prefix}aoe`];
    if (doUpdate(v[`${prefix}components`])) output[`${prefix}spell_components`] = v[`${prefix}components`];
    if (doUpdate(v[`${prefix}ct`])) output[`${prefix}spell_ct`] = v[`${prefix}ct`];
    if (doUpdate(v[`${prefix}save`])) output[`${prefix}spell_save`] = v[`${prefix}save`];
    if (doUpdate(v[`${prefix}macro-text`], oldMacrotext)) output[`${prefix}spell_macro_text`] = replaceSet(v[`${prefix}macro-text`] || '', namesToFix);
    if (doUpdate(v[`${prefix}description`])) output[`${prefix}spell_description`] = v[`${prefix}description`];
    if (doUpdate(v[`${prefix}description-show`])) output[`${prefix}spell_description_show`] = int(v[`${prefix}description-show`]);
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: spellNameFix completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fix duplicated repeating attribute names for equipment
const equipmentNameFix = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_equipment');
  const fields = idArray.flatMap((id) => [
    `repeating_equipment_${id}_item-show`,
    `repeating_equipment_${id}_item`,
    `repeating_equipment_${id}_location`,
    `repeating_equipment_${id}_carried`,
    `repeating_equipment_${id}_quantity`,
    `repeating_equipment_${id}_quantity_max`,
    `repeating_equipment_${id}_weight`,
    `repeating_equipment_${id}_cost`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const prefix = `repeating_equipment_${id}_`;
    if (doUpdate(v[`${prefix}item-show`])) output[`${prefix}equipment_item_show`] = v[`${prefix}item-show`];
    if (doUpdate(v[`${prefix}item`])) output[`${prefix}equipment_item`] = v[`${prefix}item`];
    if (doUpdate(v[`${prefix}location`])) output[`${prefix}equipment_location`] = v[`${prefix}location`];
    if (doUpdate(v[`${prefix}carried`])) output[`${prefix}equipment_carried`] = v[`${prefix}carried`];
    if (doUpdate(v[`${prefix}quantity`])) output[`${prefix}equipment_quantity`] = float(v[`${prefix}quantity`]);
    if (doUpdate(v[`${prefix}quantity_max`])) output[`${prefix}equipment_quantity_max`] = float(v[`${prefix}quantity_max`]);
    if (doUpdate(v[`${prefix}weight`])) output[`${prefix}equipment_weight`] = float(v[`${prefix}weight`]);
    if (doUpdate(v[`${prefix}cost`])) output[`${prefix}equipment_cost`] = float(v[`${prefix}cost`]);
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: equipmentNameFix completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fix duplicated repeating attribute names. Replaces old attribute names in macro_text
const abilityNameFix = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_ability');
  const fields = idArray.flatMap((id) => [
    `repeating_equipment_${id}_roll`,
    `repeating_equipment_${id}_name`,
    `repeating_equipment_${id}_short_description`,
    `repeating_equipment_${id}_current`,
    `repeating_equipment_${id}_current_max`,
    `repeating_equipment_${id}_macro-text`,
    `repeating_equipment_${id}_description`,
    `repeating_equipment_${id}_description-show`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const namesToFix = {
    '@{name}': '@{ability_name}',
    '@{current}': '@{ability_current}',
    '@{current_max}': '@{ability_current_max}',
    '@{short_description}': '@{ability_short_description}',
    '@{macro-text}': '@{ability_macro_text}',
    '@{description}': '@{ability_description}',
  };
  const oldMacrotext =
    '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{name}}} {{freetext=@{short_description} @{description}}}';
  _.each(idArray, (id) => {
    const prefix = `repeating_equipment_${id}_`;
    if (doUpdate(v[`${prefix}roll`])) output[`${prefix}ability_roll`] = v[`${prefix}roll`];
    if (doUpdate(v[`${prefix}name`])) output[`${prefix}ability_name`] = v[`${prefix}name`];
    if (doUpdate(v[`${prefix}short_description`])) output[`${prefix}ability_short_description`] = v[`${prefix}short_description`];
    if (doUpdate(v[`${prefix}current`])) output[`${prefix}ability_current`] = int(v[`${prefix}current`]);
    if (doUpdate(v[`${prefix}current_max`])) output[`${prefix}ability_current_max`] = int(v[`${prefix}current_max`]);
    if (doUpdate(v[`${prefix}macro-text`], oldMacrotext)) output[`${prefix}ability_macro_text`] = replaceSet(v[`${prefix}macro-text`] || '', namesToFix);
    if (doUpdate(v[`${prefix}description`])) output[`${prefix}ability_description`] = v[`${prefix}description`];
    if (doUpdate(v[`${prefix}description-show`])) output[`${prefix}ability_description_show`] = int(v[`${prefix}description-show`]);
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: abilityNameFix completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// fix duplicated repeating attribute names. Replaces old attribute names in macro_text
const nwpNameFix = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_nonweaponproficiencies');
  const fields = idArray.flatMap((id) => [
    `repeating_nonweaponproficiencies_${id}_roll`,
    `repeating_nonweaponproficiencies_${id}_name`,
    `repeating_nonweaponproficiencies_${id}_rAttribute`,
    `repeating_nonweaponproficiencies_${id}_short_description`,
    `repeating_nonweaponproficiencies_${id}_rSlots`,
    `repeating_nonweaponproficiencies_${id}_rModifier`,
    `repeating_nonweaponproficiencies_${id}_macro-text`,
    `repeating_nonweaponproficiencies_${id}_description-show`,
    `repeating_nonweaponproficiencies_${id}_description`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const namesToFix = {
    '@{name}': '@{nwp_name}',
    '@{rAttribute}': '@{nwp_attribute}',
    '@{rSlots}': '@{nwp_slots}',
    '@{rModifier}': '@{nwp_modifier}',
    '@{short_description}': '@{nwp_short_description}',
    '@{macro-text}': '@{nwp_macro_text}',
    '@{description}': '@{nwp_description}',
  };
  const oldMacrotext =
    '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{name}}} {{Proficiency Check=[[ 1d20 + [[@{rmodifier}]][MOD] + [[?{Additional modifier?|0}]][MOD] ]] vs [[ @{rAttribute}[ATTR] ]]}}{{freetext=@{short_description}}}';
  _.each(idArray, (id) => {
    const prefix = `repeating_nonweaponproficiencies_${id}_`;
    if (doUpdate(v[`${prefix}roll`])) output[`${prefix}nwp_roll`] = v[`${prefix}roll`];
    if (doUpdate(v[`${prefix}name`])) output[`${prefix}nwp_name`] = v[`${prefix}name`];
    if (doUpdate(v[`${prefix}rAttribute`])) output[`${prefix}nwp_attribute`] = (v[`${prefix}rAttribute`] || '').toLowerCase();
    if (doUpdate(v[`${prefix}short_description`])) output[`${prefix}nwp_short_description`] = v[`${prefix}short_description`];
    if (doUpdate(v[`${prefix}rSlots`])) output[`${prefix}nwp_slots`] = int(v[`${prefix}rSlots`]);
    if (doUpdate(v[`${prefix}rModifier`])) output[`${prefix}nwp_modifier`] = int(v[`${prefix}rModifier`]);
    if (doUpdate(v[`${prefix}macro-text`], oldMacrotext)) output[`${prefix}nwp_macro_text`] = replaceSet(v[`${prefix}macro-text`], namesToFix);
    if (doUpdate(v[`${prefix}description-show`])) output[`${prefix}nwp_description_show`] = int(v[`${prefix}description-show`]);
    if (doUpdate(v[`${prefix}description`])) output[`${prefix}nwp_description`] = v[`${prefix}description`];
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: nwpNameFix completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

const macroColorUpdate = async (current_version, final_version) => {
  const [idnwps, idweapons, idabilities, idspells] = await Promise.all([
    getSectionIDsAsync('repeating_nonweaponproficiencies'),
    getSectionIDsAsync('repeating_weapon'),
    getSectionIDsAsync('repeating_ability'),
    getSectionIDsAsync('repeating_spells'),
  ]);
  const attrsNWP = idnwps.map((id) => `repeating_nonweaponproficiencies_${id}_nwp_macro_text`);
  const attrsWeapon = idweapons.map((id) => `repeating_weapon_${id}_weapon_macro_text`);
  const attrsAbility = idabilities.map((id) => `repeating_ability_${id}_ability_macro_text`);
  const attrsSpells = idspells.map((id) => `repeating_spells_${id}_spell_macro_text`);
  const v = await getAttrsAsync([...attrsNWP, ...attrsWeapon, ...attrsAbility, ...attrsSpells]);
  const output = {};
  const replacements = {
    nwp_old: '&{template:general} {{name=@{character_name}}}',
    nwp_new: '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}}',
    wpn_old: '&{template:attacks} {{name=@{character_name}}}',
    wpn_new: '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}}',
    abl_old: '&{template:general} {{name=@{character_name}}}',
    abl_new: '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}}',
    spl_old: '&{template:general} {{name=@{character_name}}}',
    spl_new: '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}}',
  };
  const processReplacements = (ids, fieldPrefix, oldKey, newKey) => {
    ids.forEach((id) => {
      let actualAttr = '';
      if (fieldPrefix.includes('nonweapon')) {
        actualAttr = `repeating_nonweaponproficiencies_${id}_nwp_macro_text`;
      } else if (fieldPrefix.includes('weapon')) {
        actualAttr = `repeating_weapon_${id}_weapon_macro_text`;
      } else if (fieldPrefix.includes('ability')) {
        actualAttr = `repeating_ability_${id}_ability_macro_text`;
      } else if (fieldPrefix.includes('spells')) {
        actualAttr = `repeating_spells_${id}_spell_macro_text`;
      }
      if (v[actualAttr]) {
        output[actualAttr] = v[actualAttr].replace(oldKey, newKey);
      }
    });
  };
  processReplacements(idnwps, 'repeating_nonweaponproficiencies_', replacements.nwp_old, replacements.nwp_new);
  processReplacements(idweapons, 'repeating_weapon_', replacements.wpn_old, replacements.wpn_new);
  processReplacements(idabilities, 'repeating_ability_', replacements.abl_old, replacements.abl_new);
  processReplacements(idspells, 'repeating_spells_', replacements.spl_old, replacements.spl_new);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: colorUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: Auto Calc Ability rows
const stat_functions = async () => {
  await strengthCalcs();
  await intelligenceCalcs();
  await wisdomCalcs();
  await dexterityCalcs();
  await constitutionCalcs();
  await charismaCalcs();
};

const autoCalcAbilityRows = async (current_version, final_version) => {
  const output = {};
  await stat_functions();
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: autoCalcAbilityRows completed`);
  await setAttrsAsync(output);
  return await versionator(current_version, final_version);
};

// One-time update: Auto Calc Save rows
const autoCalcSaveRows = async (current_version, final_version) => {
  const output = {};
  const migrate = 1;
  await saveparalysispoisondeathCalc(migrate);
  await savepetrificationpolymorphCalc(migrate);
  await saverodsstaveswandsCalc(migrate);
  await savebreathweaponsCalc(migrate);
  await savespellsCalc(migrate);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: autoCalcSaveRows(migrate) completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: Auto Calc Thief rows
const autoCalcThiefRows = async (current_version, final_version) => {
  const output = {};
  const migrate = 1;
  await pickpocketsCalc(migrate);
  await openlocksCalc(migrate);
  await findtrapsCalc(migrate);
  await movequietlyCalc(migrate);
  await hideinshadowsCalc(migrate);
  await hearnoiseCalc(migrate);
  await climbwallsCalc(migrate);
  await readlanguagesCalc(migrate);
  await thiefmiscCalc();
  await thiefmisc1Calc();
  await thiefmisc2Calc();
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: autoCalcThiefRows(migrate) completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// Remove @{weapon_whisper_to_hit}
const removeWhisper = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.map((id) => `repeating_weapon_${id}_weapon_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const macrodefault =
    '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{attack1=[[1d20 + @{weapon_tohitbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{To Hit Modifier?|0}[MOD] ]]}} {{damage1vsSM=[[@{weapon_damagesmallmedium} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{damage1vsL=[[@{weapon_damagelarge} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{WeaponNotes=@{weapon_notes}}} @{weapon_whisper_to_hit}';

  _.each(idArray, (id) => {
    const attrName = `repeating_weapon_${id}_weapon_macro_text`;
    const macrotext = v[attrName] || macrodefault;
    // Clean up the whisper attribute.
    // Added \s* to the regex to catch any extra spaces before the attribute.
    output[attrName] = macrotext.replace(/\s*@{weapon_whisper_to_hit}/g, '');
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: removeWhisper completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// migrate HP
const migrateHP = async (current_version, final_version) => {
  const v = await getAttrsAsync(['hitpoints_max', 'hitpoints_1_class', 'hitpoints_2_class', 'hitpoints_3_class']);
  const output = {};
  const hitPointsMax = int(v.hitpoints_max);
  const hitpoints_1_class = float(v.hitpoints_1_class).toFixed(2);
  const hitpoints_2_class = float(v.hitpoints_2_class).toFixed(2);
  const hitpoints_3_class = float(v.hitpoints_3_class).toFixed(2);
  const totalClassHP = Math.max(0, hitpoints_1_class) + Math.max(0, hitpoints_2_class) + Math.max(0, hitpoints_3_class);

  // If older sheet has no HP per class but has a total max, migrate it to class 1
  if (totalClassHP === 0 && hitPointsMax > 0) {
    output.hitpoints_1_class = hitPointsMax;
  }
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: migrate HP completed`);
  await setAttrsAsync(output, {silent: true});
  if (typeof calcHP === 'function') {
    await calcHP();
  }
  return await versionator(current_version, final_version);
};

// migrate AC
const migrateAC = async (current_version, final_version) => {
  const v = await getAttrsAsync(['armorclass', 'armortype_ac', 'armorclass_total', 'armorbonus', 'armorshield']);
  const output = {};
  const recalc = 0;
  let armorClass = int(v.armorclass);
  const armortypeAC = int(v.armortype_ac);
  const armorShield = v.armorshield;
  // older sheet will have default value for armortypeAC. AC s/b better than 10
  if (armorShield) {
    if (armortypeAC === 10 && armorClass < 10) {
      armorClass += 1;
      output.armortype_ac = armorClass;
      output.armortype_base = armorClass;
      output.armortype_worn = 1;
      output.armortype_carried = 1;
      output.armorshield_ac = -1;
      output.armorshield_base = -1;
      output.armorshield_worn = 1;
      output.armorshield_carried = 1;
    }
  } else if (armortypeAC === 10 && armorClass < 10) {
    output.armortype_ac = armorClass;
    output.armortype_base = armorClass;
    output.armortype_worn = 1;
    output.armortype_carried = 1;
  }
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: Migrate AC completed`);
  await setAttrsAsync(output, {silent: true});
  if (typeof calcAC === 'function') {
    await calcAC(recalc);
  }
  return await versionator(current_version, final_version);
};

// update Weapon macro-text ONLY IF they haven't been edited.
// Tests against previous macro-text changes back to v1.58
const weaponMacroUpdate = async (current_version, final_version) => {
  console.trace('weaponMacroUpdate called');
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.map((id) => `repeating_weapon_${id}_weapon_macro_text`);
  const v = await getAttrsAsync(['default_attack_macro_text', ...fields]);
  const output = {};
  const replacements = {
    weapon_old:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{attack1=[[1d20 + @{weapon_tohitbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{To Hit Modifier?|0}[MOD] ]]}} {{damage1vsSM=[[@{weapon_damagesmallmedium} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{damage1vsL=[[@{weapon_damagelarge} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{WeaponNotes=@{weapon_notes}}}',
    weapon_old_v2:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{attack1=[[1d20 + @{weapon_tohitbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{To Hit Modifier?|0}[MOD]) ]]}} {{damage1vsSM=[[@{weapon_damagesmallmedium} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{damage1vsL=[[@{weapon_damagelarge} + @{weapon_attackdmgbonus}[BON] + @{weapon_magicbonus}[MAG] + ?{Damage Modifier?|0}[MOD] ]]}} {{WeaponNotes=@{weapon_notes}}}',
    weapon_old_v3:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + @{weapon_backstab_bonus}[BACKSTAB] + @{weapon_tohitbonus}[HIT_BON] + @{weapon_prof_pen}[PROF_PEN] + @{weapon_dual_pen}[DUAL_PEN]+ @{weapon_magicbonus}[MAG_BON] + ?{To Hit Modifier?|0}[MISC_MOD] ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} @{weapon_tohitacadj}',
    weapon_old_v4:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + @{weapon_backstab_bonus}[BACKSTAB] + @{weapon_tohitbonus}[HIT_BON] + @{weapon_prof_pen}[PROF_PEN] + @{weapon_dual_pen}[DUAL_PEN]+ @{weapon_magicbonus}[MAG_BON] + ?{To Hit Modifier?|0}[MISC_MOD] ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{critdamagevsSMchatmenu=@{weapon_critdamagesmallmedium_chat_menu}}} {{critdamagevsLchatmenu=@{weapon_critdamagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} {{crit=@{toggle_critdamage}}} @{weapon_tohitacadj}',
    weapon_old_v5:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + @{weapon_backstab_bonus}[BACKSTAB] + @{weapon_tohitbonus}[HIT_BON] + @{weapon_prof_pen}[PROF_PEN] + @{weapon_dual_pen}[DUAL_PEN]+ @{weapon_magicbonus}[MAG_BON] + ?{To Hit Modifier?|0}[MISC_MOD] ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{critdamagevsSMchatmenu=@{weapon_critdamagesmallmedium_chat_menu}}} {{critdamagevsLchatmenu=@{weapon_critdamagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} {{ammo=[[ @{weapon_ammo} ]]/[[ @{weapon_ammo|max} ]]}} {{crit=@{toggle_critdamage}}} @{weapon_tohitacadj}',
    weapon_old_v6:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + @{weapon_backstab_bonus}[BACKSTAB] + @{weapon_tohitbonus}[HIT_BON] + @{weapon_prof_pen}[PROF_PEN] + @{weapon_dual_pen}[DUAL_PEN]+ @{weapon_magicbonus}[MAG_BON] + ?{To Hit Modifier?|0}[MISC_MOD] ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{critdamagevsSMchatmenu=@{weapon_critdamagesmallmedium_chat_menu}}} {{critdamagevsLchatmenu=@{weapon_critdamagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} {{ammo=[[ @{weapon_ammo} ]]/[[ @{weapon_ammo|max} ]]}} {{crit=[[ @{toggle_critdamage} ]]}} @{weapon_tohitacadj}',
    // pre-CRP
    weapon_old_v7:
      '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + ( @{weapon_backstab_bonus}[BACKSTAB] ) + ( @{weapon_tohitbonus}[HIT_BON] ) + ( @{weapon_prof_pen}[PROF_PEN] ) + ( @{weapon_dual_pen}[DUAL_PEN] ) + ( @{weapon_magicbonus}[MAG_BON] ) + ( ?{To Hit Modifier?|0}[MISC_MOD] ) ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{critdamagevsSMchatmenu=@{weapon_critdamagesmallmedium_chat_menu}}} {{critdamagevsLchatmenu=@{weapon_critdamagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} {{ammo=[[ @{weapon_ammo} ]]/[[ @{weapon_ammo|max} ]]}} {{crit=[[ @{toggle_critdamage} ]]}} @{weapon_tohitacadj}',
    // newest/latest version of the attack macro
    weapon_current: attackMacroDefault,
  };
  const oldVersions = [
    replacements.weapon_old,
    replacements.weapon_old_v2,
    replacements.weapon_old_v3,
    replacements.weapon_old_v4,
    replacements.weapon_old_v5,
    replacements.weapon_old_v6,
    replacements.weapon_old_v7,
  ];
  // check and update all existing attacks
  _.each(idArray, (id) => {
    const attrName = `repeating_weapon_${id}_weapon_macro_text`;
    if (oldVersions.includes(v[attrName])) {
      output[attrName] = replacements.weapon_current;
    }
  });
  // ensures that the on-sheet default also gets updated
  if (oldVersions.includes(v.default_attack_macro_text)) {
    output.default_attack_macro_text = replacements.weapon_current;
  }

  output.sheet_version = current_version;
  clog(`VERSION UPDATE: weaponMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// update Special Ability macro-text ONLY IF they haven't been edited. Tests against v1.58 macro-text
const abilityMacroUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_ability');
  const fields = idArray.map((id) => `repeating_ability_${id}_ability_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const replacements = {
    ability_old:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{freetext=@{ability_short_description} @{ability_description}}}',
    ability_old_v2:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll= [[ @{ability_die} + @{ability_mod}[MOD] ]]}} {{freetext=@{ability_short_description} @{ability_description}}} {{uses=@{ability_current}}} {{uses_max=@{ability_current|max}}}',
    ability_old_v3:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll= [[ @{ability_die} + @{ability_mod}[MOD] ]]}} {{freetext=@{ability_short_description} @{ability_description}}} {{uses=@{ability_current}}} {{uses_max=[[ @{ability_current|max} ]]}} {{effect_type=@{ability_effect_type}}} {{spell_level=@{ability_level}}} {{casting_time=@{ability_ct}}} {{range=@{ability_range}}} {{saving_throw=@{ability_save}}} {{area_of_effect=@{ability_aoe}}} {{save_type=@{ability_save_type}}}',
    ability_old_v4:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll= [[ @{ability_die} + @{ability_mod}[MOD] ]]}} {{freetext=@{ability_short_description} @{ability_description}}} {{uses=@{ability_current}}} {{uses_max=[[ @{ability_current|max} ]]}} {{effect_type=@{ability_effect_type}}} {{spell_level=@{ability_level}}} {{casting_time=@{ability_ct}}} {{range=@{ability_range}}} {{duration=@{ability_duration}}} {{saving_throw=@{ability_save}}} {{area_of_effect=@{ability_aoe}}} {{save_type=@{ability_save_type}}}',
    ability_old_v5:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll= [[ @{ability_die} + @{ability_mod}[MOD] ]]}} {{link=@{ability_link}}} {{freetext=@{ability_short_description} @{ability_description}}} {{uses=@{ability_current}}} {{uses_max=[[@{ability_current|max}]]}} {{effect_type=@{ability_effect_type}}} {{spell_level=@{ability_level}}} {{casting_time=@{ability_ct}}} {{range=@{ability_range}}} {{duration=@{ability_duration}}} {{saving_throw=@{ability_save}}} {{area_of_effect=@{ability_aoe}}} {{save_type=@{ability_save_type}}}',
    ability_old_v6:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll= [[ 0 + @{ability_die} + @{ability_mod}[MOD] ]]}} {{link=@{ability_link}}} {{freetext=@{ability_short_description} @{ability_description}}} {{uses=@{ability_current}}} {{uses_max=[[ 0 + @{ability_current|max} ]]}} {{effect_type=@{ability_effect_type}}} {{spell_level=@{ability_level}}} {{casting_time=@{ability_ct}}} {{range=@{ability_range}}} {{duration=@{ability_duration}}} {{saving_throw=@{ability_save}}} {{area_of_effect=@{ability_aoe}}} {{save_type=@{ability_save_type}}}',
    ability_current:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Special Ability: @{ability_name}}} {{roll=[[ 0 + @{ability_die} + @{ability_mod}[MOD] ]]}} {{link=@{ability_link}}} {{freetext=@{ability_short_description} @{ability_description}}}{{usesTracking=[[0]]}} {{uses=[[0]]}} {{usesMax=[[0]]}} {{usesRaw=@{ability_current}/@{ability_current|max}}} {{effect_type=@{ability_effect_type}}} {{spell_level=@{ability_level}}} {{casting_time=@{ability_ct}}} {{range=@{ability_range}}} {{duration=@{ability_duration}}} {{saving_throw=@{ability_save}}} {{area_of_effect=@{ability_aoe}}} {{save_type=@{ability_save_type}}}',
  };
  // Create a list of all old versions for easier checking
  const oldVersions = [
    replacements.ability_old,
    replacements.ability_old_v2,
    replacements.ability_old_v3,
    replacements.ability_old_v4,
    replacements.ability_old_v5,
    replacements.ability_old_v6,
  ];
  _.each(idArray, (id) => {
    const attrName = `repeating_ability_${id}_ability_macro_text`;
    const currentText = v[attrName];

    // If the macro text matches any of the known old default versions, update it
    if (oldVersions.includes(currentText)) {
      output[attrName] = replacements.ability_current;
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: abilityMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// update NWP macro-text ONLY IF they haven't been edited. Tests against v1.58 macro-text
const nwpMacroUpdate2 = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_nonweaponproficiencies');
  const fields = idArray.map((id) => `repeating_nonweaponproficiencies_${id}_nwp_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const replacements = {
    nwp_old:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{nwp_name}}} {{Proficiency Check=[[ 1d20 + [[@{nwp_modifier}]][MOD] + [[?{Additional modifier?|0}]][MOD] ]] vs [[ @{nwp_attribute}[ATTR] ]]}}{{freetext=@{nwp_short_description}}}',
    nwp_old_v2:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{nwp_name}}} {{roll_low=[[ 1d20 + [[ @{nwp_modifier} ]][MOD] + [[ ?{Modifier?|0} ]][MOD] ]]}} {{roll_target=[[ @{nwp_attribute}[ATTR] ]]}} {{mod_applied=[[ ?{Modifier?|0} ]]}} {{NWP Mod Applied=[[ @{nwp_modifier} ]]}} {{freetext=@{nwp_short_description}}}',
    nwp_current:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Non Weapon Proficiency: @{nwp_name}}} {{roll_low=[[ 1d20 + [[ @{nwp_modifier} ]][MOD] + [[ ?{Modifier?|0} ]][MOD] ]]}} {{roll_target=[[ @{nwp_attribute}[ATTR] ]]}} {{mod_applied=[[ ?{Modifier?|0} ]]}} {{nwp_mod_applied=[[ @{nwp_modifier} ]]}} {{link=@{nwp_link}}} {{freetext=@{nwp_short_description} @{nwp_description}}}',
  };
  const oldVersions = [replacements.nwp_old, replacements.nwp_old_v2];
  _.each(idArray, (id) => {
    const attrName = `repeating_nonweaponproficiencies_${id}_nwp_macro_text`;
    const currentText = v[attrName];

    // If the macro text matches any known old default, update it
    if (oldVersions.includes(currentText)) {
      output[attrName] = replacements.nwp_current;
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: nwpMacroUpdate2 completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// update Spells macro-text ONLY IF they haven't been edited. Tests against v1.58 macro-text
const spellsMacroUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_spells');
  const fields = idArray.map((id) => `repeating_spells_${id}_spell_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const replacements = {
    spell_old:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Casts: @{spell_name}}} {{Level:=@{spell_level}}} {{Range:=@{spell_range}}} {{Duration:=@{spell_duration}}} {{AOE:=@{spell_aoe}}} {{Comp:=@{spell_components}}} {{CT:=@{spell_ct}}} {{Save:=@{spell_save}}} {{freetext=@{spell_description}}}',
    spell_old_v2:
      '&{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Casts: @{spell_name}}} {{Range:=@{spell_range}}} {{Duration:=@{spell_duration}}} {{AOE:=@{spell_aoe}}} {{Save:=@{spell_save}}}',
    spell_old_v3:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Casts: @{spell_name}}} {{school=@{spell_school}}} {{spell_level=@{spell_level}}} {{range=@{spell_range}}} {{duration=@{spell_duration}}} {{area_of_effect=@{spell_aoe}}} {{components=@{spell_components}}} {{casting_time=@{spell_ct}}} {{saving_throw=@{spell_save}}} {{freetext=@{spell_description}}}',
    spell_current:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Casts: @{spell_name}}} {{school=@{spell_school}}} {{spell_level=@{spell_level}}} {{spell_class=@{spell_caster_class_name}}} {{spell_class_level=@{spell_caster_class_level}}} {{range=@{spell_range}}} {{duration=@{spell_duration}}} {{area_of_effect=@{spell_aoe}}} {{components=@{spell_components}}} {{casting_time=@{spell_ct}}} {{saving_throw=@{spell_save}}} {{save_type=@{spell_save_type}}} {{link=@{spell_link}}} {{freetext=@{spell_description}}}',
  };
  const oldVersions = [replacements.spell_old, replacements.spell_old_v2, replacements.spell_old_v3];
  _.each(idArray, (id) => {
    const attrName = `repeating_spells_${id}_spell_macro_text`;
    const currentText = v[attrName];

    // Check if current text is one of the unedited defaults
    if (oldVersions.includes(currentText)) {
      output[attrName] = replacements.spell_current;
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: spellsMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// update Equipment macro-text ONLY IF they haven't been edited. Tests against v1.641 macro-text
const equipmentMacroUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_equipment');
  const fields = idArray.map((id) => `repeating_equipment_${id}_equipment_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const replacements = {
    equipment_old:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Item/Equipment: @{equipment_item}}} {{freetext=@{equipment_description}}} {{quantity= @{equipment_quantity}}} {{quantity_max=@{equipment_quantity|max}}} {{uses=@{equipment_current}}} {{uses_max=[[ @{equipment_current|max} ]]}}',
    equipment_old_v2:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Item/Equipment: @{equipment_item}}} {{link=@{equipment_link}}} {{freetext=@{equipment_description}}} {{quantity=@{equipment_quantity}}} {{quantity_max=@{equipment_quantity|max}}} {{uses=@{equipment_current}}} {{uses_max=[[ @{equipment_current|max} ]]}}',
    equipment_current:
      '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Item/Equipment: @{equipment_item}}} {{link=@{equipment_link}}} {{freetext=@{equipment_description}}} {{usesTracking=[[0]]}} {{uses=[[0]]}} {{usesMax=[[0]]}} {{usesRaw=@{equipment_current}/@{equipment_current|max}}} {{quantityTracking=[[0]]}} {{quantity=[[0]]}} {{quantityMax=[[0]]}} {{quantityRaw=@{equipment_quantity}/@{equipment_quantity|max}}}',
  };
  const oldVersions = [replacements.equipment_old, replacements.equipment_old_v2];
  // check and update all existing equipment
  _.each(idArray, (id) => {
    const attrName = `repeating_equipment_${id}_equipment_macro_text`;
    if (oldVersions.includes(v[attrName])) {
      output[attrName] = replacements.equipment_current;
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: equipmentMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: formats and sets range fields
const updateRange = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [
    `repeating_weapon_${id}_weapon_range`,
    `repeating_weapon_${id}_weapon_range_short`,
    `repeating_weapon_${id}_weapon_range_medium`,
    `repeating_weapon_${id}_weapon_range_long`,
    `repeating_weapon_${id}_weapon_attack_type`,
    `repeating_weapon_${id}_weapon_range_error`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const prefix = `repeating_weapon_${id}_`;

    // attack types selector: melee=0, ranged=1, touch=2, ranged_touch=3
    const thisType = int(v[`${prefix}weapon_attack_type`]);

    // Skip if melee or touch
    if (thisType === 0 || thisType === 2) return;

    let thisRange = v[`${prefix}weapon_range`] || '';

    // Clean string: remove quotes and normalize separators to commas
    const cleanRange = thisRange.replace(/['"]/g, '');
    const thisRangeArray = cleanRange
      .replace(/[\/\s\-]/g, ',')
      .split(',')
      .filter((i) => i !== '');

    const thisRangeShort = Number(thisRangeArray[0]);
    let thisRangeMedium = Number(thisRangeArray[1]);
    let thisRangeLong = Number(thisRangeArray[2]);

    // If only a single number is entered, make it Long (e.g., Manticore spikes)
    if (thisRangeArray.length === 1 && !isNaN(thisRangeShort)) {
      thisRangeMedium = thisRangeShort;
      thisRangeLong = thisRangeShort;
    }

    // Validation and Assignment
    const isShortValid = !isNaN(thisRangeShort);
    const isMedValid = !isNaN(thisRangeMedium);
    const isLongValid = !isNaN(thisRangeLong);

    output[`${prefix}weapon_range_short`] = isShortValid ? thisRangeShort : 0;
    output[`${prefix}weapon_range_medium`] = isMedValid ? thisRangeMedium : 0;
    output[`${prefix}weapon_range_long`] = isLongValid ? thisRangeLong : 0;

    // Error logic: if any part fails to parse, or if input was empty
    if (isShortValid && isMedValid && isLongValid) {
      output[`${prefix}weapon_range_error`] = 1; // 1 appears to be "success/valid" based on your logic
    } else {
      output[`${prefix}weapon_range_error`] = thisRange === '' ? 1 : 0;
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: updateRange completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: replace @{weapon_attack_type_pen} with @{weapon_dual_pen} in attack macro-text
const updateAttackTypeMacro = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.map((id) => `repeating_weapon_${id}_weapon_macro_text`);
  const v = await getAttrsAsync(fields);
  const output = {};
  const macrodefault =
    '&{template:attacks} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=@{weapon_name}}} {{dual=@{weapon_dual}}} {{attack1=[[ 1d20 + @{weapon_backstab_bonus}[BACKSTAB] + @{weapon_tohitbonus}[HIT_BON] + @{weapon_prof_pen}[PROF_PEN] + @{weapon_dual_pen}[DUAL_PEN]+ @{weapon_magicbonus}[MAG_BON] + ?{To Hit Modifier?|0}[MISC_MOD] ]]}} {{damagevsSMchatmenu=@{weapon_damagesmallmedium_chat_menu}}} {{damagevsLchatmenu=@{weapon_damagelarge_chat_menu}}} {{WeaponNotes=@{weapon_notes}}} {{backstab=[[ @{weapon_backstab_mult} ]]}} {{damagetype=@{weapon_attackdmgtype}}} {{rate=@{weapon_rateoffire}}} {{range=@{weapon_range}}} {{length=@{weapon_length}}} {{space=@{weapon_space}}} {{speed=@{weapon_speed}}} @{weapon_tohitacadj}';
  _.each(idArray, (id) => {
    const attrName = `repeating_weapon_${id}_weapon_macro_text`;
    let macrotext = v[attrName] || macrodefault;

    // Perform both replacements sequentially on the same string
    macrotext = macrotext.replace(/@{weapon_attack_type_pen}/g, '@{weapon_dual_pen}').replace(/{{attacktype=@{weapon_attack_type}}} /g, '');
    output[attrName] = macrotext;
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: updateAttackTypeMacro completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: set MonsterHD from hitdice
const monsterHD = async (current_version, final_version) => {
  const v = await getAttrsAsync(['hitdice', 'monsterHD']);
  const output = {};
  const monsterHD_value = v.monsterHD;
  const hitDice_value = v.hitdice;
  if (monsterHD_value === '' || monsterHD_value === undefined) {
    output.monsterHD = hitDice_value;
  }
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: monsterHD completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: clear old armor details fields that have been removed
const clearArmorOther = async (current_version, final_version) => {
  const output = {};
  output.armorother_cost = 0;
  output.armorother2_cost = 0;
  output.armorother3_cost = 0;
  output.armorother4_cost = 0;
  output.armorother5_cost = 0;
  output.armorother6_cost = 0;
  output.armorother_weight = 0;
  output.armorother2_weight = 0;
  output.armorother3_weight = 0;
  output.armorother4_weight = 0;
  output.armorother5_weight = 0;
  output.armorother6_weight = 0;
  output.armorother_carried = 0;
  output.armorother2_carried = 0;
  output.armorother3_carried = 0;
  output.armorother4_carried = 0;
  output.armorother5_carried = 0;
  output.armorother6_carried = 0;
  output.armorother_bulk = 0;
  output.armorother2_bulk = 0;
  output.armorother3_bulk = 0;
  output.armorother4_bulk = 0;
  output.armorother5_bulk = 0;
  output.armorother6_bulk = 0;
  clog(`VERSION UPDATE: clearArmorOther completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// combines all Armor Details attrs and their row id's
const armorIDsAndAttrs = armorAttrs.concat(armorRowIDs);

// armorAttrs & attrs pull from global arrays from above
const armorDetailsRow = [
  {armorType: 'unarmored', syncedID: 'unarmored_row_id', typeValue: 0, defaultAC: 10, armorAttrs: 'unarmoredAttrs', attrs: unarmoredAttrs},
  {armorType: 'armortype', syncedID: 'armortype1_row_id', typeValue: 1, defaultAC: 10, armorAttrs: 'armor1Attrs', attrs: armor1Attrs},
  {armorType: 'armortype2', syncedID: 'armortype2_row_id', typeValue: 2, defaultAC: 10, armorAttrs: 'armor2Attrs', attrs: armor2Attrs},
  {armorType: 'armorshield', syncedID: 'armorshield_row_id', typeValue: 3, defaultAC: 0, armorAttrs: 'shieldAttrs', attrs: shieldAttrs},
  {armorType: 'armorhelmet', syncedID: 'armorhelmet_row_id', typeValue: 4, defaultAC: 10, armorAttrs: 'helmetAttrs', attrs: helmetAttrs},
  {armorType: 'armorother', syncedID: 'armorother1_row_id', typeValue: 5, defaultAC: 10, armorAttrs: 'other1Attrs', attrs: other1Attrs},
  {armorType: 'armorother2', syncedID: 'armorother2_row_id', typeValue: 6, defaultAC: 0, armorAttrs: 'other2Attrs', attrs: other2Attrs},
  {armorType: 'armorother3', syncedID: 'armorother3_row_id', typeValue: 7, defaultAC: 0, armorAttrs: 'other3Attrs', attrs: other3Attrs},
  {armorType: 'armorother4', syncedID: 'armorother4_row_id', typeValue: 8, defaultAC: 0, armorAttrs: 'other4Attrs', attrs: other4Attrs},
  {armorType: 'armorother5', syncedID: 'armorother5_row_id', typeValue: 9, defaultAC: 0, armorAttrs: 'other5Attrs', attrs: other5Attrs},
  {armorType: 'armorother6', syncedID: 'armorother6_row_id', typeValue: 10, defaultAC: 0, armorAttrs: 'other6Attrs', attrs: other6Attrs},
];

// sync armor changes between Armor Details and repeating_equipment
const syncArmorToEquipment = async (id, attr, row_removed, migrate) => {
  // Normalize id for internal logic, but keep a mixed-case version for prefix.
  // null = change came from Armor Details.
  let targetID = id && id !== '0' ? id : null;
  let id_low = targetID ? targetID.toLowerCase() : null;
  const v = await getAttrsAsync(armorIDsAndAttrs);
  const output = {};
  // Map an array of currently linked IDs from the 11 static armor slots
  const idArray = armorDetailsRow.map((row) => (v[row.syncedID] ? v[row.syncedID].toString().toLowerCase() : '0'));
  function matchAttr(attrToCheck) {
    const arrays = {unarmoredAttrs, armor1Attrs, armor2Attrs, shieldAttrs, helmetAttrs, other1Attrs, other2Attrs, other3Attrs, other4Attrs, other5Attrs, other6Attrs};
    const matchingArray = Object.entries(arrays).find(([arrayName, array]) => array.includes(attrToCheck));
    return matchingArray ? matchingArray[0] : null;
  }
  // match the attr changed to the specific armor row
  const matchingArray = matchAttr(attr);
  // clog(`syncArmorToEquipment: id_low:${id_low} ${id_low === null ? `Sync '${attr}' from Armor Details` : 'Sync from repeating_equipment'}\n null means Δ came from Armor Details`);
  // clog(`syncArmorToEquipment: row_removed?:${row_removed} ${row_removed ? 'Row removed' : 'Row not removed'}`);

  // If change originated in Armor Details (id_low is null), resolve the target ID from the slot index
  if (id_low === null && matchingArray) {
    const slotIndex = armorDetailsRow.findIndex((s) => s.armorAttrs === matchingArray);
    if (slotIndex !== -1) id_low = idArray[slotIndex];
  }
  // Iterate through each armor row configuration
  armorDetailsRow.forEach((row, index) => {
    const currentRowID = idArray[index];
    // Determine if this specific slot iteration needs to run
    const isTriggeringRow = matchingArray === row.armorAttrs || id_low === currentRowID || migrate;
    if (isTriggeringRow) {
      // Prioritize the raw, mixed-case ID from the sheet for the Roll20 prefix
      const rawIdFromSheet = v[row.syncedID];
      const rowId = rawIdFromSheet && rawIdFromSheet !== '0' ? rawIdFromSheet : targetID || currentRowID;
      if (rowId === '0') return; // Ignore empty rows with no data

      const itemName = (v[row.armorType] || '').trim();
      const hasExistingID = currentRowID.length === 20;
      // Handle Update || Creation
      // don't update a row that is being deleted
      if (!row_removed && (itemName || (matchingArray === null && hasExistingID))) {
        const rowId = v[row.syncedID] ? v[row.syncedID] : hasExistingID ? currentRowID : generateUniqueRowID().toLowerCase();
        if (!hasExistingID) {
          output[row.syncedID] = rowId;
          output[`repeating_equipment_${rowId}_equipment_sync_armor_flag`] = 1;
          // clog(`syncArmorToEquipment: repeating Armor does not exist. Creating ${row.armorType}: ${rowId}`);
        }
        // set repeating row
        const prefix = `repeating_equipment_${rowId}_`;
        // clog(`syncArmorToEquipment: Syncing Row: ${rowId} for ${row.armorType}`);
        output[`${prefix}equipment_type`] = 2;
        output[`${prefix}equipment_armor_type`] = row.typeValue;
        output[`${prefix}equipment_item`] = itemName;
        output[`${prefix}equipment_armor_worn`] = int(v[`${row.armorType}_worn`]);
        output[`${prefix}equipment_armor_ac`] = int(v[`${row.armorType}_ac`]);
        output[`${prefix}equipment_armor_base`] = int(v[`${row.armorType}_base`]);
        output[`${prefix}equipment_armor_bulk`] = int(v[`${row.armorType}_bulk`]);
        output[`${prefix}equipment_weight`] = int(v[`${row.armorType === 'armortype' ? 'armor' : row.armorType}_weight`]);
        output[`${prefix}equipment_cost`] = int(v[`${row.armorType === 'armortype' ? 'armor' : row.armorType}_cost`]);
        if (v[`${row.armorType}_magic`] !== undefined) output[`${prefix}equipment_armor_magic`] = v[`${row.armorType}_magic`];
        if (v[`${row.armorType}_mod`] !== undefined) output[`${prefix}equipment_armor_mod`] = v[`${row.armorType}_mod`];
        if (int(v[`${row.armorType}_worn`]) === 1 && int(v[`${row.armorType}_carried`]) === 0) {
          output[`${prefix}equipment_carried_select`] = 1;
          output[`${row.armorType}_carried`] = 1;
        } else {
          output[`${prefix}equipment_carried_select`] = int(v[`${row.armorType}_carried`]);
        }
        // clog(`syncArmorToEquipment: Syncing ${row.armorType} to repeating row: ${rowId}`);
      } else if (hasExistingID && (row_removed || !itemName)) {
        // Handle attribute reset and removal of the equipment row
        // ... reset logic ...
        output[row.syncedID] = '0';
        output[row.armorType] = '';
        output[`${row.armorType}_worn`] = row.armorType === 'unarmored' ? 1 : 0;
        output[`${row.armorType}_ac`] = row.defaultAC;
        output[`${row.armorType}_base`] = row.defaultAC;
        output[`${row.armorType}_carried`] = 1;
        if (v[`${row.armorType}_magic`] !== undefined) output[`${row.armorType}_magic`] = 0;
        if (v[`${row.armorType}_mod`] !== undefined) output[`${row.armorType}_mod`] = 0;
        if (v[`${row.armorType}_bulk`] !== undefined) output[`${row.armorType}_bulk`] = 0;
        // user cleared the name, delete the equipment row.
        if (id_low === currentRowID && !row_removed) {
          removeRepeatingRow(`repeating_equipment_${id_low}`);
          // clog(`syncArmorToEquipment: Name cleared or row removed. Deleting repeating_equipment_${id_low} and resetting static fields.`);
        }
      }
    }
  });
  await setAttrsAsync(output, {silent: true});
  // clog(`Final Output Sent to setAttrs: ${JSON.stringify(output)}`);
  await refreshArmorDetailsArray(id_low);
  await calcAC();
};

// One-time update:  migrate Armor Details to repeating_equipment
const migrateArmorDetails = async (current_version, final_version) => {
  const output = {};
  const row_removed = 0;
  const migrate = 1;
  await syncArmorToEquipment(null, null, row_removed, migrate);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: migrateArmorDetails completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: sets all equipment default values
const setEquipmentUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_equipment');
  const fields = idArray.flatMap((id) => [
    `repeating_equipment_${id}_equipment_type`,
    `repeating_equipment_${id}_equipment_current`,
    `repeating_equipment_${id}_equipment_current_max`,
    `repeating_equipment_${id}_equipment_carried_select`,
    `repeating_equipment_${id}_equipment_carried`,
    `repeating_equipment_${id}_equipment_quantity`,
    `repeating_equipment_${id}_equipment_quantity_max`,
    `repeating_equipment_${id}_equipment_weight`,
    `repeating_equipment_${id}_equipment_cost`,
    `repeating_equipment_${id}_equipment_armor_type`,
    `repeating_equipment_${id}_equipment_armor_worn`,
    `repeating_equipment_${id}_equipment_armor_ac`,
    `repeating_equipment_${id}_equipment_armor_base`,
    `repeating_equipment_${id}_equipment_armor_magic`,
    `repeating_equipment_${id}_equipment_armor_mod`,
    `repeating_equipment_${id}_equipment_armor_bulk`,
    `repeating_equipment_${id}_equipment_macro_text`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const prefix = `repeating_equipment_${id}_`;

    // Numbers
    output[`${prefix}equipment_type`] = int(v[`${prefix}equipment_type`]);
    output[`${prefix}equipment_current`] = int(v[`${prefix}equipment_current`]);
    output[`${prefix}equipment_current_max`] = int(v[`${prefix}equipment_current_max`]);
    // Setting carried_select to carried value to preserve existing state
    output[`${prefix}equipment_carried_select`] = int(v[`${prefix}equipment_carried`]);
    output[`${prefix}equipment_carried`] = int(v[`${prefix}equipment_carried`]);
    output[`${prefix}equipment_quantity`] = float(v[`${prefix}equipment_quantity`]);
    output[`${prefix}equipment_quantity_max`] = float(v[`${prefix}equipment_quantity_max`]);
    output[`${prefix}equipment_weight`] = float(v[`${prefix}equipment_weight`]);
    output[`${prefix}equipment_cost`] = float(v[`${prefix}equipment_cost`]);
    output[`${prefix}equipment_armor_type`] = int(v[`${prefix}equipment_armor_type`]);
    output[`${prefix}equipment_armor_worn`] = int(v[`${prefix}equipment_armor_worn`]);
    output[`${prefix}equipment_armor_ac`] = int(v[`${prefix}equipment_armor_ac`]);
    output[`${prefix}equipment_armor_base`] = int(v[`${prefix}equipment_armor_base`]);
    output[`${prefix}equipment_armor_magic`] = int(v[`${prefix}equipment_armor_magic`]);
    output[`${prefix}equipment_armor_mod`] = int(v[`${prefix}equipment_armor_mod`]);
    output[`${prefix}equipment_armor_bulk`] = int(v[`${prefix}equipment_armor_bulk`]);

    // Strings
    output[`${prefix}equipment_macro_text`] = v[`${prefix}equipment_macro_text`];
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: setEquipmentUpdate completed for ${idArray.length} items.`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: sets all weapons default values
const setWeaponsUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [
    `repeating_weapon_${id}_weapon_attack_type`,
    `repeating_weapon_${id}_weapon_dual`,
    `repeating_weapon_${id}_weapon_whisper_to_hit`,
    `repeating_weapon_${id}_weapon_whisper_to_hit_select`,
    `repeating_weapon_${id}_weapon_dual_pen`,
    `repeating_weapon_${id}_weapon_backstab_var`,
    `repeating_weapon_${id}_weapon_tohitbonus`,
    `repeating_weapon_${id}_weapon_magicbonus`,
    `repeating_weapon_${id}_weapon_prof`,
    `repeating_weapon_${id}_weapon_backstab`,
    `repeating_weapon_${id}_weapon_backstab_bonus`,
    `repeating_weapon_${id}_weapon_backstab_mult`,
    `repeating_weapon_${id}_weapon_attackdmgbonus`,
    `repeating_weapon_${id}_weapon_num_attacks`,
    `repeating_weapon_${id}_weapon_quantity`,
    `repeating_weapon_${id}_weapon_ammo`,
    `repeating_weapon_${id}_weapon_ammo_max`,
    `repeating_weapon_${id}_weapon_weight`,
    `repeating_weapon_${id}_weapon_cost`,
    `repeating_weapon_${id}_weapon_range_short`,
    `repeating_weapon_${id}_weapon_range_medium`,
    `repeating_weapon_${id}_weapon_range_long`,
    `repeating_weapon_${id}_weapon_length`,
    `repeating_weapon_${id}_weapon_space`,
    `repeating_weapon_${id}_weapon_speed`,
    `repeating_weapon_${id}_weapon_misc`,
    `repeating_weapon_${id}_weapon_thac_adj0`,
    `repeating_weapon_${id}_weapon_thac_adj1`,
    `repeating_weapon_${id}_weapon_thac_adj2`,
    `repeating_weapon_${id}_weapon_thac_adj3`,
    `repeating_weapon_${id}_weapon_thac_adj4`,
    `repeating_weapon_${id}_weapon_thac_adj5`,
    `repeating_weapon_${id}_weapon_thac_adj6`,
    `repeating_weapon_${id}_weapon_thac_adj7`,
    `repeating_weapon_${id}_weapon_thac_adj8`,
    `repeating_weapon_${id}_weapon_thac_adj9`,
    `repeating_weapon_${id}_weapon_thac_adj10`,
    `repeating_weapon_${id}_weapon_macro_text`,
    `repeating_weapon_${id}_weapon_damagesmallmedium_chat_menu`,
    `repeating_weapon_${id}_weapon_damagelarge_chat_menu`,
    `repeating_weapon_${id}_weapon_damagesmallmedium_npc_chat_menu`,
    `repeating_weapon_${id}_weapon_damagelarge_npc_chat_menu`,
    `repeating_weapon_${id}_weapon_critdamagesmallmedium_chat_menu`,
    `repeating_weapon_${id}_weapon_critdamagelarge_chat_menu`,
    `repeating_weapon_${id}_weapon_critdamagesmallmedium_npc_chat_menu`,
    `repeating_weapon_${id}_weapon_critdamagelarge_npc_chat_menu`,
    `repeating_weapon_${id}_weapon_damage_chat_menu_npc`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const prefix = `repeating_weapon_${id}_`;
    // Numbers
    output[`${prefix}weapon_attack_type`] = int(v[`${prefix}weapon_attack_type`]);
    output[`${prefix}weapon_whisper_to_hit_select`] = int(v[`${prefix}weapon_whisper_to_hit_select`]);
    output[`${prefix}weapon_dual_pen`] = int(v[`${prefix}weapon_dual_pen`]);
    output[`${prefix}weapon_backstab_var`] = int(v[`${prefix}weapon_backstab_var`]);
    output[`${prefix}weapon_tohitbonus`] = int(v[`${prefix}weapon_tohitbonus`]);
    output[`${prefix}weapon_magicbonus`] = int(v[`${prefix}weapon_magicbonus`]);
    output[`${prefix}weapon_prof`] = int(v[`${prefix}weapon_prof`]);
    output[`${prefix}weapon_backstab`] = int(v[`${prefix}weapon_backstab`]);
    output[`${prefix}weapon_backstab_bonus`] = int(v[`${prefix}weapon_backstab_bonus`]);
    output[`${prefix}weapon_backstab_mult`] = int(v[`${prefix}weapon_backstab_mult`]);
    output[`${prefix}weapon_attackdmgbonus`] = int(v[`${prefix}weapon_attackdmgbonus`]);
    output[`${prefix}weapon_num_attacks`] = int(v[`${prefix}weapon_num_attacks`]);
    output[`${prefix}weapon_quantity`] = int(v[`${prefix}weapon_quantity`]);
    output[`${prefix}weapon_ammo`] = int(v[`${prefix}weapon_ammo`]);
    output[`${prefix}weapon_ammo_max`] = int(v[`${prefix}weapon_ammo_max`]);
    output[`${prefix}weapon_weight`] = int(v[`${prefix}weapon_weight`]);
    output[`${prefix}weapon_cost`] = int(v[`${prefix}weapon_cost`]);
    output[`${prefix}weapon_range_short`] = int(v[`${prefix}weapon_range_short`]);
    output[`${prefix}weapon_range_medium`] = int(v[`${prefix}weapon_range_medium`]);
    output[`${prefix}weapon_range_long`] = int(v[`${prefix}weapon_range_long`]);

    // THAC Adjs
    for (let i = 0; i <= 10; i++) {
      output[`${prefix}weapon_thac_adj${i}`] = int(v[`${prefix}weapon_thac_adj${i}`]);
    }

    // Strings/Misc
    output[`${prefix}weapon_dual`] = v[`${prefix}weapon_dual`];
    output[`${prefix}weapon_whisper_to_hit`] = v[`${prefix}weapon_whisper_to_hit`];
    // copy outside repeating_weapon for future access
    output.weapon_whisper_to_hit = v[`${prefix}weapon_whisper_to_hit`];
    output[`${prefix}weapon_length`] = v[`${prefix}weapon_length`];
    output[`${prefix}weapon_space`] = v[`${prefix}weapon_space`];
    output[`${prefix}weapon_speed`] = v[`${prefix}weapon_speed`];
    output[`${prefix}weapon_misc`] = v[`${prefix}weapon_misc`];
    output[`${prefix}weapon_macro_text`] = v[`${prefix}weapon_macro_text`];
    output[`${prefix}weapon_damagesmallmedium_chat_menu`] = v[`${prefix}weapon_damagesmallmedium_chat_menu`];
    output[`${prefix}weapon_damagelarge_chat_menu`] = v[`${prefix}weapon_damagelarge_chat_menu`];
    output[`${prefix}weapon_damagesmallmedium_npc_chat_menu`] = v[`${prefix}weapon_damagesmallmedium_npc_chat_menu`];
    output[`${prefix}weapon_damagelarge_npc_chat_menu`] = v[`${prefix}weapon_damagelarge_npc_chat_menu`];
    output[`${prefix}weapon_critdamagesmallmedium_chat_menu`] = v[`${prefix}weapon_critdamagesmallmedium_chat_menu`];
    output[`${prefix}weapon_critdamagelarge_chat_menu`] = v[`${prefix}weapon_critdamagelarge_chat_menu`];
    output[`${prefix}weapon_critdamagesmallmedium_npc_chat_menu`] = v[`${prefix}weapon_critdamagesmallmedium_npc_chat_menu`];
    output[`${prefix}weapon_critdamagelarge_npc_chat_menu`] = v[`${prefix}weapon_critdamagelarge_npc_chat_menu`];
    output[`${prefix}weapon_damage_chat_menu_npc`] = v[`${prefix}weapon_damage_chat_menu_npc`];
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: setWeaponsUpdate completed for ${idArray.length} items.`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: sets all NWP default values
const setNWPUpdate = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('nonweaponproficiencies');
  const fields = idArray.flatMap((id) => [
    `repeating_nonweaponproficiencies_${id}_nwp_attribute`,
    `repeating_nonweaponproficiencies_${id}_nwp_slots`,
    `repeating_nonweaponproficiencies_${id}_nwp_modifier`,
    `repeating_nonweaponproficiencies_${id}_nwp_macro_text`,
  ]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    // We map the values to ensure they exist and convert strings to numbers where needed
    output[`repeating_nonweaponproficiencies_${id}_nwp_attribute`] = v[`repeating_nonweaponproficiencies_${id}_nwp_attribute`];
    output[`repeating_nonweaponproficiencies_${id}_nwp_slots`] = int(v[`repeating_nonweaponproficiencies_${id}_nwp_slots`]);
    output[`repeating_nonweaponproficiencies_${id}_nwp_modifier`] = int(v[`repeating_nonweaponproficiencies_${id}_nwp_modifier`]);
    output[`repeating_nonweaponproficiencies_${id}_nwp_macro_text`] = v[`repeating_nonweaponproficiencies_${id}_nwp_macro_text`];
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: setNWPUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: clear old weapon weight and cost values
const clearWeaponsWeightCost = async () => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_quantity`, `repeating_weapon_${id}_weapon_weight`, `repeating_weapon_${id}_weapon_cost`]);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    // We keep quantity but zero out weight and cost
    output[`repeating_weapon_${id}_weapon_quantity`] = int(v[`repeating_weapon_${id}_weapon_quantity`]);
    output[`repeating_weapon_${id}_weapon_weight`] = 0;
    output[`repeating_weapon_${id}_weapon_cost`] = 0;
  });
  if (Object.keys(output).length > 0) {
    clog(`CLEARED OLD WEAPON WEIGHT AND COST`);
    await setAttrsAsync(output, {silent: true});
  }
};

// One-time update: Migrates weight and cost data from Weapons to Equipment repeating sections
const migrateWeaponWtCostFunction = async (current_version, final_version) => {
  const [weaponsArray, equipmentArray] = await Promise.all([getSectionIDsAsync('repeating_weapon'), getSectionIDsAsync('repeating_equipment')]);
  const fields = [];
  _.each(weaponsArray, (id) => {
    fields.push(`repeating_weapon_${id}_weapon_name`, `repeating_weapon_${id}_weapon_quantity`, `repeating_weapon_${id}_weapon_weight`, `repeating_weapon_${id}_weapon_cost`);
  });
  _.each(equipmentArray, (idEquip) => {
    fields.push(
      `repeating_equipment_${idEquip}_equipment_item`,
      `repeating_equipment_${idEquip}_equipment_quantity`,
      `repeating_equipment_${idEquip}_equipment_weight`,
      `repeating_equipment_${idEquip}_equipment_cost`,
    );
  });
  const v = await getAttrsAsync(fields);
  const output = {};
  const equipmentNamesArray = equipmentArray.map((id) => v[`repeating_equipment_${id}_equipment_item`]);
  const equipmentWeightsArray = equipmentArray.map((id) => int(v[`repeating_equipment_${id}_equipment_weight`]));
  const equipmentCostsArray = equipmentArray.map((id) => int(v[`repeating_equipment_${id}_equipment_cost`]));

  _.each(weaponsArray, (id) => {
    const weaponName = v[`repeating_weapon_${id}_weapon_name`];
    const weaponQuantity = int(v[`repeating_weapon_${id}_weapon_quantity`]);
    const weaponWeight = int(v[`repeating_weapon_${id}_weapon_weight`]);
    const weaponCost = int(v[`repeating_weapon_${id}_weapon_cost`]);

    if (weaponWeight !== 0 || weaponCost !== 0) {
      const nameIndex = equipmentNamesArray.indexOf(weaponName);
      let newID = '';

      if (nameIndex === -1) {
        // Create new row
        newID = generateUniqueRowID();
        output[`repeating_equipment_${newID}_equipment_type`] = 1;
        output[`repeating_equipment_${newID}_equipment_item`] = weaponName;
        output[`repeating_equipment_${newID}_equipment_quantity`] = weaponQuantity;
        output[`repeating_equipment_${newID}_equipment_quantity_max`] = weaponQuantity;
        output[`repeating_equipment_${newID}_equipment_weight`] = weaponWeight;
        output[`repeating_equipment_${newID}_equipment_cost`] = weaponCost;
      } else {
        newID = equipmentArray[nameIndex];
        const eqWeight = equipmentWeightsArray[nameIndex];
        const eqCost = equipmentCostsArray[nameIndex];

        if (eqWeight === '0' && eqCost === '0') {
          output[`repeating_equipment_${newID}_equipment_type`] = 1;
          output[`repeating_equipment_${newID}_equipment_quantity`] = weaponQuantity;
          output[`repeating_equipment_${newID}_equipment_quantity_max`] = weaponQuantity;
          output[`repeating_equipment_${newID}_equipment_weight`] = weaponWeight;
          output[`repeating_equipment_${newID}_equipment_cost`] = weaponCost;
        } else if (eqWeight !== '0' && eqCost === '0') {
          output[`repeating_equipment_${newID}_equipment_type`] = 1;
          output[`repeating_equipment_${newID}_equipment_cost`] = weaponCost;
        } else if (eqWeight === '0' && eqCost !== '0') {
          output[`repeating_equipment_${newID}_equipment_type`] = 1;
          output[`repeating_equipment_${newID}_equipment_weight`] = weaponWeight;
        }
      }
    }
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: migrateWeaponWtCostFunction data processed`);
  await setAttrsAsync(output, {silent: true});
  if (typeof clearWeaponsWeightCost === 'function') {
    await clearWeaponsWeightCost();
  }
  return await versionator(current_version, final_version);
};

const migrateWeaponWtCost = async (current_version, final_version) => {
  const output = {};
  await migrateWeaponWtCostFunction(current_version, final_version);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: migrateWeaponWtCost completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: checks and sets equipment-gear but the value was set out-of-range
const setEquipmentType = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_equipment');
  const fields = idArray.map((id) => `repeating_equipment_${id}_equipment_type`);
  const v = await getAttrsAsync(fields);
  const output = {};
  _.each(idArray, (id) => {
    const attrName = `repeating_equipment_${id}_equipment_type`;
    const equipType = int(v[attrName]);
    if (equipType >= 0) return;
    // If it's out of range (like -1), reset it to 0 (Gear)
    output[attrName] = 0;
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: setEquipmentType completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

const migrateSetSpellsCasterClass = async (current_version, final_version) => {
  const output = {};
  await setSpellsCasterClass();
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: migrateSetSpellsCasterClass completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: ensures warning flag is correct
const recalcAC = async (current_version, final_version) => {
  const output = {};
  const recalc = 0;
  await calcAC(recalc);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: recalcAC completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: initiative macro subtitle fix
const initMacroUpdate = async (current_version, final_version) => {
  const output = {};
  output.init_macro_text = '';
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: initMacroUpdate completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: add parenthesis to critical damage macro-text
const updateCriticalDamageMacro = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_critdamagesmallmedium`, `repeating_weapon_${id}_weapon_critdamagelarge`]);
  const v = await getAttrsAsync(fields);
  const output = {};
  const macrodefaultSmall = '(@{weapon_damagesmallmedium})*2';
  const macrodefaultLarge = '(@{weapon_damagelarge})*2';
  _.each(idArray, (id) => {
    const macrotextSmall = v[`repeating_weapon_${id}_weapon_critdamagesmallmedium`] || macrodefaultSmall;
    const macrotextLarge = v[`repeating_weapon_${id}_weapon_critdamagelarge`] || macrodefaultLarge;
    output[`repeating_weapon_${id}_weapon_critdamagesmallmedium`] = macrotextSmall.replace(/@{weapon_damagesmallmedium}*2/g, '(@{weapon_damagesmallmedium})*2');
    output[`repeating_weapon_${id}_weapon_critdamagelarge`] = macrotextLarge.replace(/@{weapon_damagelarge}*2/g, '(@{weapon_damagelarge})*2');
  });
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: updateCriticalDamageMacro completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

const newSheet = async () => {
  const v = await getAttrsAsync(['hitdice', 'armorclass', 'strength', 'intelligence', 'wisdom', 'dexterity', 'constitution', 'charisma']);
  const output = {old_character: 1}; // no longer a new sheet
  const testAbility = int(v.strength) + int(v.intelligence) + int(v.wisdom) + int(v.dexterity) + int(v.constitution) + int(v.charisma);
  if (int(v.hitdice) === 0 && int(v.armorclass) === 10 && testAbility === 60) {
    output.strength = 8;
    output.intelligence = 8;
    output.wisdom = 8;
    output.dexterity = 8;
    output.constitution = 8;
    output.charisma = 8;
    clog('New Sheet: Ability defaults set to 8.');
    // Ensure stat_functions is also async if you're awaiting it
    if (typeof stat_functions === 'function') await stat_functions();
  }
  await setAttrsAsync(output, {silent: true});
};

// One-time update: set repeating_equipment_equipment_sync_armor_flag
const updateSyncArmorFlag = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('equipment');
  const fieldsToGet = idArray.map((id) => `repeating_equipment_${id}_equipment_armor_type`);
  const v = await getAttrsAsync([...armorRowIDs, ...fieldsToGet]);
  const output = {};
  // if no rows, exit.
  if (idArray.length === 0) {
    // Set the sheet version and exit.
    output.sheet_version = current_version;
    clog(`VERSION UPDATE: updateSyncArmorFlag completed (No rows to check)`);
    await setAttrsAsync(output, {silent: true});
    versionator(current_version, final_version);
    return;
  }

  // check all rows and wait for ALL to finish
  // map the ID array to an array of Promises (the async checks)
  // promise is necessary because of the async function inside the loop
  const updatePromises = idArray.map(async (id) => {
    const type = int(v[`repeating_equipment_${id}_equipment_armor_type`]);
    // Await the asynchronous test
    const {isMatch} = await testArmorRowIDs(id);
    const flagName = `repeating_equipment_${id}_equipment_sync_armor_flag`;
    if (type !== 99 && isMatch) {
      // clog(`updateSyncArmorFlag - match from testArmorRowIDs():${isMatch} type:${type}`);
      output[flagName] = 1;
    } else {
      // clog(`updateSyncArmorFlag - NO match:${isMatch} type:${type}`);
      output[flagName] = 0;
    }
  });
  await Promise.all(updatePromises);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: updateSyncArmorFlag completed (${idArray.length} rows checked)`);
  await setAttrsAsync(output, {silent: true});
  versionator(current_version, final_version);
};

// One-time update: trigger recalc for '/ss to-Hit' default values
const recalcToHitWhisper = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_whisper_to_hit`, `repeating_weapon_${id}_weapon_whisper_to_hit_select`]);
  const v = await getAttrsAsync(['toggle_to_hit_table', ...fields]);
  const updates = await Promise.all(idArray.map((id) => getToHitRowUpdate(v, id)));
  const output = Object.assign({}, ...updates);
  output.weapon_whisper_to_hit = v.weapon_whisper_to_hit;
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: recalcToHitWhisper completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// One-time update: sets flag for To Hit Armor Rating
const recalcToHitACadj = async (current_version, final_version) => {
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_tohitacadj_flag`, `repeating_weapon_${id}_weapon_tohitacadj`]);
  const v = await getAttrsAsync([...fields]);
  const updates = await Promise.all(idArray.map((id) => getToHitACadjUpdate(v, id)));
  const output = Object.assign({}, ...updates);
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: recalcToHitACadj completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// On-time update: check Open Doors for non-d6 value
const checkOpenDoors = async (current_version, final_version) => {
  const v = await getAttrsAsync(['minorstrengthfeat', 'strength', 'exceptionalstrength']);
  const openDoors = int(v['minorstrengthfeat']);
  const output = {};
  if (openDoors > 6) {
    const stat_str = int(v['strength']);
    let stat_str_per = v['exceptionalstrength'] === '00' ? 100 : int(v['exceptionalstrength']);
    output.minorstrengthfeat = AT_STR.getStrengthValue('Minor', stat_str, stat_str_per);
    clog(`VERSION UPDATE: checkOpenDoors calculation performed`);
  }
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: checkOpenDoors completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// On-time update: check and update fighter 5% to-hit progression
const checkFighter5 = async (current_version, final_version) => {
  const v = await getAttrsAsync(['toggle_fighter5']);
  const fighter5enabled = int(v['toggle_fighter5']);
  const output = {};
  if (fighter5enabled) {
    // need to trigger a recalc of fighter to-hit
    await calcHitTable();
    clog(`VERSION UPDATE: checkFighter5 calculation performed`);
  }
  output.sheet_version = current_version;
  clog(`VERSION UPDATE: checkFighter5 completed`);
  await setAttrsAsync(output, {silent: true});
  return await versionator(current_version, final_version);
};

// versioning routine to handle attribute changes
versionator = async (current_version, final_version) => {
  if (current_version < 0.1) {
    return await dmgSwap(0.1, final_version);
  }
  if (current_version < 1.2) {
    return await maxSwap(1.2, final_version);
  }
  if (current_version < 1.5) {
    return await nwpMacroUpdate(1.5, final_version);
  }
  if (current_version < 1.52) {
    return await weaponNameFix(1.52, final_version);
  }
  if (current_version < 1.53) {
    return await spellNameFix(1.53, final_version);
  }
  if (current_version < 1.54) {
    return await equipmentNameFix(1.54, final_version);
  }
  if (current_version < 1.55) {
    return await abilityNameFix(1.55, final_version);
  }
  if (current_version < 1.56) {
    return await nwpNameFix(1.56, final_version);
  }
  if (current_version < 1.57) {
    return await macroColorUpdate(1.57, final_version);
    //-------------------------------------------
    // 1E REVISED SHEET IS ANY UPDATE > v1.58
    //-------------------------------------------
  }
  if (current_version < 1.591) {
    return await autoCalcAbilityRows(1.591, final_version);
  }
  if (current_version < 1.592) {
    return await autoCalcSaveRows(1.592, final_version);
  }
  if (current_version < 1.593) {
    return await autoCalcThiefRows(1.593, final_version);
  }
  if (current_version < 1.594) {
    return await removeWhisper(1.594, final_version);
  }
  if (current_version < 1.595) {
    return await weaponMacroUpdate(1.595, final_version);
  }
  if (current_version < 1.596) {
    return await abilityMacroUpdate(1.596, final_version);
  }
  if (current_version < 1.597) {
    return await nwpMacroUpdate2(1.597, final_version);
  }
  if (current_version < 1.598) {
    return await spellsMacroUpdate(1.598, final_version);
  }
  if (current_version < 1.61) {
    return await updateRange(1.61, final_version);
  }
  if (current_version < 1.62) {
    return await updateAttackTypeMacro(1.62, final_version);
  }
  if (current_version < 1.634) {
    return await weaponMacroUpdate(1.634, final_version);
  }
  if (current_version < 1.635) {
    return await migrateHP(1.635, final_version);
  }
  if (current_version < 1.636) {
    return await migrateAC(1.636, final_version);
  }
  if (current_version < 1.637) {
    return await weaponMacroUpdate(1.637, final_version);
  }
  if (current_version < 1.638) {
    return await monsterHD(1.638, final_version);
  }
  if (current_version < 1.639) {
    return await clearArmorOther(1.639, final_version);
  }
  if (current_version < 1.64) {
    return await migrateArmorDetails(1.641, final_version);
  }
  if (current_version < 1.642) {
    return await equipmentMacroUpdate(1.643, final_version);
  }
  if (current_version < 1.644) {
    return await setEquipmentUpdate(1.644, final_version);
  }
  if (current_version < 1.645) {
    return await setWeaponsUpdate(1.645, final_version);
  }
  if (current_version < 1.646) {
    return await migrateWeaponWtCost(1.646, final_version);
  }
  if (current_version < 1.648) {
    return await setEquipmentType(1.648, final_version);
  }
  if (current_version < 1.65) {
    return await migrateSetSpellsCasterClass(1.65, final_version);
  }
  if (current_version < 1.652) {
    return await abilityMacroUpdate(1.652, final_version);
  }
  if (current_version < 1.654) {
    return await recalcAC(1.654, final_version);
  }
  if (current_version < 1.656) {
    return await initMacroUpdate(1.656, final_version);
  }
  if (current_version < 1.658) {
    return await updateCriticalDamageMacro(1.658, final_version);
  }
  if (current_version < 1.659) {
    return await setNWPUpdate(1.66, final_version);
  }
  if (current_version < 1.681) {
    return await updateSyncArmorFlag(1.69, final_version);
  }
  if (current_version < 1.691) {
    return await recalcToHitWhisper(1.691, final_version);
  }
  if (current_version < 1.692) {
    return await recalcToHitACadj(1.692, final_version);
  }
  if (current_version < 1.693) {
    return await checkOpenDoors(1.695, final_version);
  }
  if (current_version < 1.696) {
    return await checkFighter5(1.696, final_version);
  }
  if (current_version < 1.7) {
    return await recalcToHitWhisper(1.7, final_version);
  }
  if (current_version < 1.71) {
    return await weaponMacroUpdate(1.71, final_version);
  }
  if (current_version < 1.72) {
    return await equipmentMacroUpdate(1.72, final_version);
  }
  if (current_version < 1.73) {
    return await abilityMacroUpdate(1.73, final_version);
  }
  // All updates completed
  const finalCheck = await getAttrsAsync(['sheet_version', 'old_character']);
  const actualAttrVersion = parseFloat(finalCheck.sheet_version) || 0;
  const isNewSheet = (+finalCheck.old_character || 0) === 0;

  if (actualAttrVersion < final_version) {
    clog(`VERSION UPDATE: Finalizing version attribute to ${final_version}`);
    await setAttrsAsync({sheet_version: final_version}, {silent: true});
  }

  // Trigger newSheet only if the flag hasn't been set to 1 yet
  if (isNewSheet) {
    await newSheet();
  }
};

on('sheet:opened', async () => {
  const final_version = 1.743; // must be >= last update versionator()
  const v = await getAttrsAsync(['sheet_version', 'old_character']);
  let current_version = float(v.sheet_version);
  // New Sheet?
  const isNewSheet = int(v.old_character) === 0 && current_version === 0;
  if (isNewSheet) {
    clog(`New sheet detected. Initializing...`);
    await setAttrsAsync(
      {
        sheet_version: final_version,
        old_character: 0, // set as 0 for newSheet()
      },
      {silent: true},
    );
    current_version = final_version;
  }
  clog(`Current sheet data version: ${current_version}, Sheet code version: ${final_version}`);
  return await versionator(current_version, final_version);
});

// Exceptional
on(
  'change:abilities_info_show change:toggle_exceptional change:intelligence change:wisdom change:dexterity change:constitution change:charisma change:comeliness',
  async (eventInfo) => {
    const v = await getAttrsAsync(['intelligence', 'wisdom', 'dexterity', 'constitution', 'charisma', 'comeliness', 'toggle_exceptional']);
    const output = {};
    const toggle_exceptional = int(v.toggle_exceptional);
    if (toggle_exceptional === 1) return;
    output.exceptional_intelligence_flag = 1;
    output.exceptional_wisdom_flag = 1;
    output.exceptional_dexterity_flag = 1;
    output.exceptional_constitution_flag = 1;
    output.exceptional_charisma_flag = 1;
    output.exceptional_comeliness_flag = 1;
    await setAttrsAsync(output, {silent: true});
  },
);

on('change:abilities_info_show change:toggle_exceptional change:strength', async (eventInfo) => {
  const output = {};
  output.exceptional_strength_flag = 1;
  await setAttrsAsync(output, {silent: true});
});

const sumEquipmentCost = async () => {
  const idArray = await getSectionIDsAsync('equipment');
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_equipment_${id}_equipment_quantity`, `repeating_equipment_${id}_equipment_cost`]);
  const v = await getAttrsAsync(fields);
  const equipmentCosts = [];
  _.each(idArray, (id) => {
    const quantity = int(v[`repeating_equipment_${id}_equipment_quantity`]);
    let cost = int(v[`repeating_equipment_${id}_equipment_cost`]);
    // costs
    cost = quantity > 0 ? cost * quantity : 0;
    equipmentCosts.push(cost);
  });
  const total_equipment_cost = equipmentCosts.reduce((sum, cost) => sum + cost, 0);
  output.total_equipment_cost = total_equipment_cost.toFixed(2);
  output.total_cost = total_equipment_cost.toFixed(2);
  await setAttrsAsync(output, {silent: true});
};

// Equipment Cost Calcs
on('change:repeating_equipment:equipment_quantity change:repeating_equipment:equipment_cost remove:repeating_equipment', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await sumEquipmentCost();
});

// Coin Weight
const sumCoinWeight = async () => {
  const v = await getAttrsAsync(['pp', 'gp', 'ep', 'sp', 'cp', 'toggle_lbs']);
  const output = {};
  const toggleLbs = int(v.toggle_lbs);
  const lbsConversion = toggleLbs ? 10 : 1;
  const totalCoinCount = float(v.pp) + float(v.gp) + float(v.ep) + float(v.sp) + float(v.cp);
  const totalCoinWeight = (totalCoinCount / lbsConversion).toFixed(2);
  output.total_coin_weight = totalCoinWeight;
  await setAttrsAsync(output, {silent: true});
  // clog(`sumCoinWeight - total_coin_weight:${totalCoinWeight} has been calculated.`);
};

// Equipment Weight Calcs
const sumEquipmentWeight = async () => {
  const idArray = await getSectionIDsAsync('equipment');
  const output = {};
  const fields = idArray.flatMap((id) => [
    `repeating_equipment_${id}_equipment_type`,
    `repeating_equipment_${id}_equipment_weight`,
    `repeating_equipment_${id}_equipment_quantity`,
    `repeating_equipment_${id}_equipment_carried`,
    `repeating_equipment_${id}_equipment_carried_select`,
  ]);
  await sumCoinWeight();
  const v = await getAttrsAsync(['total_coin_weight', ...fields]);
  const weaponWeights = [];
  const armorWeights = [];
  const totalEquipmentWeights = [];
  const totalCoinWeight = int(v.total_coin_weight);
  _.each(idArray, (id) => {
    const type = int(v[`repeating_equipment_${id}_equipment_type`]);
    // Weight calcs use equipment_carried
    let carried = 0;
    const carriedSelect = int(v[`repeating_equipment_${id}_equipment_carried_select`]);
    output[`repeating_equipment_${id}_equipment_carried`] = carriedSelect === 1 ? 1 : 0;
    carried = carriedSelect === 1 ? 1 : 0;
    const quantity = int(v[`repeating_equipment_${id}_equipment_quantity`]);
    // allows fractional weights
    let weight = float(v[`repeating_equipment_${id}_equipment_weight`]);
    let weaponWeight = 0;
    let armorWeight = 0;
    weight = weight * quantity * carried;
    if (type === 1) weaponWeight = weight;
    if (type === 2) armorWeight = weight;
    weaponWeights.push(weaponWeight);
    armorWeights.push(armorWeight);
    totalEquipmentWeights.push(weight);
  });
  const totalWeaponWeight = weaponWeights.reduce((sum, weaponWeight) => sum + weaponWeight, 0);
  const totalArmorWeight = armorWeights.reduce((sum, armorWeight) => sum + armorWeight, 0);
  const totalEquipmentWeight = totalEquipmentWeights.reduce((sum, weight) => sum + weight, 0);
  const total_equipment_weight_adjusted = totalEquipmentWeight - totalArmorWeight - totalWeaponWeight;
  // conversion for coin lbs weight outside this function
  const total_weight = Math.round(float(totalCoinWeight) + float(totalEquipmentWeight));
  output.total_weapon_weight = totalWeaponWeight.toFixed(2);
  output.total_armor_weight = totalArmorWeight.toFixed(2);
  output.total_equipment_weight = totalEquipmentWeight.toFixed(2);
  output.total_equipment_weight_adjusted = total_equipment_weight_adjusted.toFixed(2);
  output.total_weight = total_weight;
  await setAttrsAsync(output, {silent: true});
  // clog(`sumEquipmentWeight - triggering setEncumbranceThresholds`);
  await setEncumbranceThresholds();
};

// Encumbrance Calcs
const setEncumbranceThresholds = async () => {
  const v = await getAttrsAsync(['encumbrancebonus', 'toggle_lbs']);
  const output = {};
  const useLbs = int(v.toggle_lbs);
  const lbsConversion = useLbs ? 0.1 : 1;
  const normal = 350 * lbsConversion;
  const encumbranceBonus = int(v.encumbrancebonus);
  const encumbranceBonusLbs = float(encumbranceBonus * lbsConversion);
  const thisBonus = useLbs ? encumbranceBonusLbs : encumbranceBonus;
  const normalAdjusted = normal + thisBonus;
  const heavy = normalAdjusted + normal;
  const veryHeavy = heavy + normal;
  const max = veryHeavy;
  output.encumbrancebonus_lbs = encumbranceBonusLbs;
  output.normal_load = normal;
  output.normal_load_adjusted = normalAdjusted;
  output.heavy_load = heavy;
  output.very_heavy_load = veryHeavy;
  output.max_load = max + 1;
  await setAttrsAsync(output, {silent: true});
  // clog('setEncumbranceThresholds - Encumbrance has been re-calculated. triggering setCurrentEncumbranceFlag');
  await setCurrentEncumbranceFlag();
};

const setCurrentEncumbranceFlag = async (override) => {
  const v = await getAttrsAsync([
    'normal_load_adjusted',
    'heavy_load',
    'very_heavy_load',
    'total_weight',
    'autocalc_movement_flag',
    'current_bulk',
    'current_encumbrance_move',
    'current_encumbrance',
  ]);
  const output = {};
  const recalc = 0;
  const autocalc_movement_flag = int(v.autocalc_movement_flag);
  const normal_load_adjusted = int(v.normal_load_adjusted);
  const heavy_load = int(v.heavy_load);
  const very_heavy_load = int(v.very_heavy_load);
  const total_weight = int(v.total_weight);
  const current_bulk = int(v.current_bulk);
  let currentEncumbrance = int(v.current_encumbrance);

  if (override) {
    clog(`Encumbrance Set Manually: Adjusting Movement`);
    if (currentEncumbrance === 0) {
      output.current_encumbrance_label = 'Unencumbered';
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Unencumbered =====');
    } else if (currentEncumbrance === 1) {
      output.current_encumbrance_label = 'Heavy';
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Heavy =====');
    } else if (currentEncumbrance === 2) {
      output.current_encumbrance_label = 'Very Heavy';
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Very Heavy =====');
    } else {
      // currentEncumbrance = 3
      output.current_encumbrance_label = 'Encumbered';
      // no DEX Bonus to AC
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Encumbered =====');
    }
  } else {
    if (total_weight <= normal_load_adjusted) {
      output.current_encumbrance_label = 'Unencumbered';
      currentEncumbrance = 0;
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Unencumbered =====');
    } else if (total_weight > normal_load_adjusted && total_weight <= heavy_load) {
      output.current_encumbrance_label = 'Heavy';
      currentEncumbrance = 1;
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Heavy =====');
    } else if (total_weight > heavy_load && total_weight <= very_heavy_load) {
      output.current_encumbrance_label = 'Very Heavy';
      currentEncumbrance = 2;
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Very Heavy =====');
    } else {
      output.current_encumbrance_label = 'Encumbered';
      // no DEX Bonus to AC
      currentEncumbrance = 3;
      output.current_encumbrance = currentEncumbrance;
      // Bail out of IF unless auto-calc movement is enabled
      output.current_encumbrance_move = autocalc_movement_flag === 1 ? Math.max(currentEncumbrance, current_bulk) : int(v.current_encumbrance_move);
      // clog('===== Carrying Capacity is Encumbered =====');
    }
  }
  await setAttrsAsync(output, {silent: true});
  // await setAttrsAsync(output);
  await setCurrentMovement();
  await calcAC(recalc);
  // clog('setCurrentEncumbranceFlag - Current Encumbrance flag has been re-calculated');
};

on(
  'sheet:opened change:repeating_equipment:equipment_weight change:repeating_equipment:equipment_quantity change:repeating_equipment:equipment_carried change:repeating_equipment:equipment_carried_select change:repeating_equipment:equipment_armor_worn remove:repeating_equipment change:pp change:gp change:ep change:sp change:cp change:encumbrancebonus change:normal_load change:toggle_lbs',
  async (eventInfo) => {
    // clog(`Event Listener:${eventInfo.sourceAttribute} - triggering sumEquipmentWeight`);
    await sumEquipmentWeight();
  },
);

// Movement Calcs
const setCurrentMovement = async () => {
  const v = await getAttrsAsync(['current_encumbrance_move', 'movement']);
  const output = {};
  // clog('Movement Rates have been re-calculated');
  // only extract an integer from movement
  const movement = int(v.movement.toString().replace(/[^0-9]/g, ''));
  const current_encumbrance_move = int(v.current_encumbrance_move);
  let adjustedMove = 0;
  if (current_encumbrance_move === 0) {
    adjustedMove = movement;
    // clog('=====Movement is Normal=====');
  } else if (current_encumbrance_move === 1) {
    adjustedMove = movement - 3;
    // clog('=====Movement is Heavy=====');
  } else if (current_encumbrance_move === 2) {
    adjustedMove = movement - 6;
    // clog('=====Movement is Very Heavy=====');
  } else {
    adjustedMove = movement - 9;
    // clog('=====Movement is Encumbered=====');
  }
  output.movement_normal = adjustedMove;
  output.movement_known = adjustedMove * 5;
  output.movement_run = adjustedMove * 10;
  await setAttrsAsync(output, {silent: true});
};

on('change:current_encumbrance_move', async (eventInfo) => {
  // clog('Current Base Movement has been re-calculated');
  // clog(`Δ detected: ${eventInfo.sourceAttribute} Source: ${eventInfo.sourceType}`);
  await setCurrentMovement();
});

on('sheet:opened change:movement change:current_encumbrance change:current_encumbrance_move change:autocalc_movement_flag', async (eventInfo) => {
  // clog('Current Base Movement has been re-calculated');
  // clog(`Δ detected: ${eventInfo.sourceAttribute} Source: ${eventInfo.sourceType}`);
  if (eventInfo.sourceType === 'player' && eventInfo.sourceAttribute !== 'movement') return;

  const v = await getAttrsAsync(['movement']);
  const output = {};
  const recalc = 0;
  // only extract an integer from movement
  const movement = int(v.movement.toString().replace(/[^0-9]/g, ''));
  output.movement_heavy = Math.max(movement - 3, 0);
  output.movement_load = Math.max(movement - 6, 0);
  output.movement_max = Math.max(movement - 9, 0);

  await setAttrsAsync(output, {silent: true});
  await setCurrentMovement();
  await calcAC(recalc);
});

on('change:current_encumbrance', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const recalc = 0;
  if (eventInfo.sourceType === 'player') {
    // clog(`Encumbrance Set Manually: executing setCurrentEncumbranceFlag`);
    const override = 1;
    await setCurrentEncumbranceFlag(override);
  } else {
    // clog(`Encumbrance Set by sheetworker`);
  }
  await calcAC(recalc);
});

// Bulk Calcs
const setCurrentBulk = async () => {
  const v = await getAttrsAsync([
    'unarmored_bulk',
    'armortype_bulk',
    'armortype2_bulk',
    'armorshield_bulk',
    'unarmored_worn',
    'armortype_worn',
    'armortype2_worn',
    'armorshield_worn',
    'armorshield_carried',
  ]);
  const output = {};
  const unarmored_worn = int(v.unarmored_worn);
  const armortype_worn = int(v.armortype_worn);
  const armortype2_worn = int(v.armortype2_worn);
  const armorshield_worn = int(v.armorshield_worn);
  const armorshield_carried = int(v.armorshield_carried);
  // shield bulk s/b considered even if it's just carried
  const armorShieldWornOrCarried = Math.max(armorshield_worn, armorshield_carried);
  const unarmored_bulk = int(v.unarmored_bulk || 0) * unarmored_worn;
  const armortype_bulk = int(v.armortype_bulk || 0) * armortype_worn;
  const armortype2_bulk = int(v.armortype2_bulk || 0) * armortype2_worn;
  const armorshield_bulk = int(v.armorshield_bulk || 0) * armorShieldWornOrCarried;
  const armorBulk = Math.max(unarmored_bulk, armortype_bulk, armortype2_bulk, armorshield_bulk);
  switch (armorBulk) {
    case 0:
      output.current_bulk_label = 'Not Bulky';
      output.current_bulk = 0;
      break;
    case 1:
      output.current_bulk_label = 'Not Bulky/Light';
      output.current_bulk = 0;
      break;
    case 2:
      output.current_bulk_label = 'Fairly/Moderate';
      output.current_bulk = 1;
      break;
    case 3:
      output.current_bulk_label = 'Bulky/Heavy';
      output.current_bulk = 2;
      break;
    default:
      console.log(`WARNING: failure in bulk calculation.`);
      break;
  }
  await setAttrsAsync(output, {silent: true});
  // clog(`setCurrentBulk - triggering sumEquipmentWeight`);
  await sumEquipmentWeight();
};

on(
  'change:unarmored_bulk change:armortype_bulk change:armortype2_bulk change:armorshield_bulk change:armorhelmet_bulk change:unarmored_worn change:armortype_worn change:armortype2_worn change:armorshield_worn change:armorhelmet_worn change:armorshield_carried remove:repeating_equipment',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    await setCurrentBulk();
  },
);

on('change:repeating_equipment:equipment_carried_select change:repeating_equipment:equipment_type change:repeating_equipment:equipment_magical', async (eventInfo) => {
  const id = eventInfo.sourceAttribute.split('_')[2];
  const source = eventInfo.sourceAttribute;
  const isType = /equipment_type/.test(source);
  const fields = [`repeating_equipment_${id}_equipment_type`, `repeating_equipment_${id}_equipment_carried_select`];
  const v = await getAttrsAsync(['equipment_tabs_type', 'equipment_tabs_carry', ...fields]);
  const output = {};
  const carriedTab = int(v.equipment_tabs_carry);
  const typeTab = int(v.equipment_tabs_type);
  const thisType = int(v[`repeating_equipment_${id}_equipment_type`]);
  const thisCarriedSelect = int(v[`repeating_equipment_${id}_equipment_carried_select`]);
  output[`repeating_equipment_${id}_equipment_carried`] = thisCarriedSelect === 1 ? 1 : 0;
  output.equipment_tabs_type = typeTab !== -1 && isType ? thisType : typeTab;
  output.equipment_tabs_carry = carriedTab === -1 || carriedTab === thisCarriedSelect ? -1 : thisCarriedSelect;
  await setAttrsAsync(output);
});

// Equipment Tabs hide/show Rows
on('change:equipment_tabs_type change:equipment_tabs_carry', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const idArray = await getSectionIDsAsync('equipment');
  const output = {};
  const fields = idArray.flatMap((id) => [
    `repeating_equipment_${id}_equipment_type`,
    `repeating_equipment_${id}_equipment_carried_select`,
    `repeating_equipment_${id}_equipment_magical`,
  ]);
  const v = await getAttrsAsync(['equipment_tabs_type', 'equipment_tabs_carry', 'equipment_magical', ...fields]);
  const typeTab = int(v.equipment_tabs_type); // 0, 1, 2, 3, 4, -1
  const carriedTab = int(v.equipment_tabs_carry); // 1, 0, 2, -1
  _.each(idArray, (id) => {
    const isMagical = int(v[`repeating_equipment_${id}_equipment_magical`]); // checkbox
    const thisType = int(v[`repeating_equipment_${id}_equipment_type`]); // 0, 1, 2, 3, 4
    const thisCarriedSelect = int(v[`repeating_equipment_${id}_equipment_carried_select`]); // 0, 1, 2
    // CSS to hide/show the repeating row based on typeTab and/or carriedTab
    if (typeTab === -1 || typeTab === thisType || (typeTab === 3 && isMagical)) {
      output[`repeating_equipment_${id}_equipment_show_carry`] = carriedTab === -1 || carriedTab === thisCarriedSelect ? 1 : 0;
      return (output[`repeating_equipment_${id}_equipment_show_type`] = 1);
    } else {
      output[`repeating_equipment_${id}_equipment_show_carry`] = carriedTab === -1 || carriedTab === thisCarriedSelect ? 1 : 0;
      output[`repeating_equipment_${id}_equipment_show_type`] = 0;
    }
  });
  await setAttrsAsync(output);
});

const removeEmptyArmorRows = async () => {
  const idArray = await getSectionIDsAsync('equipment');
  // clog(`removeEmptyArmorRows`);
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_equipment_${id}_equipment_armor_type`]);
  // grab all attrs and ids before continuing
  const [v, armorDetailsArray] = await Promise.all([getAttrsAsync(fields), generateArmorDetailsArray()]);
  // clog(`removeEmptyArmorRows - armorDetailsArray:`);
  // console.log(armorDetailsArray);
  _.each(idArray, (id) => {
    // this new id/row
    const type = int(v[`repeating_equipment_${id}_equipment_armor_type`]);

    // If Type 99, set to -1 (ie nothing). Forcing removal of any existing syncs.
    let rowType = type === 99 ? -1 : type + 1;
    // clog(`removeEmptyArmorRows - Armor Type:${type}`);
    // Find Armor Details row position where the id matches in armorDetailsArray
    const matchingIndices = armorDetailsArray
      .map((element, index) => {
        // Check if an array element is equal to the id
        if (element === id) {
          // If there's a match, return the corresponding Armor Details row number
          return `${Math.floor(index) + 1}`;
        }
        // If there's no match, return null
        return null;
      })
      .filter((index) => index !== null);
    // detect and remove the old id/row matches
    if (matchingIndices.length > 0) {
      rowType = type + 1; // Align Armor Type with the Actual Armor Details row
      // clog(`removeEmptyArmorRows - matchingIndices: [${matchingIndices}] id:${id} type:${rowType}`);
      // Create a new array of Armor Details row index positions with multiple matches
      const indicesWithMultipleMatches = matchingIndices;
      // Convert indicesWithMultipleMatches array to a comma-separated string
      const indicesString = indicesWithMultipleMatches.join(',');
      // Create a new variable called "removeRows" with values that don't equal "rowType"
      const removeRows = indicesString.split(',').filter((value) => value !== String(rowType));
      // Log matching row(s)
      // clog(`removeEmptyArmorRows - matching rows: ${removeRows}`);
      // const removeRow = removeRows.length > 0 ? removeRows[0] : null;

      // Delete the old matching Armor Details row(s)
      removeRows.forEach((removeRow) => {
        switch (removeRow) {
          case '1':
            output.unarmored = '';
            output.unarmored_worn = 0;
            output.unarmored_row_id = 0;
            // clog(`>> DELETE/RESET ROW 0 - Unarmored <<`);
            break;
          case '2':
            output.armortype = '';
            output.armortype_worn = 0;
            output.armortype1_row_id = 0;
            // clog(`>> DELETE/RESET ROW 1 - Armor 1 <<`);
            break;
          case '3':
            output.armortype2 = '';
            output.armortype2_worn = 0;
            output.armortype2_row_id = 0;
            // clog(`>> DELETE/RESET ROW 2 - Armor 2 <<`);
            break;
          case '4':
            output.armorshield = '';
            output.armorshield_worn = 0;
            output.armorshield_row_id = 0;
            // clog(`>> DELETE/RESET ROW 3 - Shield <<`);
            break;
          case '5':
            output.armorhelmet = '';
            output.armorhelmet_worn = 0;
            output.armorhelmet_row_id = 0;
            // clog(`>> DELETE/RESET ROW 4 - Helmet <<`);
            break;
          case '6':
            output.armorother = '';
            output.armorother_worn = 0;
            output.armorother1_row_id = 0;
            // clog(`>> DELETE/RESET ROW 5 - Other <<`);
            break;
          case '7':
            output.armorother2 = '';
            output.armorother2_worn = 0;
            output.armorother2_row_id = 0;
            // clog(`>> DELETE/RESET ROW 6 - Other 2 <<`);
            break;
          case '8':
            output.armorother3 = '';
            output.armorother3_worn = 0;
            output.armorother3_row_id = 0;
            // clog(`>> DELETE/RESET ROW 7 - Other 3 <<`);
            break;
          case '9':
            output.armorother4 = '';
            output.armorother4_worn = 0;
            output.armorother4_row_id = 0;
            // clog(`>> DELETE/RESET ROW 8 - Other 4 <<`);
            break;
          case '10':
            output.armorother5 = '';
            output.armorother5_worn = 0;
            output.armorother5_row_id = 0;
            // clog(`>> DELETE/RESET ROW 9 - Other 5 <<`);
            break;
          case '11':
            output.armorother6 = '';
            output.armorother6_worn = 0;
            output.armorother6_row_id = 0;
            // clog(`>> DELETE/RESET ROW 10 - Other 6 <<`);
            break;
          default:
            console.log(`WARNING: NOTHING TO DELETE/RESET.`);
            break;
        }
      });
    }
  });
  await setAttrsAsync(output);
};

// Changes in Armor Details
// IF this is a new row, add new repeating_equipment armor OR update an existing synced row
const armorDetailslisteners = `${armorAttrs.map((stat) => `change:${stat}`).join(' ')}`;

// Triggers sync to repeating_equipment from Armor Details
on(armorDetailslisteners, async (eventInfo) => {
  if (eventInfo.sourceType === 'sheetworker') return;
  const attr = eventInfo.sourceAttribute;
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  // determine which armor row/type are we dealing with
  const thisRowsConfig = armorDetailsRow.find((row) => row.armorType === attr || row.attrs.includes(attr));
  if (!thisRowsConfig) return;

  const output = {};
  const v = await getAttrsAsync([...armorAttrs, thisRowsConfig.syncedID]);
  const itemName = (v[thisRowsConfig.armorType] || '').trim();
  let existingID = v[thisRowsConfig.syncedID] && v[thisRowsConfig.syncedID] !== '0' ? v[thisRowsConfig.syncedID] : null;

  // Prevent changes to stats or toggles on an empty row (except 'unarmored')
  if (!itemName && thisRowsConfig.armorType !== 'unarmored' && !existingID) {
    const suffix = attr.replace(`${thisRowsConfig.armorType}_`, '');
    const guardAttrs = ['worn', 'carried', 'ac', 'base', 'magic', 'mod', 'bulk'];
    if (guardAttrs.includes(suffix)) {
      const resetValue = suffix === 'ac' || suffix === 'base' ? thisRowsConfig.defaultAC : 0;
      // reset to default
      await setAttrsAsync({[attr]: resetValue}, {silent: true});
      // clog(`Resetting ${attr} to ${resetValue} because row has no name/ID.`);
      return;
    }
  }

  // Armor row deleted by user
  if (!itemName && existingID) {
    const rowToRemove = `repeating_equipment_${existingID}`;
    removeRepeatingRow(rowToRemove);
    const resetRowData = {[thisRowsConfig.syncedID]: '0'};
    thisRowsConfig.attrs.forEach((fullAttrName) => {
      const suffix = fullAttrName.replace(`${thisRowsConfig.armorType}_`, '');
      if (suffix === 'ac' || suffix === 'base') resetRowData[fullAttrName] = thisRowsConfig.defaultAC;
      else if (suffix === 'worn' || suffix === 'carried')
        resetRowData[fullAttrName] = thisRowsConfig.armorType === 'unarmored' ? 1 : 0; // Unarmored stays worn/carried by default
      else if (fullAttrName !== thisRowsConfig.armorType) resetRowData[fullAttrName] = 0;
    });
    await setAttrsAsync(resetRowData, {silent: true});
    await syncArmorToEquipment(null, thisRowsConfig.armorType, 1); // Pass 1 for row_removed
    return;
  }

  // 'unarmored' should remain checked even when name is empty
  if (!itemName) {
    if (thisRowsConfig.armorType === 'unarmored') {
      await setAttrsAsync({unarmored_worn: 1, unarmored_carried: 1}, {silent: true});
    }
    return;
  }

  // Create a new armor row (ID only)
  if (!existingID) {
    const newID = generateUniqueRowID(); // Mixed case for VTT
    output[thisRowsConfig.syncedID] = newID;
    // We only set the static 'worn' toggles here.
    // syncArmorToEquipment will pick these up and create the repeating attributes.
    output[`${thisRowsConfig.armorType}_worn`] = 1;
    output[`${thisRowsConfig.armorType}_carried`] = 1;
    await setAttrsAsync(output, {silent: true});
    existingID = newID; // Use the actual mixed-case ID for the sync call
  }
  // Let the syncArmorToEquipment do all the heavy lifting
  await syncArmorToEquipment(existingID, thisRowsConfig.armorType, 0);
});

// sets Armor Details row from repeating_equipment
const fillArmorDetails = async (id) => {
  // clog(`fillArmorDetails - id passed:${id}`);
  const v = await getAttrsAsync([
    `repeating_equipment_${id}_equipment_armor_type`,
    `repeating_equipment_${id}_equipment_item`,
    `repeating_equipment_${id}_equipment_armor_worn`,
    `repeating_equipment_${id}_equipment_armor_ac`,
    `repeating_equipment_${id}_equipment_armor_base`,
    `repeating_equipment_${id}_equipment_armor_magic`,
    `repeating_equipment_${id}_equipment_armor_mod`,
    `repeating_equipment_${id}_equipment_armor_bulk`,
    `repeating_equipment_${id}_equipment_carried_select`,
    `repeating_equipment_${id}_equipment_carried`,
    `repeating_equipment_${id}_equipment_weight`,
    `repeating_equipment_${id}_equipment_cost`,
  ]);
  const output = {};
  const recalc = 0;
  const type = int(v[`repeating_equipment_${id}_equipment_armor_type`]);
  const item = v[`repeating_equipment_${id}_equipment_item`];
  const worn = int(v[`repeating_equipment_${id}_equipment_armor_worn`]);
  const ac = int(v[`repeating_equipment_${id}_equipment_armor_ac`]);
  const base = int(v[`repeating_equipment_${id}_equipment_armor_base`]);
  const magic = int(v[`repeating_equipment_${id}_equipment_armor_magic`]);
  const mod = int(v[`repeating_equipment_${id}_equipment_armor_mod`]);
  const bulk = int(v[`repeating_equipment_${id}_equipment_armor_bulk`]);
  let carriedSelect = int(v[`repeating_equipment_${id}_equipment_carried_select`]);
  const weight = int(v[`repeating_equipment_${id}_equipment_weight`]);
  const cost = int(v[`repeating_equipment_${id}_equipment_cost`]);
  // armor in use ie 'worn', should always be considered as carried
  if (worn === 1) {
    carriedSelect = 1;
    output[`repeating_equipment_${id}_equipment_carried_select`] = 1;
    // clog(`armor is worn: so armor is carried`);
  } else if (worn === 0 && (carriedSelect === 0 || carriedSelect === 2)) {
    output[`repeating_equipment_${id}_equipment_carried_select`] = carriedSelect;
    // clog(`armor is not worn: so armor is not carried or on mount.`);
  }
  const thisLog = [
    `fillArmorDetails - id:${id} item:${item} type:${type} worn:${worn} ac:${ac} base:${base} magic:${magic} mod:${mod} bulk:${bulk} carried:${carriedSelect} weight:${weight} cost:${cost} UPDATED:`,
  ];
  switch (type) {
    case 99:
      // clog(`Choose an armor row.`);
      break;
    case 0:
      // clog(`${thisLog}Unarmored`);
      output.unarmored_worn = worn;
      output.unarmored = item;
      output.unarmored_ac = ac;
      output.unarmored_base = base;
      output.unarmored_bulk = bulk;
      // unarmored is always "in use" but is hidden attr,
      // but should be able to drop clothing ie swim, sleep, etc.
      output.unarmored_carried = carriedSelect;
      output.unarmored_row_id = id;
      break;
    case 1:
      // clog(`${thisLog}Armor 1`);
      output.armortype_worn = worn;
      output.armortype = item;
      output.armortype_ac = ac;
      output.armortype_base = base;
      output.armortype_magic = magic;
      output.armortype_bulk = bulk;
      output.armortype_carried = carriedSelect;
      output.armor_weight = weight;
      output.armor_cost = cost;
      output.armortype1_row_id = id;
      break;
    case 2:
      // clog(`${thisLog}Armor 2`);
      output.armortype2_worn = worn;
      output.armortype2 = item;
      output.armortype2_ac = ac;
      output.armortype2_base = base;
      output.armortype2_magic = magic;
      output.armortype2_bulk = bulk;
      output.armortype2_carried = carriedSelect;
      output.armortype2_weight = weight;
      output.armortype2_cost = cost;
      output.armortype2_row_id = id;
      break;
    case 3:
      // clog(`${thisLog}Shield`);
      output.armorshield_worn = worn;
      output.armorshield = item;
      output.armorshield_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorshield_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorshield_magic = magic;
      output.armorshield_mod = mod;
      output.armorshield_bulk = bulk;
      output.armorshield_carried = carriedSelect;
      output.armorshield_weight = weight;
      output.armorshield_cost = cost;
      output.armorshield_row_id = id;
      break;
    case 4:
      // clog(`${thisLog}Helmet`);
      output.armorhelmet_worn = worn;
      output.armorhelmet = item;
      output.armorhelmet_base = base;
      output.armorhelmet_magic = magic;
      output.armorhelmet_carried = carriedSelect;
      output.armorhelmet_weight = weight;
      output.armorhelmet_cost = cost;
      output.armorhelmet_row_id = id;
      break;
    case 5:
      // clog(`${thisLog}Other`);
      output.armorother_worn = worn;
      output.armorother = item;
      output.armorother_ac = ac;
      output.armorother_base = base;
      output.armorother_magic = magic;
      output.armorother_mod = mod;
      output.armorother1_row_id = id;
      break;
    case 6:
      // clog(`${thisLog}Other 2`);
      output.armorother2_worn = worn;
      output.armorother2 = item;
      output.armorother2_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorother2_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorother2_magic = magic;
      output.armorother2_mod = mod;
      output.armorother2_row_id = id;
      break;
    case 7:
      // clog(`${thisLog}Other 3`);
      output.armorother3_worn = worn;
      output.armorother3 = item;
      output.armorother3_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorother3_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorother3_magic = magic;
      output.armorother3_mod = mod;
      output.armorother3_row_id = id;
      break;
    case 8:
      // clog(`${thisLog}Other 4`);
      output.armorother4_worn = worn;
      output.armorother4 = item;
      output.armorother4_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorother4_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorother4_magic = magic;
      output.armorother4_mod = mod;
      output.armorother4_row_id = id;
      break;
    case 9:
      // clog(`${thisLog}Other 5`);
      output.armorother5_worn = worn;
      output.armorother5 = item;
      output.armorother5_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorother5_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorother5_magic = magic;
      output.armorother5_mod = mod;
      output.armorother5_row_id = id;
      break;
    case 10:
      // clog(`${thisLog}Other 6`);
      output.armorother6_worn = worn;
      output.armorother6 = item;
      output.armorother6_ac = ac >= 0 ? 0 : -Math.abs(ac);
      output.armorother6_base = base >= 0 ? 0 : -Math.abs(base);
      output.armorother6_magic = magic;
      output.armorother6_mod = mod;
      output.armorother6_row_id = id;
      break;
    default:
      console.log(`WARNING: Armor row is out of range.`);
      break;
  }
  await setAttrsAsync(output, {silent: true});
  await calcAC(recalc);
};

const createAttack = async (id) => {
  const v = await getAttrsAsync([
    `repeating_equipment_${id}_equipment_item`,
    `repeating_equipment_${id}_equipment_weapon_type`,
    `repeating_equipment_${id}_equipment_weapon_speed`,
    `repeating_equipment_${id}_equipment_weapon_length`,
    `repeating_equipment_${id}_equipment_weapon_space`,
    `repeating_equipment_${id}_equipment_weapon_misc`,
    `repeating_equipment_${id}_equipment_weapon_damagesmallmedium`,
    `repeating_equipment_${id}_equipment_weapon_damagelarge`,
    `repeating_equipment_${id}_equipment_weapon_attackdmgtype`,
    `repeating_equipment_${id}_equipment_weapon_rateoffire`,
    `repeating_equipment_${id}_equipment_weapon_range`,
    `repeating_equipment_${id}_equipment_quantity`,
    `repeating_equipment_${id}_equipment_quantity_max`,
    `repeating_equipment_${id}_equipment_current`,
    `repeating_equipment_${id}_equipment_current_max`,
    `repeating_equipment_${id}_equipment_description`,
  ]);
  const output = {};
  const newID = generateUniqueRowID();
  // clog(`Creating a new attack newID:${newID}`);
  output[`repeating_weapon_${newID}_weapon_name`] = v[`repeating_equipment_${id}_equipment_item`];
  output[`repeating_weapon_${newID}_weapon_attack_type`] = int(v[`repeating_equipment_${id}_equipment_weapon_type`]);
  output[`repeating_weapon_${newID}_weapon_speed`] = v[`repeating_equipment_${id}_equipment_weapon_speed`];
  output[`repeating_weapon_${newID}_weapon_length`] = v[`repeating_equipment_${id}_equipment_weapon_length`];
  output[`repeating_weapon_${newID}_weapon_space`] = v[`repeating_equipment_${id}_equipment_weapon_space`];
  output[`repeating_weapon_${newID}_weapon_misc`] = v[`repeating_equipment_${id}_equipment_weapon_misc`];
  output[`repeating_weapon_${newID}_weapon_damagesmallmedium`] = v[`repeating_equipment_${id}_equipment_weapon_damagesmallmedium`];
  output[`repeating_weapon_${newID}_weapon_damagelarge`] = v[`repeating_equipment_${id}_equipment_weapon_damagelarge`];
  output[`repeating_weapon_${newID}_weapon_attackdmgtype`] = v[`repeating_equipment_${id}_equipment_weapon_attackdmgtype`];
  output[`repeating_weapon_${newID}_weapon_rateoffire`] = v[`repeating_equipment_${id}_equipment_weapon_rateoffire`];
  output[`repeating_weapon_${newID}_weapon_range`] = v[`repeating_equipment_${id}_equipment_weapon_range`];
  output[`repeating_weapon_${newID}_weapon_ammo`] = int(v[`repeating_equipment_${id}_equipment_current`]);
  output[`repeating_weapon_${newID}_weapon_ammo_max`] = int(v[`repeating_equipment_${id}_equipment_current_max`]);
  output[`repeating_weapon_${newID}_weapon_quantity`] = int(v[`repeating_equipment_${id}_equipment_quantity`]);
  output[`repeating_weapon_${newID}_weapon_notes`] = v[`repeating_equipment_${id}_equipment_description`];
  // set new row with equip values then set attack defaults and damage macros
  await setAttrsAsync(output, {silent: true});
  await setWeapons(newID);
  await damageMacro(newID);
};

const generateArmorDetailsArray = async () => {
  const v = await getAttrsAsync(armorRowIDs);
  const idArray = [
    v.unarmored_row_id,
    v.armortype1_row_id,
    v.armortype2_row_id,
    v.armorshield_row_id,
    v.armorhelmet_row_id,
    v.armorother1_row_id,
    v.armorother2_row_id,
    v.armorother3_row_id,
    v.armorother4_row_id,
    v.armorother5_row_id,
    v.armorother6_row_id,
  ].map((id) => (id ? id.toString().toLowerCase() : '0'));
  return idArray;
};

// checks repeating_equipment id against Armor Detail's ids
const testArmorRowIDs = async (id) => {
  const armorDetailsArray = await generateArmorDetailsArray();
  let isMatch = '';
  isMatch = armorDetailsArray.includes(id) ? 1 : 0;
  // clog(`testArmorRowIDs: id:${id} ${isMatch === 0 ? 'No match' : 'Match'} found in armorDetailsArray`);
  return {
    isMatch: isMatch,
    armorDetailsArray: armorDetailsArray,
  };
};

const refreshArmorDetailsArray = async (id) => {
  const output = {};
  const {isMatch, armorDetailsArray} = await testArmorRowIDs(id);
  output.armordetails_array = armorDetailsArray.join(',');
  // clog(`refreshArmorDetailsArray: id:${id} ${isMatch === 0 ? 'No match' : 'Match'} found in armorDetailsArray`);
  await setAttrsAsync(output, {silent: true});
  // clog(`refreshArmorDetailsArray: has been updated.`);
  // console.log(armorDetailsArray);
};

const updateArrayEventListener = `${armorRowIDs.map((stat) => `change:${stat}`).join(' ')}`;
// ensures armordetails_array stays updated when the ids change
on(updateArrayEventListener, async (eventInfo) => {
  const attr = eventInfo.sourceAttribute;
  // console.log(`updateArrayEventListener - ARMOR DETAILS ARRAY HAS CHANGED attr:${attr} sourceType: ${eventInfo.sourceType}`);
  const id = eventInfo.newValue ? eventInfo.newValue.toLowerCase() : '0';
  await refreshArmorDetailsArray(id);
});

// sync/update Armor Details when repeating_equipment armor changes
on(
  'change:repeating_equipment:equipment_item change:repeating_equipment:equipment_armor_worn change:repeating_equipment:equipment_armor_ac change:repeating_equipment:equipment_armor_base change:repeating_equipment:equipment_armor_magic change:repeating_equipment:equipment_armor_mod change:repeating_equipment:equipment_armor_bulk change:repeating_equipment:equipment_carried_select change:repeating_equipment:equipment_weight change:repeating_equipment:equipment_cost',
  async (eventInfo) => {
    const id = eventInfo.sourceAttribute.split('_')[2].toLowerCase();
    if (eventInfo.sourceType === 'sheetworker') return;
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    // checks repeating_equipment id against armor details ids
    const {isMatch} = await testArmorRowIDs(id);
    // if (isMatch) clog(`testArmorRowIDs: id:${id} found in armordetails_array`);
    if (isMatch) await fillArmorDetails(id);
  },
);

// +Add button: fills Armor Details row with repeating_equipment values
// IF the item is already synced, but the armor type has been changed,
// removeEmptyArmorRows tests for duplicate ids and will delete/reset any old rows
on('clicked:repeating_equipment:addarmor change:repeating_equipment:equipment_armor_type', async (eventInfo) => {
  const source = eventInfo.sourceAttribute.toLowerCase();
  const parts = source.split('_');
  const id = parts[2];
  const trigger = parts.slice(3).join('_');
  const attrType = `repeating_equipment_${id}_equipment_armor_type`;
  const attrSync = `repeating_equipment_${id}_equipment_sync_armor_flag`;
  const v = await getAttrsAsync([attrType, attrSync]);
  const output = {};
  const type = int(v[attrType]);
  const synced = int(v[attrSync]);
  // clog(`${trigger} - id:${id} type:${type} synced:${synced === 1}`);
  // Armor Type's set and button clicked OR Type's changed on an already synced item.
  const isArmor = type !== 99;
  const updateArmorDetails = (trigger === 'addarmor' && isArmor) || (trigger === 'equipment_armor_type' && synced === 1);
  if (updateArmorDetails) {
    if (isArmor) {
      await fillArmorDetails(id);
      // This flag update is now inside the block to ensure it only happens when valid
      output[attrSync] = 1;
    } else {
      // Item was synced but is now Type 99: Clean up the flag
      output[attrSync] = 0;
    }
    await removeEmptyArmorRows();
    if (Object.keys(output).length > 0) {
      await setAttrsAsync(output, {silent: true});
    }
  }
});

on('clicked:repeating_equipment:addattack', async (eventInfo) => {
  const id = eventInfo.sourceAttribute.split('_')[2];
  await createAttack(id);
});

// resets the matching Armor Detail row attributes if removed
on('remove:repeating_equipment', async (eventInfo) => {
  const id = eventInfo.sourceAttribute.split('_')[2].toLowerCase();
  const row_removed = 1;
  // console.log({event: 'remove:repeating_equipment', eventInfo, id});
  const {isMatch} = await testArmorRowIDs(id);
  if (isMatch) await syncArmorToEquipment(id, null, row_removed);
});

on('clicked:addturnundead', async (eventInfo) => {
  const output = {};
  const newID = generateUniqueRowID();
  output[`repeating_ability_${newID}_ability_name`] = 'Turn Undead by Type';
  output[`repeating_ability_${newID}_ability_short_description`] = '[Turn Undead by Type](~selected|turn_undead_roll)';
  await setAttrsAsync(output, {silent: true});
});

on('clicked:addturnundead2', async (eventInfo) => {
  const output = {};
  const newID = generateUniqueRowID();
  output[`repeating_ability_${newID}_ability_name`] = 'Turn Undead by HD';
  output[`repeating_ability_${newID}_ability_short_description`] = '[Turn Undead by HD](~selected|turn_undead2_roll)';
  await setAttrsAsync(output, {silent: true});
});

// Spell Tabs and Memorized toggle
on('change:spell_tabs change:toggle_show_memorized change:spell_caster_tabs change:toggle_caster2', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const idArray = await getSectionIDsAsync('spells');
  const output = {};
  const fields = idArray.flatMap((id) => [
    `repeating_spells_${id}_spell_memorized`,
    `repeating_spells_${id}_spell_show_all`,
    `repeating_spells_${id}_spell_level`,
    `repeating_spells_${id}_spell_caster_class`,
  ]);
  const v = await getAttrsAsync(['spell_tabs', 'toggle_show_memorized', 'spell_caster_tabs', 'toggle_caster2', ...fields]);
  const memorizedOnly = int(v.toggle_show_memorized);
  const casterTab = int(v.spell_caster_tabs); // -1, 0, 1
  const hideCaster2 = int(v.toggle_caster2);
  const levelTab = int(v.spell_tabs); // -1, 0, 1, 2, ..., 9
  _.each(idArray, (id) => {
    const thisMemorizedOnly = int(v[`repeating_spells_${id}_spell_memorized`]);
    const thisCaster = int(v[`repeating_spells_${id}_spell_caster_class`]); // 0, 1, 2
    const thisLevel = int(v[`repeating_spells_${id}_spell_level`]); // '?' will be coerced to 0
    output[`repeating_spells_${id}_spell_show_memorized`] = memorizedOnly === 1 && thisMemorizedOnly > 0 ? 1 : 0;
    output[`repeating_spells_${id}_spell_show_all`] = memorizedOnly === 1 ? 0 : 1;
    // show THIS spell if spell level and spell tab match or if show ALL
    if (levelTab === -1 || levelTab === thisLevel) {
      // one caster: ignore caster tabs and show THIS spell
      if (hideCaster2 === 1) {
        output[`repeating_spells_${id}_spell_show`] = 1;
        // multi-caster: continue using caster tabs
      } else if (hideCaster2 === 0) {
        // caster tab is All or spell class is 'n/a': show THIS spell
        if (casterTab === -1 || thisCaster === 0) {
          output[`repeating_spells_${id}_spell_show`] = 1;
          // caster tab is caster1 and spell is caster1: show THIS spell
        } else if (casterTab === 0 && thisCaster === 1) {
          output[`repeating_spells_${id}_spell_show`] = 1;
          // caster tab is caster2 and spell is caster2: show THIS spell
        } else if (casterTab === 1 && thisCaster === 2) {
          output[`repeating_spells_${id}_spell_show`] = 1;
          // hide THIS spell
        } else {
          output[`repeating_spells_${id}_spell_show`] = 0;
        }
      }
      // hide THIS spell if it does not match spell level tab selected
    } else {
      output[`repeating_spells_${id}_spell_show`] = 0;
    }
  });
  await setAttrsAsync(output, {silent: true});
});

// Spell Tabs level change sync
on('change:repeating_spells:spell_level change:repeating_spells:spell_caster_class', async (eventInfo) => {
  // if API || sheetworker is creating the row: exit
  if (eventInfo.sourceType !== 'player') return;

  const id = eventInfo.sourceAttribute.split('_')[2];
  const v = await getAttrsAsync([`repeating_spells_${id}_spell_level`, `repeating_spells_${id}_spell_caster_class`, 'spell_caster_tabs', 'spell_tabs']);
  const output = {};
  const casterTab = int(v.spell_caster_tabs); // 0, 1, -1
  const thisCaster = int(v[`repeating_spells_${id}_spell_caster_class`]); // 0, 1, 2
  const thisLevel = v[`repeating_spells_${id}_spell_level`]; // can be '?'
  const levelTab = int(v.spell_tabs);
  // jumps to spell level tab unless Show All or same level tab
  output.spell_tabs = levelTab >= 0 && levelTab !== thisLevel ? thisLevel : levelTab;
  // jumps to caster class tab unless Show All or same caster tab
  output.spell_caster_tabs = casterTab !== -1 && thisCaster <= 1 ? 0 : 1;
  await setAttrsAsync(output, {silent: true});
});

const setSpellsCasterClass = async () => {
  const idArray = await getSectionIDsAsync('spells');
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_spells_${id}_spell_caster_class`]);
  const v = await getAttrsAsync(['caster_class1_name', 'caster_class2_name', 'caster_class1_level', 'caster_class2_level', ...fields]);
  const caster1Name = v.caster_class1_name;
  const caster2Name = v.caster_class2_name;
  const caster1Level = int(v.caster_class1_level);
  const caster2Level = int(v.caster_class2_level);
  _.each(idArray, (id) => {
    const thisClass = int(v[`repeating_spells_${id}_spell_caster_class`]);
    switch (thisClass) {
      case 0:
        output[`repeating_spells_${id}_spell_caster_class_name`] = '';
        // clog(`thisClass 0:${thisClass}`);
        break;
      case 1:
        output[`repeating_spells_${id}_spell_caster_class_name`] = caster1Name;
        output[`repeating_spells_${id}_spell_caster_class_level`] = caster1Level;
        // clog(`thisClass 1:${thisClass}`);
        break;
      case 2:
        output[`repeating_spells_${id}_spell_caster_class_name`] = caster2Name;
        output[`repeating_spells_${id}_spell_caster_class_level`] = caster2Level;
        // clog(`thisClass 2:${thisClass}`);
        break;
      default:
        console.log(`WARNING: spell_caster_class value not recognized.`);
        break;
    }
  });
  await setAttrsAsync(output, {silent: true});
};

// Update ALL Spells to match new Caster and/or Level
on('change:caster_class1_name change:caster_class2_name change:caster_class1_level change:caster_class2_level', async (eventInfo) => {
  // clog(`spell changed by who:${eventInfo.sourceType}`);
  await setSpellsCasterClass();
});

// Set Caster Class and level for THIS Spell based on Caster Tab
on('change:repeating_spells:spell_name change:repeating_spells:spell_caster_class', async (eventInfo) => {
  // console.log(`sourceType:${eventInfo.sourceType}`);
  // if API || sheetworker is creating the row: exit
  if (eventInfo.sourceType !== 'player') return;

  const id = eventInfo.sourceAttribute.split('_')[2];
  const previousValue = eventInfo.previousValue;
  const trigger = eventInfo.sourceAttribute.split('_').slice(3).join('_');
  const newSpell = previousValue === undefined && trigger === 'spell_name' ? 1 : 0;
  const v = await getAttrsAsync([
    `repeating_spells_${id}_spell_caster_class`,
    'caster_class1_name',
    'caster_class1_level',
    'caster_class2_name',
    'caster_class2_level',
    'spell_caster_tabs',
    'toggle_caster2',
  ]);
  const output = {};
  const caster1Name = v.caster_class1_name;
  const caster2Name = v.caster_class2_name;
  const caster1Level = int(v.caster_class1_level);
  const caster2Level = int(v.caster_class2_level);
  const showCaster2 = int(v.toggle_caster2);
  const casterTab = int(v.spell_caster_tabs); // 0, 1, -1
  let thisClass = int(v[`repeating_spells_${id}_spell_caster_class`]); // 0, 1, 2

  // Caster Class 2 is enabled
  if (showCaster2 === 0) {
    // tests for New and that it's not on the All tab
    if (newSpell === 1 && casterTab !== -1) thisClass = casterTab === 0 ? 1 : 2;
  }

  switch (thisClass) {
    case 0:
      output[`repeating_spells_${id}_spell_caster_class_name`] = '';
      // clog(`Set Caster Class to N/A`);
      break;
    case 1:
      output[`repeating_spells_${id}_spell_caster_class_name`] = caster1Name;
      output[`repeating_spells_${id}_spell_caster_class_level`] = caster1Level;
      // clog(`Set Caster Class to ${caster1Name}`);
      break;
    case 2:
      output[`repeating_spells_${id}_spell_caster_class_name`] = caster2Name;
      output[`repeating_spells_${id}_spell_caster_class_level`] = caster2Level;
      // clog(`Set Caster Class to ${caster2Name}`);
      break;
    default:
      console.log(`WARNING: spell_caster_class value not recognized.`);
      break;
  }
  await setAttrsAsync(output, {silent: true});
});

// Set Spell's Level for new spells based selected Spell level Tab
on('change:repeating_spells:spell_name', async (eventInfo) => {
  // console.log(`sourceType:${eventInfo.sourceType}`);
  // if API || sheetworker is creating the row: exit
  if (eventInfo.sourceType !== 'player') return;

  const id = eventInfo.sourceAttribute.split('_')[2];
  const v = await getAttrsAsync([`repeating_spells_${id}_spell_level`, 'spell_tabs']);
  const output = {};
  const levelTab = int(v.spell_tabs);
  const thisSpellLevel = v[`repeating_spells_${id}_spell_level`]; // can be '?'
  // console.log(`Δ detected: [Setting Spell Level based on Spell Tab] SpellTab:${levelTab} ThisSpellLvl:${thisSpellLevel}`);
  // test if Spell Tab is set to 'All' or if this Spell's Lvl has already been set
  if (levelTab === -1 || thisSpellLevel != '?') return;
  output[`repeating_spells_${id}_spell_level`] = levelTab;
  await setAttrsAsync(output, {silent: true});
});

// ToHitACadj Toggle
const getToHitACadjUpdate = async (v, id) => {
  // clog(`Δ detected: getToHitACadjUpdate for id:${id}`);
  const output = {};
  const hideAR = int(v.toggle_ar);
  const includeToHitACadj = int(v[`repeating_weapon_${id}_weapon_tohitacadj_flag`]);
  // clog(`includeToHitACadj:${includeToHitACadj} hideAR:${hideAR}`);
  output[`repeating_weapon_${id}_weapon_tohitacadj`] =
    includeToHitACadj === 1 && hideAR === 0
      ? '{{ToHitArmorType0=@{weapon_thac_adj0}}} {{ToHitArmorType1=@{weapon_thac_adj1}}} {{ToHitArmorType2=@{weapon_thac_adj2}}} {{ToHitArmorType3=@{weapon_thac_adj3}}} {{ToHitArmorType4=@{weapon_thac_adj4}}} {{ToHitArmorType5=@{weapon_thac_adj5}}} {{ToHitArmorType6=@{weapon_thac_adj6}}} {{ToHitArmorType7=@{weapon_thac_adj7}}} {{ToHitArmorType8=@{weapon_thac_adj8}}} {{ToHitArmorType9=@{weapon_thac_adj9}}} {{ToHitArmorType10=@{weapon_thac_adj10}}}'
      : '{{ToHitArmorType0}} {{ToHitArmorType1}} {{ToHitArmorType2}} {{ToHitArmorType3}} {{ToHitArmorType4}} {{ToHitArmorType5}} {{ToHitArmorType6}} {{ToHitArmorType7}} {{ToHitArmorType8}} {{ToHitArmorType9}} {{ToHitArmorType10}}';
  return output;
};

on(
  'change:repeating_weapon:weapon_tohitacadj_flag change:repeating_weapon:weapon_thac_adj0 change:repeating_weapon:weapon_thac_adj1 change:repeating_weapon:weapon_thac_adj2 change:repeating_weapon:weapon_thac_adj3 change:repeating_weapon:weapon_thac_adj4 change:repeating_weapon:weapon_thac_adj5 change:repeating_weapon:weapon_thac_adj6 change:repeating_weapon:weapon_thac_adj7 change:repeating_weapon:weapon_thac_adj8 change:repeating_weapon:weapon_thac_adj9 change:repeating_weapon:weapon_thac_adj10',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    const id = eventInfo.sourceAttribute.split('_')[2];
    const v = await getAttrsAsync([`repeating_weapon_${id}_weapon_tohitacadj_flag`, 'toggle_ar']);
    const output = await getToHitACadjUpdate(v, id);
    await setAttrsAsync(output, {silent: true});
  },
);

on('change:toggle_ar', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const output = {};
  const idArray = await getSectionIDsAsync('repeating_weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_tohitacadj_flag`]);
  fields.push('toggle_ar');
  const v = await getAttrsAsync(fields);
  idArray.forEach((id) => {
    const rowUpdate = getToHitACadjUpdate(v, id);
    Object.assign(output, rowUpdate);
  });
  await setAttrsAsync(output, {silent: true});
});

// Matrix or THAC0 Toggle for repeating_weapon
const getToHitRowUpdate = async (v, id, isLocal) => {
  // clog(`Δ detected: getToHitRowUpdate for id:${id}`);
  const output = {};
  const whichTable = int(v.toggle_to_hit_table); // MATRIX or THAC0
  const hideToHit = int(v.hide_to_hit_table); //
  const attrSelect = `repeating_weapon_${id}_weapon_whisper_to_hit_select`;
  const attrMacro = `repeating_weapon_${id}_weapon_whisper_to_hit`;
  let thishitTableSelect = int(v[attrSelect]);
  let thishitTableMacro = '';
  const noMacro = '&nbsp;';
  const matrixMacro = `/ss &{template:attacks-table} {{color=@{color_option}}} {{ToHitAC-10=[[ @{thac-10} ]]}} {{ToHitAC-9=[[ @{thac-9} ]]}} {{ToHitAC-8=[[ @{thac-8} ]]}} {{ToHitAC-7=[[ @{thac-7} ]]}} {{ToHitAC-6=[[ @{thac-6} ]]}} {{ToHitAC-5=[[ @{thac-5} ]]}} {{ToHitAC-4=[[ @{thac-4} ]]}} {{ToHitAC-3=[[ @{thac-3} ]]}} {{ToHitAC-2=[[ @{thac-2} ]]}} {{ToHitAC-1=[[ @{thac-1} ]]}} {{ToHitAC0=[[ @{thac0} ]]}} {{ToHitAC1=[[ @{thac1} ]]}} {{ToHitAC2=[[ @{thac2} ]]}} {{ToHitAC3=[[ @{thac3} ]]}} {{ToHitAC4=[[ @{thac4} ]]}} {{ToHitAC5=[[ @{thac5} ]]}} {{ToHitAC6=[[ @{thac6} ]]}} {{ToHitAC7=[[ @{thac7} ]]}} {{ToHitAC8=[[ @{thac8} ]]}} {{ToHitAC9=[[ @{thac9} ]]}} {{ToHitAC10=[[ @{thac10} ]] }}`;
  const thac0Macro = `/ss &{template:attacks-table} {{color=@{color_option}}} {{ToHitAC-10=[[ @{thac0-10} ]]}} {{ToHitAC-9=[[ @{thac0-9} ]]}} {{ToHitAC-8=[[ @{thac0-8} ]]}} {{ToHitAC-7=[[ @{thac0-7} ]]}} {{ToHitAC-6=[[ @{thac0-6} ]]}} {{ToHitAC-5=[[ @{thac0-5} ]]}} {{ToHitAC-4=[[ @{thac0-4} ]]}} {{ToHitAC-3=[[ @{thac0-3} ]]}} {{ToHitAC-2=[[ @{thac0-2} ]]}} {{ToHitAC-1=[[ @{thac0-1} ]]}} {{ToHitAC0=[[ @{thac00} ]]}} {{ToHitAC1=[[ @{thac01} ]]}} {{ToHitAC2=[[ @{thac02} ]]}} {{ToHitAC3=[[ @{thac03} ]]}} {{ToHitAC4=[[ @{thac04} ]]}} {{ToHitAC5=[[ @{thac05} ]]}} {{ToHitAC6=[[ @{thac06} ]]}} {{ToHitAC7=[[ @{thac07} ]]}} {{ToHitAC8=[[ @{thac08} ]]}} {{ToHitAC9=[[ @{thac09} ]]}} {{ToHitAC10=[[ @{thac010} ]] }}`;
  if (isLocal) {
    // clog(`getToHitRowUpdate: USE LOCAL CHANGE`);
    if (thishitTableSelect === 2) {
      thishitTableMacro = noMacro;
    } else {
      if (whichTable === 0) {
        thishitTableMacro = matrixMacro;
        thishitTableSelect = 0;
      } else {
        thishitTableMacro = thac0Macro;
        thishitTableSelect = 1;
      }
    }
  } else {
    // clog(`getToHitRowUpdate: USE GLOBAL CHANGE`);
    // use global
    if (hideToHit) {
      thishitTableMacro = noMacro;
      thishitTableSelect = 2;
    } else {
      if (whichTable === 0) {
        thishitTableMacro = matrixMacro;
        thishitTableSelect = 0;
      } else {
        thishitTableMacro = thac0Macro;
        thishitTableSelect = 1;
      }
    }
  }
  output[attrMacro] = thishitTableMacro;
  output[attrSelect] = thishitTableSelect;
  return output;
};

on('change:toggle_to_hit_table change:hide_to_hit_table', async (eventInfo) => {
  // hide/show to-Hit? isLocal should override global sheet settings
  const idArray = await getSectionIDsAsync('weapon');
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_whisper_to_hit_select`, `repeating_weapon_${id}_weapon_whisper_to_hit`]);
  const v = await getAttrsAsync(['toggle_to_hit_table', 'hide_to_hit_table', ...fields]);
  const isLocal = 0;
  // Map the IDs to an array of Promises
  const updatePromises = idArray.map((id) => getToHitRowUpdate(v, id, isLocal));
  // Wait for all rows to calculate
  const results = await Promise.all(updatePromises);
  // Merge all result objects into one output object
  const output = Object.assign({}, ...results);
  await setAttrsAsync(output, {silent: true});
});

on('change:repeating_weapon:weapon_whisper_to_hit_select', async (eventInfo) => {
  const id = eventInfo.sourceAttribute.split('_')[2];
  const v = await getAttrsAsync(['toggle_to_hit_table', `repeating_weapon_${id}_weapon_whisper_to_hit_select`, `repeating_weapon_${id}_weapon_whisper_to_hit`]);
  const isLocal = 1;
  const output = await getToHitRowUpdate(v, id, isLocal);
  await setAttrsAsync(output, {silent: true});
});

// Weapon Proficiency Toggle
on('change:weapon_proficiency_initial change:weapon_proficiency_added_per_level change:weapon_proficiency_penalty', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const idArray = await getSectionIDsAsync('weapon');
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_prof_flag`]);
  const v = await getAttrsAsync(['weapon_proficiency_penalty', ...fields]);
  const thispenalty = int(v.weapon_proficiency_penalty);
  _.each(idArray, (id) => {
    const thisflag = int(v[`repeating_weapon_${id}_weapon_prof_flag`]);
    output[`repeating_weapon_${id}_weapon_prof`] = thispenalty;
    output[`repeating_weapon_${id}_weapon_prof_pen`] = thisflag === 0 ? '0' : thispenalty;
  });
  await setAttrsAsync(output, {silent: true});
  // clog('Weapon Proficiency has been re-calculated');
});

on('change:repeating_weapon:weapon_prof_flag', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const id = eventInfo.sourceAttribute.split('_')[2];
  const output = {};
  const v = await getAttrsAsync(['weapon_proficiency_penalty', `repeating_weapon_${id}_weapon_prof_flag`]);
  const thispenalty = int(v.weapon_proficiency_penalty);
  const thisflag = int(v[`repeating_weapon_${id}_weapon_prof_flag`]);
  output[`repeating_weapon_${id}_weapon_prof`] = thispenalty;
  output[`repeating_weapon_${id}_weapon_prof_pen`] = thisflag === 0 ? '0' : thispenalty;
  await setAttrsAsync(output, {silent: true});
  // clog('Weapon Proficiency has been re-calculated');
});

// Weapon Backstab Toggle
on('change:backstab change:backstab_bonus change:toggle_thief_skills', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const idArray = await getSectionIDsAsync('weapon');
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_backstab_flag`]);
  const v = await getAttrsAsync(['backstab', 'backstab_bonus', 'toggle_thief_skills', ...fields]);
  const thiefSkills = int(v.toggle_thief_skills);
  const thisMult = int(v.backstab);
  const thisBonus = int(v.backstab_bonus);
  _.each(idArray, (id) => {
    const thisFlag = int(v[`repeating_weapon_${id}_weapon_backstab_flag`]);
    if (thiefSkills === 0) {
      output[`repeating_weapon_${id}_weapon_backstab_var`] = thisFlag === 0 ? 0 : `+${thisBonus}`;
      output[`repeating_weapon_${id}_weapon_backstab_bonus`] = thisFlag === 0 ? 0 : thisBonus;
      output[`repeating_weapon_${id}_weapon_backstab`] = thisFlag === 0 ? 1 : `x${thisMult}`;
      output[`repeating_weapon_${id}_weapon_backstab_mult`] = thisFlag === 0 ? 1 : thisMult;
    }
    if (thiefSkills === 1) {
      output[`repeating_weapon_${id}_weapon_backstab_var`] = 0;
      output[`repeating_weapon_${id}_weapon_backstab_bonus`] = 0;
      output[`repeating_weapon_${id}_weapon_backstab`] = 1;
      output[`repeating_weapon_${id}_weapon_backstab_mult`] = 1;
    }
  });
  await setAttrsAsync(output, {silent: true});
});

on('change:repeating_weapon:weapon_backstab_flag', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const id = eventInfo.sourceAttribute.split('_')[2];
  const output = {};
  const v = await getAttrsAsync(['backstab', 'backstab_bonus', 'toggle_thief_skills', `repeating_weapon_${id}_weapon_backstab_flag`]);
  const thiefSkills = int(v.toggle_thief_skills);
  const thisMult = int(v.backstab);
  const thisBonus = int(v.backstab_bonus);
  const thisFlag = int(v[`repeating_weapon_${id}_weapon_backstab_flag`]);
  if (thiefSkills === 0) {
    output[`repeating_weapon_${id}_weapon_backstab_var`] = thisFlag === 0 ? 0 : `+${thisBonus}`;
    output[`repeating_weapon_${id}_weapon_backstab_bonus`] = thisFlag === 0 ? 0 : thisBonus;
    output[`repeating_weapon_${id}_weapon_backstab`] = thisFlag === 0 ? 1 : `x${thisMult}`;
    output[`repeating_weapon_${id}_weapon_backstab_mult`] = thisFlag === 0 ? 1 : thisMult;
  }
  if (thiefSkills === 1) {
    output[`repeating_weapon_${id}_weapon_backstab_var`] = 0;
    output[`repeating_weapon_${id}_weapon_backstab_bonus`] = 0;
    output[`repeating_weapon_${id}_weapon_backstab`] = 1;
    output[`repeating_weapon_${id}_weapon_backstab_mult`] = 1;
  }
  await setAttrsAsync(output, {silent: true});
});

on('change:repeating_weapon:weapon_dual', async (eventInfo) => {
  const id = eventInfo.sourceAttribute.split('_')[2];
  const output = {};
  const v = await getAttrsAsync(['dual_pen_primary', 'dual_pen_secondary', `repeating_weapon_${id}_weapon_dual`]);
  // clog('this weapon attack Type has been re-calculated');
  const primary = int(v.dual_pen_primary);
  const secondary = int(v.dual_pen_secondary);
  const attack_type = v[`repeating_weapon_${id}_weapon_dual`];
  let handed_mod = 0;
  if (attack_type === 'Normal') handed_mod = 0;
  else if (attack_type === 'Primary') handed_mod = primary;
  else if (attack_type === 'Secondary') handed_mod = secondary;
  const thispenalty = Math.min(0, handed_mod);
  output[`repeating_weapon_${id}_weapon_dual_pen`] = thispenalty;
  await setAttrsAsync(output, {silent: true});
});

const syncDualPen = async () => {
  const idArray = await getSectionIDsAsync('weapon');
  const output = {};
  const fields = idArray.flatMap((id) => [`repeating_weapon_${id}_weapon_critdamage_flag`, `repeating_weapon_${id}_weapon_critdamage_mult`]);
  const v = await getAttrsAsync(['dual_pen_primary', 'dual_pen_secondary', ...fields]);
  // clog('Weapon Attack Type has been re-calculated');
  const primary = int(v.dual_pen_primary);
  const secondary = int(v.dual_pen_secondary);
  _.each(idArray, (id) => {
    const attack_type = v[`repeating_weapon_${id}_weapon_dual`];
    let handed_mod = 0;
    if (attack_type === 'Primary') handed_mod = primary;
    else if (attack_type === 'Secondary') handed_mod = secondary;
    const thispenalty = Math.min(0, handed_mod);
    output[`repeating_weapon_${id}_weapon_dual_pen`] = thispenalty;
  });
  await setAttrsAsync(output);
};

// Weapon Dual-Wield Calc Penalty
on('change:dual_pen_primary change:dual_pen_secondary change:dexterity', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const v = await getAttrsAsync(['dexterity']);
  // clog('Weapon Attack Type has been re-calculated');
  const output = {};
  const dex = int(v.dexterity);
  let dex_mod = 0;
  if (dex < 6) {
    dex_mod = Math.max(-3, dex - 6);
    // clog(`low dex penalty: ${dex_mod}`);
  } else if (dex >= 18) {
    dex_mod = Math.min(5, Math.floor(dex / 3) - 3);
    // clog(`very high dex penalty: ${dex_mod}`);
  } else if (dex > 15) {
    dex_mod = dex - 15;
    // clog(`high dex penalty: ${dex_mod}`);
  }
  const primary_mod = Math.min(0, dex_mod - 2);
  const secondary_mod = Math.min(0, dex_mod - 4);
  output.dual_pen_primary = primary_mod;
  output.dual_pen_secondary = secondary_mod;
  await setAttrsAsync(output, {silent: true});
  await syncDualPen();
});

// Weapon Range: Parse Ranges
const calcRange = async (id) => {
  const fields = [
    `repeating_weapon_${id}_weapon_range`,
    `repeating_weapon_${id}_weapon_range_short`,
    `repeating_weapon_${id}_weapon_range_medium`,
    `repeating_weapon_${id}_weapon_range_long`,
    `repeating_weapon_${id}_weapon_attack_type`,
    `repeating_weapon_${id}_weapon_range_error`,
  ];
  const v = await getAttrsAsync(fields);
  const output = {};
  // attack types selector: melee=0, ranged=1, touch=2, ranged_touch=3
  const thisType = int(v[`repeating_weapon_${id}_weapon_attack_type`]);
  if (thisType === 0 || thisType === 2) return;
  let thisRange = v[`repeating_weapon_${id}_weapon_range`];
  // remove quotes to prevent NaN (ie distance indicators)
  thisRange = thisRange.replace(/'/g, '');
  thisRange = thisRange.replace(/"/g, '');
  // parse ranges
  const thisRangeArray = thisRange.split('/').join(',').split(' ').join(',').split('-').join(',').split(',');
  // clog(`thisRangeArray: ${thisRangeArray}`);
  const thisRangeShort = Number(thisRangeArray[0]);
  let thisRangeMedium = Number(thisRangeArray[1]);
  let thisRangeLong = Number(thisRangeArray[2]);

  // clog(`Attack is Ranged. repeating_weapon_weapon_attack_type = ${thisType}`);

  // if only a single number is entered, make it Long ie Manticore spikes
  if (thisRangeArray.length === 1 && thisRangeShort >= 0 && !thisRangeMedium && !thisRangeLong) {
    thisRangeMedium = thisRangeShort;
    thisRangeLong = thisRangeShort;
  }
  // clog(`thisRangeShort: ${thisRangeShort} |thisRangeMedium: ${thisRangeMedium} |thisRangeLong: ${thisRangeLong}`);

  // check to see if range is in the proper format.
  if (Number.isNaN(thisRangeShort)) {
    output[`repeating_weapon_${id}_weapon_range_short`] = 0;
    output[`repeating_weapon_${id}_weapon_range_error`] = thisRange === '' ? 1 : 0;
    // clog(`WARNING: Field is not in the proper format.`);
  } else {
    output[`repeating_weapon_${id}_weapon_range_short`] = thisRangeShort;
  }
  if (Number.isNaN(thisRangeMedium)) {
    output[`repeating_weapon_${id}_weapon_range_medium`] = 0;
    output[`repeating_weapon_${id}_weapon_range_error`] = thisRange === '' ? 1 : 0;
    // clog(`WARNING: Field is not in the proper format.`);
  } else {
    output[`repeating_weapon_${id}_weapon_range_medium`] = thisRangeMedium;
  }
  if (Number.isNaN(thisRangeLong)) {
    output[`repeating_weapon_${id}_weapon_range_long`] = 0;
    output[`repeating_weapon_${id}_weapon_range_error`] = thisRange === '' ? 1 : 0;
    // clog(`WARNING: Field is not in the proper format.`);
  } else {
    output[`repeating_weapon_${id}_weapon_range_long`] = thisRangeLong;
  }
  if (!Number.isNaN(thisRangeShort) && !Number.isNaN(thisRangeMedium) && !Number.isNaN(thisRangeLong)) {
    output[`repeating_weapon_${id}_weapon_range_error`] = 1;
  } else {
    // clog(`Value did not parse.`);
  }
  await setAttrsAsync(output, {silent: true});
};

on('change:repeating_weapon:weapon_range change:repeating_weapon:weapon_attack_type', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const id = eventInfo.sourceAttribute.split('_')[2];
  await calcRange(id);
});

// set flag for css to show/hide fields according to weapon type
on('change:repeating_weapon:weapon_attack_type', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const id = eventInfo.sourceAttribute.split('_')[2];
  const v = await getAttrsAsync([`repeating_weapon_${id}_weapon_attack_type`, `repeating_weapon_${id}_weapon_attack_type_flag`]);
  const output = {};
  const currentType = int(v[`repeating_weapon_${id}_weapon_attack_type`]);
  const currentTypeFlag = int(v[`repeating_weapon_${id}_weapon_attack_type_flag`]);
  if (currentType !== currentTypeFlag) {
    output[`repeating_weapon_${id}_weapon_attack_type_flag`] = currentType;
  }
  await setAttrsAsync(output, {silent: true});
});

// HP Calcs
const calcHP = async () => {
  // clog('HP re-calculated');
  const v = await getAttrsAsync(['hitpoints', 'hitpoints_max', 'sync_hp_flag', 'toggle_npc', 'hitpoints_1_class', 'hitpoints_2_class', 'hitpoints_3_class']);
  const output = {};
  const isMonster = int(v.toggle_npc);
  let syncHpFlag = int(v.sync_hp_flag);
  // if monster do not sync, otherwise follow user settings
  syncHpFlag = isMonster ? 0 : syncHpFlag;
  const hitPointsMax = int(v.hitpoints_max);
  const hitpoints_1_class = Math.max(0, float(v.hitpoints_1_class).toFixed(2));
  const hitpoints_2_class = Math.max(0, float(v.hitpoints_2_class).toFixed(2));
  const hitpoints_3_class = Math.max(0, float(v.hitpoints_3_class).toFixed(2));
  const class1 = hitpoints_1_class !== 0 ? 1 : 0;
  const class2 = hitpoints_2_class !== 0 ? 1 : 0;
  const class3 = hitpoints_3_class !== 0 ? 1 : 0;
  const numberOfClasses = class1 + class2 + class3;
  const totalClassHP = hitpoints_1_class + hitpoints_2_class + hitpoints_3_class;
  // only show decimal when multi-class
  const totalHP = +numberOfClasses > 1 ? float(totalClassHP / numberOfClasses).toFixed(2) : totalClassHP;
  // remainder no longer needed. decimal is now shown with multi-class hitpoints_total
  const remainder = +(totalHP % 1).toFixed(2);
  // const fractionalHP = remainder <= 0.4 ? 0 : 1;
  // clog(`totalHP:${totalHP} remainder:${remainder} fractionalHP:${fractionalHP}`);
  output.hitpoints_class_total = totalClassHP;
  output.hp_quotient = numberOfClasses;
  output.hitpoints_total = totalHP;
  // output.hitpoints_max = syncHpFlag ? Math.round(totalHP) : hitPointsMax;
  // no longer needed. decimal is now shown with multi-class hitpoints_total
  output.hitpoints_remainder_total = remainder;
  output.hitpoints_max = syncHpFlag ? Math.round(totalHP) : hitPointsMax;
  await setAttrsAsync(output, {silent: true});
};

on('change:toggle_npc change:sync_hp_flag change:hitpoints change:hitpoints_max change:hitpoints_1_class change:hitpoints_2_class change:hitpoints_3_class', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await calcHP();
});

// AC Calcs
const calcAC = async (recalc) => {
  // clog('Armor re-calculated');
  const v = await getAttrsAsync([
    ...armorAttrs,
    'armor_rating_flag',
    'armorbonus',
    'armorbonus_inverted',
    'armorbonus_toggle',
    'armorclass',
    'armorclass_magic',
    'armorclass_mod',
    'autocalc_ac',
    'current_encumbrance_move',
    'sync_ac_flag',
    'toggle_npc',
  ]);
  const autoCalcAcFlag = int(v.autocalc_ac);
  if (autoCalcAcFlag + recalc === 0) return;
  // RecalcAC button overrides sync checkbox = continue
  // Or sync is on and an armor Δ detected = continue
  const output = {};
  const armorClass = int(v.armorclass);
  const isMonster = int(v.toggle_npc);
  let syncAcFlag = int(v.sync_ac_flag);
  // if monster do not sync, otherwise follow user settings
  syncAcFlag = isMonster ? 0 : syncAcFlag;
  const armorRatingFlag = int(v.armor_rating_flag);
  const armorShield_mod = int(v.armorshield_mod) * -1;
  const armorOther_mod = int(v.armorother_mod) * -1;
  const armorOther2_mod = int(v.armorother2_mod) * -1;
  const armorOther3_mod = int(v.armorother3_mod) * -1;
  const armorOther4_mod = int(v.armorother4_mod) * -1;
  const armorOther5_mod = int(v.armorother5_mod) * -1;
  const armorOther6_mod = int(v.armorother6_mod) * -1;
  const armorType_magic = int(v.armortype_magic) * -1;
  const armorType2_magic = int(v.armortype2_magic) * -1;
  const armorShield_magic = int(v.armorshield_magic) * -1;
  const armorHelmet_magic = int(v.armorhelmet_magic) * -1;
  const armorOther_magic = int(v.armorother_magic) * -1;
  const armorOther2_magic = int(v.armorother2_magic) * -1;
  const armorOther3_magic = int(v.armorother3_magic) * -1;
  const armorOther4_magic = int(v.armorother4_magic) * -1;
  const armorOther5_magic = int(v.armorother5_magic) * -1;
  const armorOther6_magic = int(v.armorother6_magic) * -1;
  const unarmored_worn = int(v.unarmored_worn);
  const armorType_worn = int(v.armortype_worn);
  const armorType2_worn = int(v.armortype2_worn);
  const armorShield_worn = int(v.armorshield_worn);
  const armorHelmet_worn = int(v.armorhelmet_worn);
  const armorOther_worn = int(v.armorother_worn);
  const armorOther2_worn = int(v.armorother2_worn);
  const armorOther3_worn = int(v.armorother3_worn);
  const armorOther4_worn = int(v.armorother4_worn);
  const armorOther5_worn = int(v.armorother5_worn);
  const armorOther6_worn = int(v.armorother6_worn);
  // check encumbrance/bulk for DEX penalty
  const current_encumbrance_move = int(v.current_encumbrance_move);
  let armorBonusToggle = int(v.armorbonus_toggle);
  let armorBonus = int(v.armorbonus);
  let encumbranceConditionFlag = 0;
  // encumbered and has a DEX bonus
  if (current_encumbrance_move === 3 && armorBonus < 0) {
    armorBonusToggle = 0;
    armorBonus = 0;
    encumbranceConditionFlag = 1;
    // toggle off DEX only if there is a DEX bonus
  } else if (armorBonus < 0) {
    armorBonus = int(v.armorbonus) * armorBonusToggle;
  } else {
    armorBonus = int(v.armorbonus);
  }
  output.encumbrance_flag = encumbranceConditionFlag;
  const unarmored_base = int(v.unarmored_base, 10); // "-" should be AR 10
  const armorType_base = int(v.armortype_base);
  const armorType2_base = int(v.armortype2_base);
  const armorShield_base = int(v.armorshield_base);
  const armorOther_base = int(v.armorother_base);
  // must do the extra checks on these to ensure they are bonuses and not flat AC|AR values
  const armorOther2_base = int(v.armorother2_base) >= 0 ? 0 : -Math.abs(int(v.armorother2_base));
  const armorOther3_base = int(v.armorother3_base) >= 0 ? 0 : -Math.abs(int(v.armorother3_base));
  const armorOther4_base = int(v.armorother4_base) >= 0 ? 0 : -Math.abs(int(v.armorother4_base));
  const armorOther5_base = int(v.armorother5_base) >= 0 ? 0 : -Math.abs(int(v.armorother5_base));
  const armorOther6_base = int(v.armorother6_base) >= 0 ? 0 : -Math.abs(int(v.armorother6_base));
  const unarmored_ac = int(v.unarmored_ac);
  const armorType_ac = int(v.armortype_ac);
  const armorType2_ac = int(v.armortype2_ac);
  const armorShield_ac = int(v.armorshield_ac);
  const armorOther_ac = int(v.armorother_ac);
  // must do the extra checks on these to ensure they are bonuses and not flat AC|AR values
  const armorOther2_ac = int(v.armorother2_ac) >= 0 ? 0 : -Math.abs(int(v.armorother2_ac));
  const armorOther3_ac = int(v.armorother3_ac) >= 0 ? 0 : -Math.abs(int(v.armorother3_ac));
  const armorOther4_ac = int(v.armorother4_ac) >= 0 ? 0 : -Math.abs(int(v.armorother4_ac));
  const armorOther5_ac = int(v.armorother5_ac) >= 0 ? 0 : -Math.abs(int(v.armorother5_ac));
  const armorOther6_ac = int(v.armorother6_ac) >= 0 ? 0 : -Math.abs(int(v.armorother6_ac));
  const armorType_baseValue = armorType_worn ? armorType_base : 10;
  const armorType2_baseValue = armorType2_worn ? armorType2_base : 10;
  const armorShield_baseValue = armorShield_worn ? armorShield_base : 0;
  const armorOther_baseValue = armorOther_worn ? armorOther_base : 10;
  const armorOther2_baseValue = armorOther2_worn ? armorOther2_base : 0;
  const armorOther3_baseValue = armorOther3_worn ? armorOther3_base : 0;
  const armorOther4_baseValue = armorOther4_worn ? armorOther4_base : 0;
  const armorOther5_baseValue = armorOther5_worn ? armorOther5_base : 0;
  const armorOther6_baseValue = armorOther6_worn ? armorOther6_base : 0;
  const unArmored_baseValue = unarmored_worn ? unarmored_base : 10;
  const armorType_acValue = armorType_worn ? armorType_ac : 10;
  const armorType2_acValue = armorType2_worn ? armorType2_ac : 10;
  const armorShield_acValue = armorShield_worn ? armorShield_ac : 0;
  const armorOther_acValue = armorOther_worn ? armorOther_ac : 10;
  const armorOther2_acValue = armorOther2_worn ? armorOther2_ac : 0;
  const armorOther3_acValue = armorOther3_worn ? armorOther3_ac : 0;
  const armorOther4_acValue = armorOther4_worn ? armorOther4_ac : 0;
  const armorOther5_acValue = armorOther5_worn ? armorOther5_ac : 0;
  const armorOther6_acValue = armorOther6_worn ? armorOther6_ac : 0;
  const unArmored_acValue = unarmored_worn ? unarmored_ac : 10;
  const shieldModValue = armorShield_worn ? armorShield_mod : 0;
  const shieldMagicValue = armorShield_worn ? armorShield_magic : 0;
  const baseAR_best =
    Math.min(armorType_base, armorType2_base, armorOther_base, unarmored_base) +
    armorShield_base +
    armorOther2_base +
    armorOther3_base +
    armorOther4_base +
    armorOther5_base +
    armorOther6_base;
  const baseAC_best =
    Math.min(armorType_ac, armorType2_ac, armorOther_ac, unarmored_ac) + (armorShield_ac + armorOther2_ac + armorOther3_ac + armorOther4_ac + armorOther5_ac + armorOther6_ac);
  const baseAR =
    Math.min(armorType_baseValue, armorType2_baseValue, armorOther_baseValue, unArmored_baseValue) +
    (armorShield_baseValue + armorOther2_baseValue + armorOther3_baseValue + armorOther4_baseValue + armorOther5_baseValue + armorOther6_baseValue);
  const baseAC =
    Math.min(armorType_acValue, armorType2_acValue, armorOther_acValue, unArmored_acValue) +
    (armorOther2_acValue + armorOther3_acValue + armorOther4_acValue + armorOther5_acValue + armorOther6_acValue);
  const armorMagicAC_total =
    armorType_magic +
    armorType2_magic +
    armorHelmet_magic +
    armorOther_magic +
    armorOther2_magic +
    armorOther3_magic +
    armorOther4_magic +
    armorOther5_magic +
    armorOther6_magic +
    armorShield_magic;
  const armorMagicAC =
    armorType_worn * armorType_magic +
    armorType2_worn * armorType2_magic +
    armorHelmet_worn * armorHelmet_magic +
    armorOther_worn * armorOther_magic +
    armorOther2_worn * armorOther2_magic +
    armorOther3_worn * armorOther3_magic +
    armorOther4_worn * armorOther4_magic +
    armorOther5_worn * armorOther5_magic +
    armorOther6_worn * armorOther6_magic;
  const armorModAC_total = armorOther_mod + armorOther2_mod + armorOther3_mod + armorOther4_mod + armorOther5_mod + armorOther6_mod + armorShield_mod;
  const armorModAC =
    armorOther_worn * armorOther_mod +
    armorOther2_worn * armorOther2_mod +
    armorOther3_worn * armorOther3_mod +
    armorOther4_worn * armorOther4_mod +
    armorOther5_worn * armorOther5_mod +
    armorOther6_worn * armorOther6_mod;
  const combinedModMagic = armorModAC + armorMagicAC;
  const rearAC = baseAC + armorModAC + armorMagicAC;

  // Dex penalty only applies up to AC 10
  // "Armor class below 10 is not possible except through cursed items." DMG p73
  // check for low Dex pen and do not apply if AC >= 10
  let armorBonusPenaltyCap = 1;
  if (armorBonus > 0 && rearAC >= 10) {
    // clog(`Check1: Dex Penalty & AC is 10+ \n armorBonus:${armorBonus} rearAC:${rearAC} \n Dex Penalty set to 0`);
    armorBonusPenaltyCap = 0;
  }
  // prettier-ignore
  const shieldlessAC = rearAC + (armorBonus * armorBonusPenaltyCap);
  const combinedShieldModMagic = armorShield_acValue + shieldModValue + shieldMagicValue;
  let totalAC = shieldlessAC + combinedShieldModMagic;

  // check for low Dex pen after shield and do not apply if AC >= 10
  if (armorBonus > 0 && combinedShieldModMagic >= 10) {
    // clog(`Check2: Dex Penalty & AC is 10+ \n armorBonus:${armorBonus} combinedShieldModMagic:${combinedShieldModMagic} \n Dex Penalty set to 0`);
    totalAC = shieldlessAC + armorBonus + combinedShieldModMagic; // removes Dex pen
  }

  //const totalAC = int(shieldlessAC + combinedShieldModMagic);

  // add a plus sign to result (n<=0?"":"+") + n
  const armorclass_magic_with_shield_add_sign = (-1 * (armorMagicAC + shieldMagicValue) <= 0 ? '' : '+') + -1 * (armorMagicAC + shieldMagicValue);
  const armorclass_magic_total_add_sign = (-1 * armorMagicAC_total <= 0 ? '' : '+') + -1 * armorMagicAC_total;
  const armorclass_mod_with_shield_add_sign = (-1 * (armorModAC + shieldModValue) <= 0 ? '' : '+') + -1 * (armorModAC + shieldModValue);
  const armorclass_mod_total_add_sign = (-1 * armorModAC_total <= 0 ? '' : '+') + -1 * armorModAC_total;
  const armorBonusInverted_add_sign = (-1 * armorBonus <= 0 ? '' : '+') + -1 * armorBonus;
  const armorclass_combined_mod_magic_add_sign = (-1 * combinedModMagic <= 0 ? '' : '+') + -1 * combinedModMagic;
  const combinedShieldModMagic_add_sign = (-1 * combinedShieldModMagic <= 0 ? '' : '+') + -1 * combinedShieldModMagic;
  output.armorclass_rating_used = baseAR;
  output.armorclass_rating = armorRatingFlag === 1 ? '-' : baseAR;
  output.armorclass_rating_best = baseAR_best;
  output.armorclass_base_used = baseAC + armorShield_acValue;
  output.armorclass_base = baseAC;
  output.armorclass_base_best = baseAC_best;
  output.armorclass_magic = armorMagicAC;
  output.armorclass_magic_with_shield = armorclass_magic_with_shield_add_sign;
  output.armorclass_magic_total = armorclass_magic_total_add_sign;
  output.armorclass_mod = armorModAC;
  output.armorclass_mod_with_shield = armorclass_mod_with_shield_add_sign;
  output.armorclass_mod_total = armorclass_mod_total_add_sign;
  output.armorclass_combined_mod_magic = combinedModMagic;
  output.armorclass_combined_mod_magic_inverted = armorclass_combined_mod_magic_add_sign;
  output.armorclass_rear = rearAC;
  output.armorbonus_inverted = armorBonusInverted_add_sign;
  output.armorclass_shieldless = shieldlessAC;
  output.armorclass_shield_magic = shieldMagicValue;
  output.armorclass_shield_mod = shieldModValue;
  output.armorclass_combined_shield_mod_magic = combinedShieldModMagic;
  output.armorclass_combined_shield_mod_magic_inverted = combinedShieldModMagic_add_sign;
  output.armorclass_total = totalAC;
  output.armorclass = syncAcFlag ? totalAC : armorClass;
  // output.sync_ac_flag = syncAcFlag;
  await setAttrsAsync(output, {silent: true});
};

on(
  'change:armor_details_show change:armor_rating_flag change:toggle_npc change:sync_ac_flag change:autocalc_ac change:unarmored change:armortype change:armortype2 change:armorshield change:armorhelmet change:armorother change:armorother2 change:armorother3 change:armorother4 change:armorother5 change:armorother6 change:armorclass_mod change:armorclass_magic change:armorbonus change:armorbonus_toggle change:unarmored_worn change:armortype_worn change:armortype2_worn change:armorshield_worn change:armorhelmet_worn change:armorother_worn change:armorother2_worn change:armorother3_worn change:armorother4_worn change:armorother5_worn change:armorother6_worn change:armortype_base change:armortype2_base change:armorshield_base change:armorother_base change:armorother2_base change:armorother3_base change:armorother4_base change:armorother5_base change:armorother6_base change:unarmored_base change:armortype_ac change:armortype2_ac change:armorshield_ac change:armorhelmet_ac change:armorother_ac change:armorother2_ac change:armorother3_ac change:armorother4_ac change:armorother5_ac change:armorother6_ac change:unarmored_ac change:armorshield_mod change:armorother_mod change:armorother2_mod change:armorother3_mod change:armorother4_mod change:armorother5_mod change:armorother6_mod change:armortype_magic change:armortype2_magic change:armorshield_magic change:armorhelmet_magic change:armorother_magic change:armorother2_magic change:armorother3_magic change:armorother4_magic change:armorother5_magic change:armorother6_magic clicked:calcac',
  async (eventInfo) => {
    // const thisEvent = eventInfo.sourceAttribute === undefined ? 'sheet opened' : eventInfo.sourceAttribute;
    const triggerEvent = eventInfo.triggerName;
    const recalc = triggerEvent === 'clicked:calcac' ? 1 : 0;
    // clog(`triggerEvent: ${triggerEvent} recalc:${recalc}`);
    await calcAC(recalc);
  },
);

// Creates the chat menu buttons or auto rolls damage with the attack based on settings
const damageMacro = async (id, passedAutoDamage) => {
  let autoDamage;
  if (passedAutoDamage === undefined || passedAutoDamage === null) {
    const v = await getAttrsAsync(['toggle_auto_damage']);
    autoDamage = int(v.toggle_auto_damage);
  } else {
    autoDamage = passedAutoDamage;
  }
  const output = {};
  // clog(`auto damage toggle:${autoDamage}`);
  // NOTE: these macros substitute the damage rolls for the chatmenu buttons directly to support crit logic
  const damageSmallMedium = `Damage vs S/M [[ (@{repeating_weapon_${id}_weapon_damagesmallmedium}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageLarge = ` vs LG [[ (@{repeating_weapon_${id}_weapon_damagelarge}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageSmallMediumNpc = `Damage vs S/M [[ (@{repeating_weapon_${id}_weapon_damagesmallmedium}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageLargeNPC = ` vs LG [[ (@{repeating_weapon_${id}_weapon_damagelarge}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageSmallMediumCrit = `Damage vs S/M [[ (@{repeating_weapon_${id}_weapon_critdamagesmallmedium}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageLargeCrit = ` vs LG [[ (@{repeating_weapon_${id}_weapon_critdamagelarge}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageSmallMediumNpcCrit = `Damage vs S/M [[ (@{repeating_weapon_${id}_weapon_critdamagesmallmedium}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  const damageLargeNpcCrit = ` vs LG [[ (@{repeating_weapon_${id}_weapon_critdamagelarge}) * @{repeating_weapon_${id}_weapon_backstab_mult}[MULT] + ( @{repeating_weapon_${id}_weapon_attackdmgbonus}[DMG_BON] ) + ( @{repeating_weapon_${id}_weapon_magicbonus}[MAG_BON] ) + ( ?{Damage Modifier?|0}[MISC_MOD] ) ]]`;
  if (autoDamage === 0) {
    output[`repeating_weapon_${id}_weapon_damagesmallmedium_chat_menu`] = `[Roll Damage](~@{character_id}|repeating_weapon_${id}_weapon_damagesmallmedium_roll)`;
    output[`repeating_weapon_${id}_weapon_damagelarge_chat_menu`] = `[Roll Damage vs LG](~@{character_id}|repeating_weapon_${id}_weapon_damagelarge_roll)`;
    output[`repeating_weapon_${id}_weapon_damagesmallmedium_npc_chat_menu`] = `[Damage](~@{character_id}|repeating_weapon_${id}_weapon_damagesmallmedium_npc_roll)`;
    output[`repeating_weapon_${id}_weapon_damagelarge_npc_chat_menu`] = `[Damage vs LG](~@{character_id}|repeating_weapon_${id}_weapon_damagelarge_npc_roll)`;
    output[`repeating_weapon_${id}_weapon_critdamagesmallmedium_chat_menu`] = `[Roll Damage](~@{character_id}|repeating_weapon_${id}_weapon_critdamagesmallmedium_roll)`;
    output[`repeating_weapon_${id}_weapon_critdamagelarge_chat_menu`] = `[Roll Damage vs LG](~@{character_id}|repeating_weapon_${id}_weapon_critdamagelarge_roll)`;
    output[`repeating_weapon_${id}_weapon_critdamagesmallmedium_npc_chat_menu`] = `[Damage](~@{character_id}|repeating_weapon_${id}_weapon_critdamagesmallmedium_npc_roll)`;
    output[`repeating_weapon_${id}_weapon_critdamagelarge_npc_chat_menu`] = `[Damage vs LG](~@{character_id}|repeating_weapon_${id}_weapon_critdamagelarge_npc_roll)`;
  } else {
    output[`repeating_weapon_${id}_weapon_damagesmallmedium_chat_menu`] = damageSmallMedium;
    output[`repeating_weapon_${id}_weapon_damagelarge_chat_menu`] = damageLarge;
    output[`repeating_weapon_${id}_weapon_damagesmallmedium_npc_chat_menu`] = damageSmallMediumNpc;
    output[`repeating_weapon_${id}_weapon_damagelarge_npc_chat_menu`] = damageLargeNPC;
    output[`repeating_weapon_${id}_weapon_critdamagesmallmedium_chat_menu`] = damageSmallMediumCrit;
    output[`repeating_weapon_${id}_weapon_critdamagelarge_chat_menu`] = damageLargeCrit;
    output[`repeating_weapon_${id}_weapon_critdamagesmallmedium_npc_chat_menu`] = damageSmallMediumNpcCrit;
    output[`repeating_weapon_${id}_weapon_critdamagelarge_npc_chat_menu`] = damageLargeNpcCrit;
  }
  return output;
};

// Ensures Chat Menu Buttons have updated Damage Rolls
on(
  'change:repeating_weapon:weapon_name change:repeating_weapon:weapon_damagesmallmedium change:repeating_weapon:weapon_damagelarge change:repeating_weapon:weapon_critdamagesmallmedium change:repeating_weapon:weapon_critdamagelarge change:repeating_weapon:weapon_attackdmgbonus change:repeating_weapon:weapon_critdamage_flag',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    const id = eventInfo.sourceAttribute.split('_')[2];
    const output = await damageMacro(id);
    await setAttrsAsync(output, {silent: true});
  },
);

on('change:toggle_critdamage change:toggle_auto_damage', async (eventInfo) => {
  const idArray = await getSectionIDsAsync('weapon');
  const fields = idArray.map((id) => `repeating_weapon_${id}_weapon_critdamage_flag`);
  const v = await getAttrsAsync(['toggle_auto_damage', ...fields]);
  const output = {};
  const autoDamage = int(v.toggle_auto_damage);
  // Map IDs to Promises that return objects
  const damagePromises = idArray.map(async (id) => {
    const attrName = `repeating_weapon_${id}_weapon_critdamage_flag`;
    const currentValue = int(v[attrName]);
    output[attrName] = 1 - currentValue;
    // Get the macro changes for this ID
    return await damageMacro(id, autoDamage);
  });
  // Resolve all promises
  const results = await Promise.all(damagePromises);
  // Merge all returned damageMacro objects into output
  results.forEach((macroChanges) => {
    Object.assign(output, macroChanges);
  });
  await setAttrsAsync(output, {silent: true});
});

// repeating attrs by value type
const repeatingWeaponNumber = [
  'weapon_use',
  'weapon_attack_type',
  'weapon_attack_type_flag',
  'weapon_critdamage_flag',
  'weapon_prof_pen',
  'weapon_whisper_to_hit_select',
  'weapon_dual_pen',
  'weapon_backstab_var',
  'weapon_tohitbonus',
  'weapon_magicbonus',
  'weapon_prof',
  'weapon_backstab',
  'weapon_backstab_bonus',
  'weapon_backstab_mult',
  'weapon_attackdmgbonus',
  'weapon_num_attacks',
  'weapon_quantity',
  'weapon_ammo',
  'weapon_ammo_max',
  'weapon_tracking',
  'weapon_weight',
  'weapon_cost',
  'weapon_range_short',
  'weapon_range_medium',
  'weapon_range_long',
  'weapon_thac_adj0',
  'weapon_thac_adj1',
  'weapon_thac_adj2',
  'weapon_thac_adj3',
  'weapon_thac_adj4',
  'weapon_thac_adj5',
  'weapon_thac_adj6',
  'weapon_thac_adj7',
  'weapon_thac_adj8',
  'weapon_thac_adj9',
  'weapon_thac_adj10',
];
const repeatingWeaponString = [
  'weapon_range_error',
  'weapon_dual',
  'weapon_tohitacadj',
  'weapon_whisper_to_hit',
  'weapon_length',
  'weapon_space',
  'weapon_speed',
  'weapon_misc',
  // 'weapon_macro_text', // handled independently
  'weapon_damagesmallmedium_chat_menu',
  'weapon_damagelarge_chat_menu',
  'weapon_damagesmallmedium_npc_chat_menu',
  'weapon_damagelarge_npc_chat_menu',
  'weapon_critdamagesmallmedium_chat_menu',
  'weapon_critdamagelarge_chat_menu',
  'weapon_critdamagesmallmedium_npc_chat_menu',
  'weapon_critdamagelarge_npc_chat_menu',
  'weapon_damage_chat_menu_npc',
];

const repeatingWeaponAll = [...repeatingWeaponNumber, ...repeatingWeaponString];

const repeatingEquipmentNumber = [
  'equipment_type',
  'equipment_magical',
  'equipment_show_type',
  'equipment_current',
  'equipment_current_max',
  'equipment_carried_select',
  'equipment_carried',
  'equipment_quantity',
  'equipment_quantity_max',
  'equipment_tracking',
  'equipment_weight',
  'equipment_cost',
  'equipment_armor_type',
  'equipment_armor_worn',
  'equipment_armor_ac',
  'equipment_armor_base',
  'equipment_armor_magic',
  'equipment_armor_mod',
  'equipment_armor_bulk',
  'equipment_sync_armor_flag',
  'equipment_weapon_type',
];
const repeatingEquipmentString = [
  'equipment_macro_text',
  'equipment_weapon_speed',
  'equipment_weapon_misc',
  'equipment_weapon_length',
  'equipment_weapon_space',
  'equipment_weapon_damagesmallmedium',
  'equipment_weapon_damagelarge',
  'equipment_weapon_attackdmgtype',
  'equipment_weapon_rateoffire',
  'equipment_weapon_range',
];
const repeatingEquipmentAll = [...repeatingEquipmentNumber, ...repeatingEquipmentString];

const repeatingNWPNumber = ['nwp_slots', 'nwp_modifier'];
const repeatingNWPString = ['nwp_attribute', 'nwp_attribute_value', 'nwp_macro_text'];
const repeatingNWPAll = [...repeatingNWPNumber, ...repeatingNWPString];

const setAttackMacro = async (id) => {
  const v = await getAttrsAsync(['default_attack_macro_text']);
  const output = {};
  const defaultAttackMacro = v.default_attack_macro_text || attackMacroDefault;
  // clog(`set repeating_weapon_${id}_weapon_macro_text macro-text`);
  output[`repeating_weapon_${id}_weapon_macro_text`] = defaultAttackMacro;
  await setAttrsAsync(output, {silent: true});
};

const setWeapons = async (id) => {
  const nonRep = ['toggle_to_hit_table', 'hide_to_hit_table'];
  const fields = repeatingWeaponAll.map((field) => concatRepAttrName('weapon', id, field));
  const combined = [...nonRep, ...fields];
  // console.log(`setWeapons - Δ detected: id: ${id}`);
  const v = await getAttrsAsync(combined);
  const whichTable = int(v.toggle_to_hit_table);
  const hideToHit = int(v.hide_to_hit_table);
  const output = repeatingWeaponAll.reduce((accumulator, field) => {
    const fullAttrName = concatRepAttrName('weapon', id, field);
    rawValue = v[fullAttrName];
    // number or string?
    if (repeatingWeaponNumber.includes(field)) {
      accumulator[fullAttrName] = +rawValue || 0;
    }
    if (field === 'weapon_whisper_to_hit_select') {
      if (hideToHit) {
        accumulator[fullAttrName] = 2;
      } else {
        accumulator[fullAttrName] = whichTable ? 1 : 0;
      }
    } else {
      accumulator[fullAttrName] = rawValue || '';
    }
    return accumulator;
  }, {});
  await setAttrsAsync(output);
  // clog(`setWeapons - default values have been set.`);
};

const setEquipment = async (id) => {
  const nonRep = ['equipment_tabs_type', 'equipment_tabs_carry'];
  const fields = repeatingEquipmentAll.map((field) => concatRepAttrName('equipment', id, field));
  const combined = [...nonRep, ...fields];
  const v = await getAttrsAsync(combined);
  const equipTab = int(v.equipment_tabs_type);
  const equipTypeAttr = `repeating_equipment_${id}_equipment_type`;
  const equipType = int(v[equipTypeAttr]);

  const output = repeatingEquipmentAll.reduce((accumulator, field) => {
    const fullAttrName = concatRepAttrName('equipment', id, field);
    const rawValue = v[fullAttrName];
    // number or string?
    if (repeatingEquipmentNumber.includes(field)) {
      if (field === 'equipment_type') {
        accumulator[fullAttrName] = equipTab !== -1 ? equipTab : equipType;
      } else if (field === 'equipment_magical') {
        accumulator[fullAttrName] = equipType === 3 || equipTab === 3 ? 1 : +rawValue || 0;
      } else {
        accumulator[fullAttrName] = +rawValue || 0;
      }
    } else {
      accumulator[fullAttrName] = rawValue || '';
    }
    return accumulator;
  }, {});
  await setAttrsAsync(output, {silent: true});
};

const setNWP = async (id) => {
  const fields = repeatingNWPAll.map((field) => concatRepAttrName('nonweaponproficiencies', id, field));
  const v = await getAttrsAsync(fields);

  const output = repeatingNWPAll.reduce((accumulator, field) => {
    const fullAttrName = concatRepAttrName('nonweaponproficiencies', id, field);
    const rawValue = v[fullAttrName];
    // number or string?
    if (repeatingNWPNumber.includes(field)) {
      accumulator[fullAttrName] = +rawValue || 0;
    } else {
      // Fallback to empty string if the value is null/undefined
      accumulator[fullAttrName] = rawValue || '';
    }
    return accumulator;
  }, {});
  await setAttrsAsync(output, {silent: true});
};

// Set repeating attr values for new rows. Makes visible to API
on('change:repeating_weapon:weapon_name change:repeating_equipment:equipment_item change:repeating_nonweaponproficiencies:nwp_name', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  // if API || sheetworker is creating the row: exit
  if (eventInfo.sourceType !== 'player') return;

  // test for a new row name (ie no existing value)
  if (eventInfo.previousValue !== undefined) return;

  const id = eventInfo.sourceAttribute.split('_')[2];
  if (eventInfo.sourceAttribute.includes('equipment_item')) {
    await setEquipment(id);
    // clog(`new ${eventInfo.sourceAttribute.match(/^[^_]+_[^_]+/)[0]} row added. Default values have been set.`);
  }
  if (eventInfo.sourceAttribute.includes('weapon_name')) {
    await setWeapons(id);
    await setAttackMacro(id);
    // clog(`new ${eventInfo.sourceAttribute.match(/^[^_]+_[^_]+/)[0]} row added. Default values have been set.`);
  }
  if (eventInfo.sourceAttribute.includes('nwp_name')) {
    await setNWP(id);
    // clog(`new ${eventInfo.sourceAttribute.match(/^[^_]+_[^_]+/)[0]} row added. Default values have been set.`);
  }
});

// Auto-generates a repeating row as a placeholder
on('sheet:opened', async (eventInfo) => {
  const output = {};
  const weaponRows = await getSectionIDsAsync('weapon');
  const abilityRows = await getSectionIDsAsync('ability');
  const nwpRows = await getSectionIDsAsync('nonweaponproficiencies');
  const equipmentRows = await getSectionIDsAsync('equipment');
  const spellsRows = await getSectionIDsAsync('spells');
  if (weaponRows.length === 0) {
    const id = generateUniqueRowID();
    output[`repeating_weapon_${id}_weapon_value`] = 1;
  }
  if (abilityRows.length === 0) {
    const id = generateUniqueRowID();
    output[`repeating_ability_${id}_ability_value`] = 1;
  }
  if (nwpRows.length === 0) {
    const id = generateUniqueRowID();
    output[`repeating_nonweaponproficiencies_${id}_nwp_value`] = 1;
  }
  if (equipmentRows.length === 0) {
    const id = generateUniqueRowID();
    output[`repeating_equipment_${id}_equipment_value`] = 1;
  }
  if (spellsRows.length === 0) {
    const id = generateUniqueRowID();
    output[`repeating_spells_${id}_spell_value`] = 1;
  }
  await setAttrsAsync(output, {silent: true});
});

on('change:default_attack_macro_text', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const v = await getAttrsAsync(['default_attack_macro_text']);
  const currentMacroText = v.default_attack_macro_text;
  if (currentMacroText !== '') return;

  // macro has been reset. set default
  const output = {};
  output.default_attack_macro_text = attackMacroDefault;
  // clog(`Macro has been Reset`);
  await setAttrsAsync(output, {silent: true});
});

on('change:repeating_weapon:weapon_macro_text', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const id = eventInfo.sourceAttribute.split('_')[2];
  const v = await getAttrsAsync([`repeating_weapon_${id}_weapon_macro_text`, 'default_attack_macro_text']);
  const currentMacroText = v[`repeating_weapon_${id}_weapon_macro_text`];
  if (currentMacroText !== '') return;

  // macro has been reset. set default
  const output = {};
  const defaultAttackMacro = v.default_attack_macro_text || attackMacroDefault;
  output[`repeating_weapon_${id}_weapon_macro_text`] = defaultAttackMacro;
  // clog(`Macro has been Reset`);
  await setAttrsAsync(output, {silent: true});
});

// Update Attack Macros
on('clicked:updateweaponsmacros', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  const output = {};
  const v = await getAttrsAsync(['default_attack_macro_text']);
  const defaultAttackMacro = v.default_attack_macro_text || attackMacroDefault;
  const idArrayWeapons = await getSectionIDsAsync('weapon');
  _.each(idArrayWeapons, (id) => {
    output[`repeating_weapon_${id}_weapon_macro_text`] = defaultAttackMacro;
    // clog(`macro update completed on: ${id}`);
  });
  await setAttrsAsync(output, {silent: true});
});

// Reset Macros to default
on(
  'clicked:resetallmacros clicked:resetequipmentmacros clicked:resetweaponsmacros clicked:resetabilitiesmacros clicked:resetnwpsmacros clicked:resetspellsmacros',
  async (eventInfo) => {
    const eventTrigger = eventInfo.triggerName;
    const match = eventTrigger.match(/clicked:(\w+)/);
    // Check if there is a match and extract the captured word
    const clickedWord = match ? match[1] : null;
    // clog(`Δ detected: ${JSON.stringify(eventInfo)}`);
    // clog(`reset macros detected: ${clickedWord}`);
    const output = {};
    if (clickedWord === 'resetallmacros') {
      output.surprise_macro_text = '';
      output.surprise_others_macro_text = '';
      output.init_macro_text = '';
      const idArrayEquipment = await getSectionIDsAsync('equipment');
      _.each(idArrayEquipment, (id) => {
        output[`repeating_equipment_${id}_equipment_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Equipment`);
      });
      const idArrayWeapons = await getSectionIDsAsync('weapon');
      _.each(idArrayWeapons, (id) => {
        output[`repeating_weapon_${id}_weapon_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Weapon`);
      });
      const idArrayAbilities = await getSectionIDsAsync('ability');
      _.each(idArrayAbilities, (id) => {
        output[`repeating_ability_${id}_ability_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Ability`);
      });
      const idArrayNWPs = await getSectionIDsAsync('nonweaponproficiencies');
      _.each(idArrayNWPs, (id) => {
        output[`repeating_nonweaponproficiencies_${id}_nwp_macro_text`] = '';
        // clog(`macro reset completed on: ${id} NWP`);
      });
      const idArraySpells = await getSectionIDsAsync('spells');
      _.each(idArraySpells, (id) => {
        output[`repeating_spells_${id}_spell_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Spells`);
      });
    }
    if (clickedWord === 'resetequipmentmacros') {
      const idArrayEquipment = await getSectionIDsAsync('equipment');
      _.each(idArrayEquipment, (id) => {
        output[`repeating_equipment_${id}_equipment_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Equipment`);
      });
    }
    if (clickedWord === 'resetweaponsmacros') {
      const idArrayWeapons = await getSectionIDsAsync('weapon');
      _.each(idArrayWeapons, (id) => {
        output[`repeating_weapon_${id}_weapon_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Weapon`);
      });
    }
    if (clickedWord === 'resetabilitiesmacros') {
      const idArrayAbilities = await getSectionIDsAsync('ability');
      _.each(idArrayAbilities, (id) => {
        output[`repeating_ability_${id}_ability_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Ability`);
      });
    }
    if (clickedWord === 'resetnwpsmacros') {
      const idArrayNWPs = await getSectionIDsAsync('nonweaponproficiencies');
      _.each(idArrayNWPs, (id) => {
        output[`repeating_nonweaponproficiencies_${id}_nwp_macro_text`] = '';
        // clog(`macro reset completed on: ${id} NWP`);
      });
    }
    if (clickedWord === 'resetspellsmacros') {
      const idArraySpells = await getSectionIDsAsync('spells');
      _.each(idArraySpells, (id) => {
        output[`repeating_spells_${id}_spell_macro_text`] = '';
        // clog(`macro reset completed on: ${id} Spells`);
      });
    }
    setAttrsAsync(output, {silent: true});
  },
);

// Thief Calcs
const pickpocketsCalc = async (migrate) => {
  const v = await getAttrsAsync(['pickpockets', 'pickpockets_base', 'pickpockets_racial_mod', 'pickpockets_ability_mod', 'pickpockets_magic']);
  const output = {};
  const basePickpockets = int(v.pickpockets_base);
  const racialPickpockets = int(v.pickpockets_racial_mod);
  const abilityPickpockets = int(v.pickpockets_ability_mod);
  const magicPickpockets = int(v.pickpockets_magic);
  const oldSkill = int(v.pickpockets);
  const newSkill = Math.max(0, basePickpockets + racialPickpockets + abilityPickpockets + magicPickpockets);
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.pickpockets_base = oldSkill;
      // clog('Old pickpockets copied to Base/Class column');
    } else {
      output.pickpockets = newSkill;
    }
  } else {
    output.pickpockets = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const openlocksCalc = async (migrate) => {
  const v = await getAttrsAsync(['openlocks', 'openlocks_base', 'openlocks_racial_mod', 'openlocks_ability_mod', 'openlocks_magic']);
  const output = {};
  const baseOpenlocks = int(v.openlocks_base);
  const racialOpenlocks = int(v.openlocks_racial_mod);
  const abilityOpenlocks = int(v.openlocks_ability_mod);
  const magicOpenlocks = int(v.openlocks_magic);
  const oldSkill = int(v.openlocks);
  const newSkill = Math.max(0, Math.min(100, baseOpenlocks + racialOpenlocks + abilityOpenlocks + magicOpenlocks));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.openlocks_base = oldSkill;
      // clog('Old openlocks copied to Base/Class column');
    } else {
      output.openlocks = newSkill;
    }
  } else {
    output.openlocks = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const findtrapsCalc = async (migrate) => {
  const v = await getAttrsAsync(['findtraps', 'findtraps_base', 'findtraps_racial_mod', 'findtraps_ability_mod', 'findtraps_magic']);
  const output = {};
  const baseFindtraps = int(v.findtraps_base);
  const racialFindtraps = int(v.findtraps_racial_mod);
  const abilityFindtraps = int(v.findtraps_ability_mod);
  const magicFindtraps = int(v.findtraps_magic);
  const oldSkill = int(v.findtraps);
  const newSkill = Math.max(0, Math.min(100, baseFindtraps + racialFindtraps + abilityFindtraps + magicFindtraps));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.findtraps_base = oldSkill;
      // clog('Old findtraps copied to Base/Class column');
    } else {
      output.findtraps = newSkill;
    }
  } else {
    output.findtraps = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const movequietlyCalc = async (migrate) => {
  const v = await getAttrsAsync(['movequietly', 'movequietly_base', 'movequietly_racial_mod', 'movequietly_ability_mod', 'movequietly_magic']);
  const output = {};
  const baseMovequietly = int(v.movequietly_base);
  const racialMovequietly = int(v.movequietly_racial_mod);
  const abilityMovequietly = int(v.movequietly_ability_mod);
  const magicMovequietly = int(v.movequietly_magic);
  const oldSkill = int(v.movequietly);
  const newSkill = Math.max(0, Math.min(100, baseMovequietly + racialMovequietly + abilityMovequietly + magicMovequietly));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.movequietly_base = oldSkill;
      // clog('Old movequietly copied to Base/Class column');
    } else {
      output.movequietly = newSkill;
    }
  } else {
    output.movequietly = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const hideinshadowsCalc = async (migrate) => {
  const v = await getAttrsAsync(['hideinshadows', 'hideinshadows_base', 'hideinshadows_racial_mod', 'hideinshadows_ability_mod', 'hideinshadows_magic']);
  const output = {};
  const baseHideinshadows = int(v.hideinshadows_base);
  const racialHideinshadows = int(v.hideinshadows_racial_mod);
  const abilityHideinshadows = int(v.hideinshadows_ability_mod);
  const magicHideinshadows = int(v.hideinshadows_magic);
  const oldSkill = int(v.hideinshadows);
  const newSkill = Math.max(0, Math.min(100, baseHideinshadows + racialHideinshadows + abilityHideinshadows + magicHideinshadows));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.hideinshadows_base = oldSkill;
      // clog('Old hideinshadows copied to Base/Class column');
    } else {
      output.hideinshadows = newSkill;
    }
  } else {
    output.hideinshadows = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const hearnoiseCalc = async (migrate) => {
  const v = await getAttrsAsync(['hearnoise', 'hearnoise_base', 'hearnoise_racial_mod', 'hearnoise_ability_mod', 'hearnoise_magic']);
  const output = {};
  const baseHearnoise = int(v.hearnoise_base);
  const racialHearnoise = int(v.hearnoise_racial_mod);
  const abilityHearnoise = int(v.hearnoise_ability_mod);
  const magicHearnoise = int(v.hearnoise_magic);
  const oldSkill = int(v.hearnoise);
  const newSkill = Math.max(0, Math.min(100, baseHearnoise + racialHearnoise + abilityHearnoise + magicHearnoise));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.hearnoise_base = oldSkill;
      // clog('Old hearnoise copied to Base/Class column');
    } else {
      output.hearnoise = newSkill;
    }
  } else {
    output.hearnoise = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const climbwallsCalc = async (migrate) => {
  const v = await getAttrsAsync(['climbwalls', 'climbwalls_base', 'climbwalls_racial_mod', 'climbwalls_ability_mod', 'climbwalls_magic']);
  const output = {};
  let baseClimbwalls = float(v.climbwalls_base);
  baseClimbwalls = baseClimbwalls >= 99.1 ? baseClimbwalls.toFixed(1) : Math.floor(baseClimbwalls);
  const racialClimbwalls = int(v.climbwalls_racial_mod);
  const abilityClimbwalls = int(v.climbwalls_ability_mod);
  const magicClimbwalls = int(v.climbwalls_magic);
  const oldSkill = int(v.climbwalls);
  const newSkill = Math.max(0, Math.min(100, baseClimbwalls + racialClimbwalls + abilityClimbwalls + magicClimbwalls));
  const macroNormal =
    '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Climb Walls}} {{roll_low=[[ 1d100 ]]%}} {{roll_target=[[ @{climbwalls} ]]%}}';
  const macroExceptional =
    '@{whisper_pc} &{template:general} {{color=@{color_option}}} {{name=@{character_name}}} {{subtag=Climb Walls}} {{roll_low=[[ 1d100 + [[1d10/10]] ]]%}} {{roll_target=[[ @{climbwalls} ]]%}}';
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.climbwalls_base = oldSkill;
      // clog('Old climbwalls copied to Base/Class column');
    } else {
      output.climbwalls = newSkill;
    }
  } else {
    output.climbwalls = newSkill;
    output.climbwalls_macro_text = newSkill >= 99.1 ? macroExceptional : macroNormal;
  }
  setAttrsAsync(output, {silent: true});
};

const readlanguagesCalc = async (migrate) => {
  const v = await getAttrsAsync(['readlanguages', 'readlanguages_base', 'readlanguages_racial_mod', 'readlanguages_ability_mod', 'readlanguages_magic']);
  const output = {};
  const baseReadlanguages = int(v.readlanguages_base);
  const racialReadlanguages = int(v.readlanguages_racial_mod);
  const abilityReadlanguages = int(v.readlanguages_ability_mod);
  const magicReadlanguages = int(v.readlanguages_magic);
  const oldSkill = int(v.readlanguages);
  const newSkill = Math.max(0, Math.min(100, baseReadlanguages + racialReadlanguages + abilityReadlanguages + magicReadlanguages));
  // clog(`oldThiefSkill: ${oldSkill} newThiefSkill: ${newSkill}`);
  if (migrate === 1) {
    if (oldSkill >= 0 && newSkill === 0) {
      output.readlanguages_base = oldSkill;
      // clog('Old readlanguages copied to Base/Class column');
    } else {
      output.readlanguages = newSkill;
    }
  } else {
    output.readlanguages = newSkill;
  }
  setAttrsAsync(output, {silent: true});
};

const thiefmiscCalc = async () => {
  const v = await getAttrsAsync(['thiefmisc', 'thiefmisc_base', 'thiefmisc_racial_mod', 'thiefmisc_ability_mod', 'thiefmisc_magic']);
  const output = {};
  const baseThiefmisc = int(v.thiefmisc_base);
  const racialThiefmisc = int(v.thiefmisc_racial_mod);
  const abilityThiefmisc = int(v.thiefmisc_ability_mod);
  const magicThiefmisc = int(v.thiefmisc_magic);
  // const oldSkill = int(v.thiefmisc);
  const newSkill = Math.max(0, Math.min(100, baseThiefmisc + racialThiefmisc + abilityThiefmisc + magicThiefmisc));
  output.thiefmisc = newSkill;
  setAttrsAsync(output, {silent: true});
};

const thiefmisc1Calc = async () => {
  const v = await getAttrsAsync(['thiefmisc1', 'thiefmisc1_base', 'thiefmisc1_racial_mod', 'thiefmisc1_ability_mod', 'thiefmisc1_magic']);
  const output = {};
  const baseThiefmisc1 = int(v.thiefmisc1_base);
  const racialThiefmisc1 = int(v.thiefmisc1_racial_mod);
  const abilityThiefmisc1 = int(v.thiefmisc1_ability_mod);
  const magicThiefmisc1 = int(v.thiefmisc1_magic);
  // const oldSkill = int(v.thiefmisc1);
  const newSkill = Math.max(0, Math.min(100, baseThiefmisc1 + racialThiefmisc1 + abilityThiefmisc1 + magicThiefmisc1));
  output.thiefmisc1 = newSkill;
  setAttrsAsync(output, {silent: true});
};

const thiefmisc2Calc = async () => {
  const v = await getAttrsAsync(['thiefmisc2', 'thiefmisc2_base', 'thiefmisc2_racial_mod', 'thiefmisc2_ability_mod', 'thiefmisc2_magic']);
  const output = {};
  const baseThiefmisc2 = int(v.thiefmisc2_base);
  const racialThiefmisc2 = int(v.thiefmisc2_racial_mod);
  const abilityThiefmisc2 = int(v.thiefmisc2_ability_mod);
  const magicThiefmisc2 = int(v.thiefmisc2_magic);
  // const oldSkill = int(v.thiefmisc2);
  const newSkill = Math.max(0, Math.min(100, baseThiefmisc2 + racialThiefmisc2 + abilityThiefmisc2 + magicThiefmisc2));
  output.thiefmisc2 = newSkill;
  setAttrsAsync(output, {silent: true});
};

on('change:pickpockets_base change:pickpockets_racial_mod change:pickpockets_ability_mod change:pickpockets_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await pickpocketsCalc();
});
on('change:openlocks_base change:openlocks_racial_mod change:openlocks_ability_mod change:openlocks_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await openlocksCalc();
});
on('change:findtraps_base change:findtraps_racial_mod change:findtraps_ability_mod change:findtraps_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await findtrapsCalc();
});
on('change:movequietly_base change:movequietly_racial_mod change:movequietly_ability_mod change:movequietly_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await movequietlyCalc();
});
on('change:hideinshadows_base change:hideinshadows_racial_mod change:hideinshadows_ability_mod change:hideinshadows_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await hideinshadowsCalc();
});
on('change:hearnoise_base change:hearnoise_racial_mod change:hearnoise_ability_mod change:hearnoise_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await hearnoiseCalc();
});
on('change:climbwalls_base change:climbwalls_racial_mod change:climbwalls_ability_mod change:climbwalls_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await climbwallsCalc();
});
on('change:readlanguages_base change:readlanguages_racial_mod change:readlanguages_ability_mod change:readlanguages_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await readlanguagesCalc();
});
on('change:thiefmisc_base change:thiefmisc_racial_mod change:thiefmisc_ability_mod change:thiefmisc_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await thiefmiscCalc();
});
on('change:thiefmisc1_base change:thiefmisc1_racial_mod change:thiefmisc1_ability_mod change:thiefmisc1_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await thiefmisc1Calc();
});
on('change:thiefmisc2_base change:thiefmisc2_racial_mod change:thiefmisc2_ability_mod change:thiefmisc2_magic', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await thiefmisc2Calc();
});

// Thief Autofill Base Column
on(
  'change:thief_level change:autofill_thief change:sync_thief_class change:thief_class_selected change:class change:secondclass change:thirdclass change:level change:level_2 change:level_3',
  async (eventInfo) => {
    const v = await getAttrsAsync([
      'thief_level',
      'autofill_thief',
      'sync_thief_class',
      'thief_class_selected',
      'class',
      'secondclass',
      'thirdclass',
      'level',
      'level_2',
      'level_3',
    ]);
    const autocalcFill = int(v.autofill_thief);
    if (!autocalcFill) return;

    const output = {};
    const skillKeys = ['pickpockets_base', 'openlocks_base', 'findtraps_base', 'movequietly_base', 'hideinshadows_base', 'hearnoise_base', 'climbwalls_base', 'readlanguages_base'];

    // table data based on PHB
    const thiefTable = {
      0: [0, 0, 0, 0, 0, 0, 0, 0],
      1: [30, 25, 20, 15, 10, 10, 85, 0],
      2: [35, 29, 25, 21, 15, 10, 86, 0],
      3: [40, 33, 30, 27, 20, 15, 87, 0],
      4: [45, 37, 35, 33, 25, 15, 88, 20],
      5: [50, 42, 40, 40, 31, 20, 90, 25],
      6: [55, 47, 45, 47, 37, 20, 92, 30],
      7: [60, 52, 50, 55, 43, 25, 94, 35],
      8: [65, 57, 55, 62, 49, 25, 96, 40],
      9: [70, 62, 60, 70, 56, 30, 98, 45],
      10: [80, 67, 65, 78, 63, 30, 99, 50],
      11: [90, 72, 70, 86, 70, 35, 99.1, 55],
      12: [100, 77, 75, 94, 77, 35, 99.2, 60],
      13: [105, 82, 80, 99, 85, 40, 99.3, 65],
      14: [110, 87, 85, 99, 93, 40, 99.4, 70],
      15: [115, 92, 90, 99, 99, 50, 99.5, 75],
      16: [125, 97, 95, 99, 99, 50, 99.6, 80],
      17: [125, 99, 99, 99, 99, 55, 99.7, 80],
    };

    const syncClass = int(v.sync_thief_class);
    const classLinked = int(v.thief_class_selected); // 1, 2, 3
    let levelSelected = int(v.thief_level);

    // Determine Level based on Sync logic
    if (syncClass && classLinked >= 1 && classLinked <= 3) {
      const classNames = [v.class, v.secondclass, v.thirdclass];
      const levels = [v.level, v.level_2, v.level_3];
      // clog(`classNames: ${classNames} levels: ${levels}`);
      const index = classLinked - 1; // match index position
      const currentClassName = (classNames[index] || '').trim().toLowerCase();
      const currentLevel = +levels[index] || 0;
      const classSelected = await matchClassName(currentClassName);
      levelSelected = currentLevel;
      // 4 = thief
      if (classSelected === 4) {
        if (currentClassName === 'assassin') {
          // thief skills @ 2 lvl below their assassin lvl
          levelSelected = Math.max(levelSelected - 2, 0);
          output.thief_level = levelSelected;
        } else {
          output.thief_level = levelSelected;
        }
      } else {
        output.thief_level = 0;
      }
    }

    // Clamp level between 0 and 17 for the table lookup
    const lookupLevel = Math.min(Math.max(levelSelected, 0), 17);
    const statValues = thiefTable[lookupLevel];

    // Map the array values to the output object
    skillKeys.forEach((key, i) => {
      output[key] = statValues[i];
    });
    // await setAttrsAsync(output, {silent: true});
    await setAttrsAsync(output);
  },
);

// Save Calcs
const saveparalysispoisondeathCalc = async (migrate) => {
  const v = await getAttrsAsync([
    'saveparalysispoisondeath',
    'saveparalysispoisondeath_base',
    'saveparalysispoisondeath_racial_mod',
    'saveparalysispoisondeath_ability_mod',
    'saveparalysispoisondeath_misc_mod',
    'saveparalysispoisondeath_temp_mod',
  ]);
  const output = {};
  const baseSaveparalysispoisondeath = int(v.saveparalysispoisondeath_base);
  const racialSaveparalysispoisondeath = int(v.saveparalysispoisondeath_racial_mod);
  const abilitySaveparalysispoisondeath = int(v.saveparalysispoisondeath_ability_mod);
  const miscSaveparalysispoisondeath = int(v.saveparalysispoisondeath_misc_mod);
  const tempSaveparalysispoisondeath = int(v.saveparalysispoisondeath_temp_mod);
  const oldSave = int(v.saveparalysispoisondeath);
  const newSave = baseSaveparalysispoisondeath + racialSaveparalysispoisondeath + abilitySaveparalysispoisondeath + miscSaveparalysispoisondeath + tempSaveparalysispoisondeath;
  // clog(`oldSave: ${oldSave} newSave: ${newSave}`);
  if (migrate === 1) {
    if (oldSave <= 20 && newSave === 20) {
      output.saveparalysispoisondeath_base = oldSave;
      // clog('Old saveparalysispoisondeath copied to Base/Class column');
    } else {
      output.saveparalysispoisondeath = newSave;
    }
  } else {
    output.saveparalysispoisondeath = newSave;
  }
  await setAttrsAsync(output, {silent: true});
};

const savepetrificationpolymorphCalc = async (migrate) => {
  const v = await getAttrsAsync([
    'savepetrificationpolymorph',
    'savepetrificationpolymorph_base',
    'savepetrificationpolymorph_racial_mod',
    'savepetrificationpolymorph_ability_mod',
    'savepetrificationpolymorph_misc_mod',
    'savepetrificationpolymorph_temp_mod',
  ]);
  const output = {};
  const baseSavepetrificationpolymorph = int(v.savepetrificationpolymorph_base);
  const racialSavepetrificationpolymorph = int(v.savepetrificationpolymorph_racial_mod);
  const abilitySavepetrificationpolymorph = int(v.savepetrificationpolymorph_ability_mod);
  const miscSavepetrificationpolymorph = int(v.savepetrificationpolymorph_misc_mod);
  const tempSavepetrificationpolymorph = int(v.savepetrificationpolymorph_temp_mod);
  const oldSave = int(v.savepetrificationpolymorph);
  const newSave =
    baseSavepetrificationpolymorph + racialSavepetrificationpolymorph + abilitySavepetrificationpolymorph + miscSavepetrificationpolymorph + tempSavepetrificationpolymorph;
  // clog(`oldSave: ${oldSave} newSave: ${newSave}`);
  if (migrate === 1) {
    if (oldSave <= 20 && newSave === 20) {
      output.savepetrificationpolymorph_base = oldSave;
      // clog('Old savepetrificationpolymorph copied to Base/Class column');
    } else {
      output.savepetrificationpolymorph = newSave;
    }
  } else {
    output.savepetrificationpolymorph = newSave;
  }
  await setAttrsAsync(output, {silent: true});
};

const saverodsstaveswandsCalc = async (migrate) => {
  const v = await getAttrsAsync([
    'saverodsstaveswands',
    'saverodsstaveswands_base',
    'saverodsstaveswands_racial_mod',
    'saverodsstaveswands_ability_mod',
    'saverodsstaveswands_misc_mod',
    'saverodsstaveswands_temp_mod',
  ]);
  const output = {};
  const baseSaverodsstaveswands = int(v.saverodsstaveswands_base);
  const racialSaverodsstaveswands = int(v.saverodsstaveswands_racial_mod);
  const abilitySaverodsstaveswands = int(v.saverodsstaveswands_ability_mod);
  const miscSaverodsstaveswands = int(v.saverodsstaveswands_misc_mod);
  const tempSaverodsstaveswands = int(v.saverodsstaveswands_temp_mod);
  const oldSave = int(v.saverodsstaveswands);
  const newSave = baseSaverodsstaveswands + racialSaverodsstaveswands + abilitySaverodsstaveswands + miscSaverodsstaveswands + tempSaverodsstaveswands;
  // clog(`oldSave: ${oldSave} newSave: ${newSave}`);
  if (migrate === 1) {
    if (oldSave <= 20 && newSave === 20) {
      output.saverodsstaveswands_base = oldSave;
      // clog('Old saverodsstaveswands copied to Base/Class column');
    } else {
      output.saverodsstaveswands = newSave;
    }
  } else {
    output.saverodsstaveswands = newSave;
  }
  await setAttrsAsync(output, {silent: true});
};

const savebreathweaponsCalc = async (migrate) => {
  const v = await getAttrsAsync([
    'savebreathweapons',
    'savebreathweapons_base',
    'savebreathweapons_racial_mod',
    'savebreathweapons_ability_mod',
    'savebreathweapons_misc_mod',
    'savebreathweapons_temp_mod',
  ]);
  const output = {};
  const baseSavebreathweapons = int(v.savebreathweapons_base);
  const racialSavebreathweapons = int(v.savebreathweapons_racial_mod);
  const abilitySavebreathweapons = int(v.savebreathweapons_ability_mod);
  const miscSavebreathweapons = int(v.savebreathweapons_misc_mod);
  const tempSavebreathweapons = int(v.savebreathweapons_temp_mod);
  const oldSave = int(v.savebreathweapons);
  const newSave = baseSavebreathweapons + racialSavebreathweapons + abilitySavebreathweapons + miscSavebreathweapons + tempSavebreathweapons;
  // clog(`oldSave: ${oldSave} newSave: ${newSave}`);
  if (migrate === 1) {
    if (oldSave <= 20 && newSave === 20) {
      output.savebreathweapons_base = oldSave;
      // clog('Old savebreathweapons copied to Base/Class column');
    } else {
      output.savebreathweapons = newSave;
    }
  } else {
    output.savebreathweapons = newSave;
  }
  await setAttrsAsync(output, {silent: true});
};

const savespellsCalc = async (migrate) => {
  const v = await getAttrsAsync(['savespells', 'savespells_base', 'savespells_racial_mod', 'savespells_ability_mod', 'savespells_misc_mod', 'savespells_temp_mod']);
  const output = {};
  const baseSavespells = int(v.savespells_base);
  const racialSavespells = int(v.savespells_racial_mod);
  const abilitySavespells = int(v.savespells_ability_mod);
  const miscSavespells = int(v.savespells_misc_mod);
  const tempSavespells = int(v.savespells_temp_mod);
  const oldSave = int(v.savespells);
  const newSave = baseSavespells + racialSavespells + abilitySavespells + miscSavespells + tempSavespells;
  // clog(`oldSave: ${oldSave} newSave: ${newSave}`);
  if (migrate === 1) {
    if (oldSave <= 20 && newSave === 20) {
      output.savespells_base = oldSave;
      // clog('Old savespells copied to Base/Class column');
    } else {
      output.savespells = newSave;
    }
  } else {
    output.savespells = newSave;
    // clog('Save row calculated');
  }
  await setAttrsAsync(output, {silent: true});
};

const savemiscCalc = async () => {
  const v = await getAttrsAsync(['savemisc', 'savemisc_base', 'savemisc_racial_mod', 'savemisc_ability_mod', 'savemisc_misc_mod', 'savemisc_temp_mod']);
  const output = {};
  const baseSavemisc = int(v.savemisc_base);
  const racialSavemisc = int(v.savemisc_racial_mod);
  const abilitySavemisc = int(v.savemisc_ability_mod);
  const miscSavemisc = int(v.savemisc_misc_mod);
  const tempSavemisc = int(v.savemisc_temp_mod);
  const newSave = baseSavemisc + racialSavemisc + abilitySavemisc + miscSavemisc + tempSavemisc;
  output.savemisc = newSave;
  await setAttrsAsync(output, {silent: true});
};

const savemisc1Calc = async () => {
  const v = await getAttrsAsync(['savemisc1', 'savemisc1_base', 'savemisc1_racial_mod', 'savemisc1_ability_mod', 'savemisc1_misc_mod', 'savemisc1_temp_mod']);
  const output = {};
  const baseSavemisc1 = int(v.savemisc1_base);
  const racialSavemisc1 = int(v.savemisc1_racial_mod);
  const abilitySavemisc1 = int(v.savemisc1_ability_mod);
  const miscSavemisc1 = int(v.savemisc1_misc_mod);
  const tempSavemisc1 = int(v.savemisc1_temp_mod);
  // const oldSave = int(v.savemisc1);
  const newSave = baseSavemisc1 + racialSavemisc1 + abilitySavemisc1 + miscSavemisc1 + tempSavemisc1;
  output.savemisc1 = newSave;
  await setAttrsAsync(output, {silent: true});
};

const savemisc2Calc = async () => {
  const v = await getAttrsAsync(['savemisc2', 'savemisc2_base', 'savemisc2_racial_mod', 'savemisc2_ability_mod', 'savemisc2_misc_mod', 'savemisc2_temp_mod']);
  const output = {};
  const baseSavemisc2 = int(v.savemisc2_base);
  const racialSavemisc2 = int(v.savemisc2_racial_mod);
  const abilitySavemisc2 = int(v.savemisc2_ability_mod);
  const miscSavemisc2 = int(v.savemisc2_misc_mod);
  const tempSavemisc2 = int(v.savemisc2_temp_mod);
  // const oldSave = int(v.savemisc1);
  const newSave = baseSavemisc2 + racialSavemisc2 + abilitySavemisc2 + miscSavemisc2 + tempSavemisc2;
  output.savemisc2 = newSave;
  await setAttrsAsync(output, {silent: true});
};

on(
  'change:saveparalysispoisondeath_base change:saveparalysispoisondeath_racial_mod change:saveparalysispoisondeath_ability_mod change:saveparalysispoisondeath_misc_mod change:saveparalysispoisondeath_temp_mod',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    await saveparalysispoisondeathCalc();
  },
);
on(
  'change:savepetrificationpolymorph_base change:savepetrificationpolymorph_racial_mod change:savepetrificationpolymorph_ability_mod change:savepetrificationpolymorph_misc_mod change:savepetrificationpolymorph_temp_mod',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    await savepetrificationpolymorphCalc();
  },
);
on(
  'change:saverodsstaveswands_base change:saverodsstaveswands_racial_mod change:saverodsstaveswands_ability_mod change:saverodsstaveswands_misc_mod change:saverodsstaveswands_temp_mod',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    await saverodsstaveswandsCalc();
  },
);
on(
  'change:savebreathweapons_base change:savebreathweapons_racial_mod change:savebreathweapons_ability_mod change:savebreathweapons_misc_mod change:savebreathweapons_temp_mod',
  async (eventInfo) => {
    // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
    await savebreathweaponsCalc();
  },
);
on('change:savespells_base change:savespells_racial_mod change:savespells_ability_mod change:savespells_misc_mod change:savespells_temp_mod', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await savespellsCalc();
});
on('change:savemisc_base change:savemisc_racial_mod change:savemisc_ability_mod change:savemisc_misc_mod change:savemisc_temp_mod', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await savemiscCalc();
});
on('change:savemisc1_base change:savemisc1_racial_mod change:savemisc1_ability_mod change:savemisc1_misc_mod change:savemisc1_temp_mod', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await savemisc1Calc();
});
on('change:savemisc2_base change:savemisc2_racial_mod change:savemisc2_ability_mod change:savemisc2_misc_mod change:savemisc2_temp_mod', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await savemisc2Calc();
});

// Saves Autofill Base Column
on('change:saves_class change:saves_level change:autofill_saves', async (eventInfo) => {
  const v = await getAttrsAsync(['saves_class', 'saves_level', 'autofill_saves']);
  const autofillSaves = int(v.autofill_saves);
  if (!autofillSaves) return;

  const classID = int(v.saves_class);
  if (!classID) return;

  const saveKeys = ['saveparalysispoisondeath_base', 'savepetrificationpolymorph_base', 'saverodsstaveswands_base', 'savebreathweapons_base', 'savespells_base'];

  // lvl is the UPPER LIMIT
  // lvl 99 acts as a catch-all.
  const tables = {
    assassin: [
      {lvl: 5, s: [13, 12, 14, 16, 15]},
      {lvl: 9, s: [12, 11, 12, 15, 13]},
      {lvl: 13, s: [11, 10, 10, 14, 11]},
      {lvl: 16, s: [10, 9, 8, 13, 9]},
      {lvl: 99, s: [10, 9, 8, 13, 9]},
    ],
    cleric: [
      {lvl: 4, s: [10, 13, 14, 16, 15]},
      {lvl: 7, s: [9, 12, 13, 15, 14]},
      {lvl: 10, s: [7, 10, 11, 13, 12]},
      {lvl: 13, s: [6, 9, 10, 12, 11]},
      {lvl: 16, s: [5, 8, 9, 11, 10]},
      {lvl: 19, s: [4, 7, 8, 10, 9]},
      {lvl: 99, s: [2, 5, 6, 8, 7]},
    ],
    druid: [
      {lvl: 4, s: [10, 13, 14, 16, 15]},
      {lvl: 7, s: [9, 12, 13, 15, 14]},
      {lvl: 10, s: [7, 10, 11, 13, 12]},
      {lvl: 13, s: [6, 9, 10, 12, 11]},
      {lvl: 15, s: [5, 8, 9, 11, 10]},
      {lvl: 99, s: [5, 8, 9, 11, 10]},
    ],
    fighter: [
      {lvl: 1, s: [16, 17, 18, 20, 19]}, // Level 0 case
      {lvl: 3, s: [14, 15, 16, 17, 17]},
      {lvl: 5, s: [13, 14, 15, 16, 16]},
      {lvl: 7, s: [11, 12, 13, 13, 14]},
      {lvl: 9, s: [10, 11, 12, 12, 13]},
      {lvl: 11, s: [8, 9, 10, 9, 11]},
      {lvl: 13, s: [7, 8, 9, 8, 10]},
      {lvl: 15, s: [5, 6, 7, 5, 8]},
      {lvl: 17, s: [4, 5, 6, 4, 7]},
      {lvl: 99, s: [3, 4, 5, 4, 6]},
    ],
    magicuser: [
      {lvl: 6, s: [14, 13, 11, 15, 12]},
      {lvl: 11, s: [13, 11, 9, 13, 10]},
      {lvl: 16, s: [11, 9, 7, 11, 8]},
      {lvl: 21, s: [10, 7, 5, 9, 6]},
      {lvl: 99, s: [8, 5, 3, 7, 4]},
    ],
    thief: [
      {lvl: 5, s: [13, 12, 14, 16, 15]},
      {lvl: 9, s: [12, 11, 12, 15, 13]},
      {lvl: 13, s: [11, 10, 10, 14, 11]},
      {lvl: 17, s: [10, 9, 8, 13, 9]},
      {lvl: 21, s: [9, 8, 6, 12, 7]},
      {lvl: 99, s: [8, 7, 4, 11, 5]},
    ],
  };

  // Map Class IDs to the correct Table data
  const classMap = {
    1: tables.cleric,
    2: tables.druid, // Druid (modified if lvl >=16 in your logic)
    3: tables.fighter,
    4: tables.magicuser,
    5: tables.thief,
    6: tables.thief, // Monk
    7: tables.assassin, // Assassin
    8: tables.fighter, // Paladin/Ranger
  };

  const selectedTable = classMap[classID];
  if (!selectedTable) return;

  // Find the correct row based on level
  const level = int(v.saves_level);
  // .find() returns the first element where the condition is true
  const row = selectedTable.find((entry) => level < entry.lvl) || selectedTable[selectedTable.length - 1];

  const output = {};
  saveKeys.forEach((key, index) => {
    output[key] = row.s[index];
  });
  await setAttrsAsync(output);
  // clog(`Base SAVES: Class ${classID}, Level ${level}. Values: ${JSON.stringify(output)}`);
});

// toggle monster HD selector
on('change:matrix_class', async (eventInfo) => {
  const v = await getAttrsAsync(['matrix_class']);
  const output = {};
  const classSelected = int(v.matrix_class);
  output.toggle_matrixhd = classSelected === 5 ? 1 : 0;
  await setAttrsAsync(output, {silent: true});
});

// match class name to core class & return # for hit table lookup
const matchClassName = async (name) => {
  const lowerCaseName = name.trim().toLowerCase();
  if (/cleric|druid|monk/.test(lowerCaseName)) {
    return 1;
  } else if (/fighter|paladin|ranger|bard|cavalier|barbarian/.test(lowerCaseName)) {
    return 2;
  } else if (/magic-user|illusionist|magic|mage|wizard/.test(lowerCaseName)) {
    return 3;
  } else if (/thief|assassin|rogue|thief-acrobat|acrobat/.test(lowerCaseName)) {
    return 4;
  } else {
    return 99;
  }
};

// THAC0
const calcThac0 = async (classSelected) => {
  const v = await getAttrsAsync(['thac00', 'autofill_matrix']);
  const autocalcFill = int(v.autofill_matrix);
  // if auto-fill is not enabled, exit.
  if (!autocalcFill) return;

  const levelSelected = int(v.matrix_level); // defaults to 0
  if (levelSelected === 0 && classSelected === 99) return;

  const output = {};

  const baseThac0 = int(v.thac00);
  output[`thac0-10`] = baseThac0 + 10;
  output[`thac0-9`] = baseThac0 + 9;
  output[`thac0-8`] = baseThac0 + 8;
  output[`thac0-7`] = baseThac0 + 7;
  output[`thac0-6`] = baseThac0 + 6;
  output[`thac0-5`] = baseThac0 + 5;
  output[`thac0-4`] = baseThac0 + 4;
  output[`thac0-3`] = baseThac0 + 3;
  output[`thac0-2`] = baseThac0 + 2;
  output[`thac0-1`] = baseThac0 + 1;
  output.thac01 = baseThac0 - 1;
  output.thac02 = baseThac0 - 2;
  output.thac03 = baseThac0 - 3;
  output.thac04 = baseThac0 - 4;
  output.thac05 = baseThac0 - 5;
  output.thac06 = baseThac0 - 6;
  output.thac07 = baseThac0 - 7;
  output.thac08 = baseThac0 - 8;
  output.thac09 = baseThac0 - 9;
  output.thac010 = baseThac0 - 10;
  await setAttrsAsync(output, {silent: true});
};

// Attack Matrix Autofill To-Hit table
// Sync to Class
const calcHitTable = async (eventInfo) => {
  // clog(`Matrix Autofill Δ detected:${eventInfo.sourceAttribute}`);
  const v = await getAttrsAsync([
    'matrix_class',
    'matrix_level',
    'matrix_hitdice',
    'autofill_matrix',
    'toggle_fighter5',
    'sync_matrix_class',
    'class_selected',
    'class',
    'secondclass',
    'thirdclass',
    'level',
    'level_2',
    'level_3',
  ]);
  const autocalcFill = int(v.autofill_matrix);
  // if auto-fill is not enabled, exit.
  if (!autocalcFill) return;

  const output = {};
  const syncClass = int(v.sync_matrix_class);
  const classLinked = int(v.class_selected);
  let levelSelected = int(v.matrix_level);
  let classSelected = int(v.matrix_class);
  const class1Name = (v.class || '').trim();
  const class2Name = (v.secondclass || '').trim();
  const class3Name = (v.thirdclass || '').trim();
  const hitdiceSelected = int(v.matrix_hitdice);
  const fighter5Selected = int(v.toggle_fighter5); // 0 or 1
  // sync enabled?
  // check for selected class and use that class level unless changed
  if (syncClass) {
    if (classLinked === 1) {
      // clog(`Linked Class is: ${class1Name} Current Level:${v.level}`);
      classSelected = await matchClassName(class1Name);
      levelSelected = int(v.level);
      output.matrix_level = levelSelected;
      output.matrix_class = classSelected;
    }
    if (classLinked === 2) {
      // clog(`Linked Class is: ${class2Name} Current Level:${v.level_2}`);
      classSelected = await matchClassName(class2Name);
      levelSelected = int(v.level_2);
      output.matrix_level = levelSelected;
      output.matrix_class = classSelected;
    }
    if (classLinked === 3) {
      // clog(`Linked Class is: ${class3Name} Current Level:${v.level_3}`);
      classSelected = await matchClassName(class3Name);
      levelSelected = int(v.level_3);
      output.matrix_level = levelSelected;
      output.matrix_class = classSelected;
    }
  }
  // clog('Ready to autofill attack matrix.');
  if (classSelected === 0) return;

  // clerics table
  if (classSelected === 1) {
    if (levelSelected === 0) {
      // clog('Choose a class level greater than 0 to continue.');
    } else if (levelSelected < 4) {
      output[`thac-10`] = 25;
      output[`thac-9`] = 24;
      output[`thac-8`] = 23;
      output[`thac-7`] = 22;
      output[`thac-6`] = 21;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 20;
      output.thac0 = 20;
      output.thac1 = 19;
      output.thac2 = 18;
      output.thac3 = 17;
      output.thac4 = 16;
      output.thac5 = 15;
      output.thac6 = 14;
      output.thac7 = 13;
      output.thac8 = 12;
      output.thac9 = 11;
      output.thac10 = 10;
    } else if (levelSelected < 7) {
      output[`thac-10`] = 23;
      output[`thac-9`] = 22;
      output[`thac-8`] = 21;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 19;
      output.thac00 = 18;
      output.thac0 = 18;
      output.thac1 = 17;
      output.thac2 = 16;
      output.thac3 = 15;
      output.thac4 = 14;
      output.thac5 = 13;
      output.thac6 = 12;
      output.thac7 = 11;
      output.thac8 = 10;
      output.thac9 = 9;
      output.thac10 = 8;
    } else if (levelSelected < 10) {
      output[`thac-10`] = 21;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 19;
      output[`thac-2`] = 18;
      output[`thac-1`] = 17;
      output.thac00 = 16;
      output.thac0 = 16;
      output.thac1 = 15;
      output.thac2 = 14;
      output.thac3 = 13;
      output.thac4 = 12;
      output.thac5 = 11;
      output.thac6 = 10;
      output.thac7 = 9;
      output.thac8 = 8;
      output.thac9 = 7;
      output.thac10 = 6;
    } else if (levelSelected < 13) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 19;
      output[`thac-4`] = 18;
      output[`thac-3`] = 17;
      output[`thac-2`] = 16;
      output[`thac-1`] = 15;
      output.thac00 = 14;
      output.thac0 = 14;
      output.thac1 = 13;
      output.thac2 = 12;
      output.thac3 = 11;
      output.thac4 = 10;
      output.thac5 = 9;
      output.thac6 = 8;
      output.thac7 = 7;
      output.thac8 = 6;
      output.thac9 = 5;
      output.thac10 = 4;
    } else if (levelSelected < 16) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 19;
      output[`thac-6`] = 18;
      output[`thac-5`] = 17;
      output[`thac-4`] = 16;
      output[`thac-3`] = 15;
      output[`thac-2`] = 14;
      output[`thac-1`] = 13;
      output.thac00 = 12;
      output.thac0 = 12;
      output.thac1 = 11;
      output.thac2 = 10;
      output.thac3 = 9;
      output.thac4 = 8;
      output.thac5 = 7;
      output.thac6 = 6;
      output.thac7 = 5;
      output.thac8 = 4;
      output.thac9 = 3;
      output.thac10 = 2;
    } else if (levelSelected < 19) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 19;
      output[`thac-8`] = 18;
      output[`thac-7`] = 17;
      output[`thac-6`] = 16;
      output[`thac-5`] = 15;
      output[`thac-4`] = 14;
      output[`thac-3`] = 13;
      output[`thac-2`] = 12;
      output[`thac-1`] = 11;
      output.thac00 = 10;
      output.thac0 = 10;
      output.thac1 = 9;
      output.thac2 = 8;
      output.thac3 = 7;
      output.thac4 = 6;
      output.thac5 = 5;
      output.thac6 = 4;
      output.thac7 = 3;
      output.thac8 = 2;
      output.thac9 = 1;
      output.thac10 = 0;
    } else if (levelSelected >= 19) {
      output[`thac-10`] = 19;
      output[`thac-9`] = 18;
      output[`thac-8`] = 17;
      output[`thac-7`] = 16;
      output[`thac-6`] = 15;
      output[`thac-5`] = 14;
      output[`thac-4`] = 13;
      output[`thac-3`] = 12;
      output[`thac-2`] = 11;
      output[`thac-1`] = 10;
      output.thac00 = 9;
      output.thac0 = 9;
      output.thac1 = 8;
      output.thac2 = 7;
      output.thac3 = 6;
      output.thac4 = 5;
      output.thac5 = 4;
      output.thac6 = 3;
      output.thac7 = 2;
      output.thac8 = 1;
      output.thac9 = 0;
      output.thac10 = -1;
    }
    output.attack_matrix_flag = 0;
  }
  // fighters table
  if (classSelected === 2 || classSelected === 6) {
    if (!fighter5Selected) {
      // regular progression
      // console.log(`Change detected: fighter5Selected:${fighter5Selected} Regular progression`);
      if (levelSelected === 0) {
        output[`thac-10`] = 26;
        output[`thac-9`] = 25;
        output[`thac-8`] = 24;
        output[`thac-7`] = 23;
        output[`thac-6`] = 22;
        output[`thac-5`] = 21;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 20;
        output.thac00 = 20;
        output.thac0 = 20;
        output.thac1 = 20;
        output.thac2 = 19;
        output.thac3 = 18;
        output.thac4 = 17;
        output.thac5 = 16;
        output.thac6 = 15;
        output.thac7 = 14;
        output.thac8 = 13;
        output.thac9 = 12;
        output.thac10 = 11;
      } else if (levelSelected < 3) {
        output[`thac-10`] = 25;
        output[`thac-9`] = 24;
        output[`thac-8`] = 23;
        output[`thac-7`] = 22;
        output[`thac-6`] = 21;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 20;
        output.thac00 = 20;
        output.thac0 = 20;
        output.thac1 = 19;
        output.thac2 = 18;
        output.thac3 = 17;
        output.thac4 = 16;
        output.thac5 = 15;
        output.thac6 = 14;
        output.thac7 = 13;
        output.thac8 = 12;
        output.thac9 = 11;
        output.thac10 = 10;
      } else if (levelSelected < 5) {
        output[`thac-10`] = 23;
        output[`thac-9`] = 22;
        output[`thac-8`] = 21;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 19;
        output.thac00 = 18;
        output.thac0 = 18;
        output.thac1 = 17;
        output.thac2 = 16;
        output.thac3 = 15;
        output.thac4 = 14;
        output.thac5 = 13;
        output.thac6 = 12;
        output.thac7 = 11;
        output.thac8 = 10;
        output.thac9 = 9;
        output.thac10 = 8;
      } else if (levelSelected < 7) {
        output[`thac-10`] = 21;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 19;
        output[`thac-2`] = 18;
        output[`thac-1`] = 17;
        output.thac00 = 16;
        output.thac0 = 16;
        output.thac1 = 15;
        output.thac2 = 14;
        output.thac3 = 13;
        output.thac4 = 12;
        output.thac5 = 11;
        output.thac6 = 10;
        output.thac7 = 9;
        output.thac8 = 8;
        output.thac9 = 7;
        output.thac10 = 6;
      } else if (levelSelected < 9) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 19;
        output[`thac-4`] = 18;
        output[`thac-3`] = 17;
        output[`thac-2`] = 16;
        output[`thac-1`] = 15;
        output.thac00 = 14;
        output.thac0 = 14;
        output.thac1 = 13;
        output.thac2 = 12;
        output.thac3 = 11;
        output.thac4 = 10;
        output.thac5 = 9;
        output.thac6 = 8;
        output.thac7 = 7;
        output.thac8 = 6;
        output.thac9 = 5;
        output.thac10 = 4;
      } else if (levelSelected < 11) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 19;
        output[`thac-6`] = 18;
        output[`thac-5`] = 17;
        output[`thac-4`] = 16;
        output[`thac-3`] = 15;
        output[`thac-2`] = 14;
        output[`thac-1`] = 13;
        output.thac00 = 12;
        output.thac0 = 12;
        output.thac1 = 11;
        output.thac2 = 10;
        output.thac3 = 9;
        output.thac4 = 8;
        output.thac5 = 7;
        output.thac6 = 6;
        output.thac7 = 5;
        output.thac8 = 4;
        output.thac9 = 3;
        output.thac10 = 2;
      } else if (levelSelected < 13) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 19;
        output[`thac-8`] = 18;
        output[`thac-7`] = 17;
        output[`thac-6`] = 16;
        output[`thac-5`] = 15;
        output[`thac-4`] = 14;
        output[`thac-3`] = 13;
        output[`thac-2`] = 12;
        output[`thac-1`] = 11;
        output.thac00 = 10;
        output.thac0 = 10;
        output.thac1 = 9;
        output.thac2 = 8;
        output.thac3 = 7;
        output.thac4 = 6;
        output.thac5 = 5;
        output.thac6 = 4;
        output.thac7 = 3;
        output.thac8 = 2;
        output.thac9 = 1;
        output.thac10 = 0;
      } else if (levelSelected < 15) {
        output[`thac-10`] = 18;
        output[`thac-9`] = 17;
        output[`thac-8`] = 16;
        output[`thac-7`] = 15;
        output[`thac-6`] = 14;
        output[`thac-5`] = 13;
        output[`thac-4`] = 12;
        output[`thac-3`] = 11;
        output[`thac-2`] = 10;
        output[`thac-1`] = 9;
        output.thac00 = 8;
        output.thac0 = 8;
        output.thac1 = 7;
        output.thac2 = 6;
        output.thac3 = 5;
        output.thac4 = 4;
        output.thac5 = 3;
        output.thac6 = 2;
        output.thac7 = 1;
        output.thac8 = 0;
        output.thac9 = -1;
        output.thac10 = -2;
      } else if (levelSelected < 17) {
        output[`thac-10`] = 16;
        output[`thac-9`] = 15;
        output[`thac-8`] = 14;
        output[`thac-7`] = 13;
        output[`thac-6`] = 12;
        output[`thac-5`] = 11;
        output[`thac-4`] = 10;
        output[`thac-3`] = 9;
        output[`thac-2`] = 8;
        output[`thac-1`] = 7;
        output.thac00 = 6;
        output.thac0 = 6;
        output.thac1 = 5;
        output.thac2 = 4;
        output.thac3 = 3;
        output.thac4 = 2;
        output.thac5 = 1;
        output.thac6 = 0;
        output.thac7 = -1;
        output.thac8 = -2;
        output.thac9 = -3;
        output.thac10 = -4;
      } else if (levelSelected >= 17) {
        output[`thac-10`] = 14;
        output[`thac-9`] = 13;
        output[`thac-8`] = 12;
        output[`thac-7`] = 11;
        output[`thac-6`] = 10;
        output[`thac-5`] = 9;
        output[`thac-4`] = 8;
        output[`thac-3`] = 7;
        output[`thac-2`] = 6;
        output[`thac-1`] = 5;
        output.thac00 = 4;
        output.thac0 = 4;
        output.thac1 = 3;
        output.thac2 = 2;
        output.thac3 = 1;
        output.thac4 = 0;
        output.thac5 = -1;
        output.thac6 = -2;
        output.thac7 = -3;
        output.thac8 = -4;
        output.thac9 = -5;
        output.thac10 = -6;
      }
    } else {
      // 5% progression
      // console.log(`Change detected: fighter5Selected:${fighter5Selected} 5% progression`);
      if (levelSelected === 0) {
        output[`thac-10`] = 26;
        output[`thac-9`] = 25;
        output[`thac-8`] = 24;
        output[`thac-7`] = 23;
        output[`thac-6`] = 22;
        output[`thac-5`] = 21;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 20;
        output.thac00 = 20;
        output.thac0 = 20;
        output.thac1 = 20;
        output.thac2 = 19;
        output.thac3 = 18;
        output.thac4 = 17;
        output.thac5 = 16;
        output.thac6 = 15;
        output.thac7 = 14;
        output.thac8 = 13;
        output.thac9 = 12;
        output.thac10 = 11;
      } else if (levelSelected === 1) {
        output[`thac-10`] = 25;
        output[`thac-9`] = 24;
        output[`thac-8`] = 23;
        output[`thac-7`] = 22;
        output[`thac-6`] = 21;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 20;
        output.thac00 = 20;
        output.thac0 = 20;
        output.thac1 = 19;
        output.thac2 = 18;
        output.thac3 = 17;
        output.thac4 = 16;
        output.thac5 = 15;
        output.thac6 = 14;
        output.thac7 = 13;
        output.thac8 = 12;
        output.thac9 = 11;
        output.thac10 = 10;
      } else if (levelSelected === 2) {
        output[`thac-10`] = 24;
        output[`thac-9`] = 23;
        output[`thac-8`] = 22;
        output[`thac-7`] = 21;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 20;
        output.thac00 = 19;
        output.thac0 = 19;
        output.thac1 = 18;
        output.thac2 = 17;
        output.thac3 = 16;
        output.thac4 = 15;
        output.thac5 = 14;
        output.thac6 = 13;
        output.thac7 = 12;
        output.thac8 = 11;
        output.thac9 = 10;
        output.thac10 = 9;
      } else if (levelSelected === 3) {
        output[`thac-10`] = 23;
        output[`thac-9`] = 22;
        output[`thac-8`] = 21;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 20;
        output[`thac-1`] = 19;
        output.thac00 = 18;
        output.thac0 = 18;
        output.thac1 = 17;
        output.thac2 = 16;
        output.thac3 = 15;
        output.thac4 = 14;
        output.thac5 = 13;
        output.thac6 = 12;
        output.thac7 = 11;
        output.thac8 = 10;
        output.thac9 = 9;
        output.thac10 = 8;
      } else if (levelSelected === 4) {
        output[`thac-10`] = 22;
        output[`thac-9`] = 21;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 20;
        output[`thac-2`] = 19;
        output[`thac-1`] = 18;
        output.thac00 = 17;
        output.thac0 = 17;
        output.thac1 = 16;
        output.thac2 = 15;
        output.thac3 = 14;
        output.thac4 = 13;
        output.thac5 = 12;
        output.thac6 = 11;
        output.thac7 = 10;
        output.thac8 = 9;
        output.thac9 = 8;
        output.thac10 = 7;
      } else if (levelSelected === 5) {
        output[`thac-10`] = 21;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 20;
        output[`thac-3`] = 19;
        output[`thac-2`] = 18;
        output[`thac-1`] = 17;
        output.thac00 = 16;
        output.thac0 = 16;
        output.thac1 = 15;
        output.thac2 = 14;
        output.thac3 = 13;
        output.thac4 = 12;
        output.thac5 = 11;
        output.thac6 = 10;
        output.thac7 = 9;
        output.thac8 = 8;
        output.thac9 = 7;
        output.thac10 = 6;
      } else if (levelSelected === 6) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 20;
        output[`thac-4`] = 19;
        output[`thac-3`] = 18;
        output[`thac-2`] = 17;
        output[`thac-1`] = 16;
        output.thac00 = 15;
        output.thac0 = 15;
        output.thac1 = 14;
        output.thac2 = 13;
        output.thac3 = 12;
        output.thac4 = 11;
        output.thac5 = 10;
        output.thac6 = 9;
        output.thac7 = 8;
        output.thac8 = 7;
        output.thac9 = 6;
        output.thac10 = 5;
      } else if (levelSelected === 7) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 20;
        output[`thac-5`] = 19;
        output[`thac-4`] = 18;
        output[`thac-3`] = 17;
        output[`thac-2`] = 16;
        output[`thac-1`] = 15;
        output.thac00 = 14;
        output.thac0 = 14;
        output.thac1 = 13;
        output.thac2 = 12;
        output.thac3 = 11;
        output.thac4 = 10;
        output.thac5 = 9;
        output.thac6 = 8;
        output.thac7 = 7;
        output.thac8 = 6;
        output.thac9 = 5;
        output.thac10 = 4;
      } else if (levelSelected === 8) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 20;
        output[`thac-6`] = 19;
        output[`thac-5`] = 18;
        output[`thac-4`] = 17;
        output[`thac-3`] = 16;
        output[`thac-2`] = 15;
        output[`thac-1`] = 14;
        output.thac00 = 13;
        output.thac0 = 13;
        output.thac1 = 12;
        output.thac2 = 11;
        output.thac3 = 10;
        output.thac4 = 9;
        output.thac5 = 8;
        output.thac6 = 7;
        output.thac7 = 6;
        output.thac8 = 5;
        output.thac9 = 4;
        output.thac10 = 3;
      } else if (levelSelected === 9) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 20;
        output[`thac-7`] = 19;
        output[`thac-6`] = 18;
        output[`thac-5`] = 17;
        output[`thac-4`] = 16;
        output[`thac-3`] = 15;
        output[`thac-2`] = 14;
        output[`thac-1`] = 13;
        output.thac00 = 12;
        output.thac0 = 12;
        output.thac1 = 11;
        output.thac2 = 10;
        output.thac3 = 9;
        output.thac4 = 8;
        output.thac5 = 7;
        output.thac6 = 6;
        output.thac7 = 5;
        output.thac8 = 4;
        output.thac9 = 3;
        output.thac10 = 2;
      } else if (levelSelected === 10) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 20;
        output[`thac-8`] = 19;
        output[`thac-7`] = 18;
        output[`thac-6`] = 17;
        output[`thac-5`] = 16;
        output[`thac-4`] = 15;
        output[`thac-3`] = 14;
        output[`thac-2`] = 13;
        output[`thac-1`] = 12;
        output.thac00 = 11;
        output.thac0 = 11;
        output.thac1 = 10;
        output.thac2 = 9;
        output.thac3 = 8;
        output.thac4 = 7;
        output.thac5 = 6;
        output.thac6 = 5;
        output.thac7 = 4;
        output.thac8 = 3;
        output.thac9 = 2;
        output.thac10 = 1;
      } else if (levelSelected === 11) {
        output[`thac-10`] = 20;
        output[`thac-9`] = 19;
        output[`thac-8`] = 18;
        output[`thac-7`] = 17;
        output[`thac-6`] = 16;
        output[`thac-5`] = 15;
        output[`thac-4`] = 14;
        output[`thac-3`] = 13;
        output[`thac-2`] = 12;
        output[`thac-1`] = 11;
        output.thac00 = 10;
        output.thac0 = 10;
        output.thac1 = 9;
        output.thac2 = 8;
        output.thac3 = 7;
        output.thac4 = 6;
        output.thac5 = 5;
        output.thac6 = 4;
        output.thac7 = 3;
        output.thac8 = 2;
        output.thac9 = 1;
        output.thac10 = 0;
      } else if (levelSelected === 12) {
        output[`thac-10`] = 19;
        output[`thac-9`] = 18;
        output[`thac-8`] = 17;
        output[`thac-7`] = 16;
        output[`thac-6`] = 15;
        output[`thac-5`] = 14;
        output[`thac-4`] = 13;
        output[`thac-3`] = 12;
        output[`thac-2`] = 11;
        output[`thac-1`] = 10;
        output.thac00 = 9;
        output.thac0 = 9;
        output.thac1 = 8;
        output.thac2 = 7;
        output.thac3 = 6;
        output.thac4 = 5;
        output.thac5 = 4;
        output.thac6 = 3;
        output.thac7 = 2;
        output.thac8 = 1;
        output.thac9 = 0;
        output.thac10 = -1;
      } else if (levelSelected === 13) {
        output[`thac-10`] = 18;
        output[`thac-9`] = 17;
        output[`thac-8`] = 16;
        output[`thac-7`] = 15;
        output[`thac-6`] = 14;
        output[`thac-5`] = 13;
        output[`thac-4`] = 12;
        output[`thac-3`] = 11;
        output[`thac-2`] = 10;
        output[`thac-1`] = 9;
        output.thac00 = 8;
        output.thac0 = 8;
        output.thac1 = 7;
        output.thac2 = 6;
        output.thac3 = 5;
        output.thac4 = 4;
        output.thac5 = 3;
        output.thac6 = 2;
        output.thac7 = 1;
        output.thac8 = 0;
        output.thac9 = -1;
        output.thac10 = -2;
      } else if (levelSelected === 14) {
        output[`thac-10`] = 17;
        output[`thac-9`] = 16;
        output[`thac-8`] = 15;
        output[`thac-7`] = 14;
        output[`thac-6`] = 13;
        output[`thac-5`] = 12;
        output[`thac-4`] = 11;
        output[`thac-3`] = 10;
        output[`thac-2`] = 9;
        output[`thac-1`] = 8;
        output.thac00 = 7;
        output.thac0 = 7;
        output.thac1 = 6;
        output.thac2 = 5;
        output.thac3 = 4;
        output.thac4 = 3;
        output.thac5 = 2;
        output.thac6 = 1;
        output.thac7 = 0;
        output.thac8 = -1;
        output.thac9 = -2;
        output.thac10 = -3;
      } else if (levelSelected === 15) {
        output[`thac-10`] = 16;
        output[`thac-9`] = 15;
        output[`thac-8`] = 14;
        output[`thac-7`] = 13;
        output[`thac-6`] = 12;
        output[`thac-5`] = 11;
        output[`thac-4`] = 10;
        output[`thac-3`] = 9;
        output[`thac-2`] = 8;
        output[`thac-1`] = 7;
        output.thac00 = 6;
        output.thac0 = 6;
        output.thac1 = 5;
        output.thac2 = 4;
        output.thac3 = 3;
        output.thac4 = 2;
        output.thac5 = 1;
        output.thac6 = 0;
        output.thac7 = -1;
        output.thac8 = -2;
        output.thac9 = -3;
        output.thac10 = -4;
      } else if (levelSelected === 16) {
        output[`thac-10`] = 15;
        output[`thac-9`] = 14;
        output[`thac-8`] = 13;
        output[`thac-7`] = 12;
        output[`thac-6`] = 11;
        output[`thac-5`] = 10;
        output[`thac-4`] = 9;
        output[`thac-3`] = 8;
        output[`thac-2`] = 7;
        output[`thac-1`] = 6;
        output.thac00 = 5;
        output.thac0 = 5;
        output.thac1 = 4;
        output.thac2 = 3;
        output.thac3 = 2;
        output.thac4 = 1;
        output.thac5 = 0;
        output.thac6 = -1;
        output.thac7 = -2;
        output.thac8 = -3;
        output.thac9 = -4;
        output.thac10 = -5;
      } else if (levelSelected >= 17) {
        output[`thac-10`] = 14;
        output[`thac-9`] = 13;
        output[`thac-8`] = 12;
        output[`thac-7`] = 11;
        output[`thac-6`] = 10;
        output[`thac-5`] = 9;
        output[`thac-4`] = 8;
        output[`thac-3`] = 7;
        output[`thac-2`] = 6;
        output[`thac-1`] = 5;
        output.thac00 = 4;
        output.thac0 = 4;
        output.thac1 = 3;
        output.thac2 = 2;
        output.thac3 = 1;
        output.thac4 = 0;
        output.thac5 = -1;
        output.thac6 = -2;
        output.thac7 = -3;
        output.thac8 = -4;
        output.thac9 = -5;
        output.thac10 = -6;
      }
    }
    output.attack_matrix_flag = 0;
  }
  // magic-users table
  if (classSelected === 3) {
    if (levelSelected === 0) {
      // clog('Choose a class level greater than 0 to continue.');
    } else if (levelSelected < 6) {
      output[`thac-10`] = 26;
      output[`thac-9`] = 25;
      output[`thac-8`] = 24;
      output[`thac-7`] = 23;
      output[`thac-6`] = 22;
      output[`thac-5`] = 21;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 20;
      output.thac0 = 20;
      output.thac1 = 20;
      output.thac2 = 19;
      output.thac3 = 18;
      output.thac4 = 17;
      output.thac5 = 16;
      output.thac6 = 15;
      output.thac7 = 14;
      output.thac8 = 13;
      output.thac9 = 12;
      output.thac10 = 11;
    } else if (levelSelected < 11) {
      output[`thac-10`] = 24;
      output[`thac-9`] = 23;
      output[`thac-8`] = 22;
      output[`thac-7`] = 21;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 19;
      output.thac0 = 19;
      output.thac1 = 18;
      output.thac2 = 17;
      output.thac3 = 16;
      output.thac4 = 15;
      output.thac5 = 14;
      output.thac6 = 13;
      output.thac7 = 12;
      output.thac8 = 11;
      output.thac9 = 10;
      output.thac10 = 9;
    } else if (levelSelected < 16) {
      output[`thac-10`] = 21;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 19;
      output[`thac-2`] = 18;
      output[`thac-1`] = 17;
      output.thac00 = 16;
      output.thac0 = 16;
      output.thac1 = 15;
      output.thac2 = 14;
      output.thac3 = 13;
      output.thac4 = 12;
      output.thac5 = 11;
      output.thac6 = 10;
      output.thac7 = 9;
      output.thac8 = 8;
      output.thac9 = 7;
      output.thac10 = 6;
    } else if (levelSelected < 21) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 19;
      output[`thac-5`] = 18;
      output[`thac-4`] = 17;
      output[`thac-3`] = 16;
      output[`thac-2`] = 15;
      output[`thac-1`] = 14;
      output.thac00 = 13;
      output.thac0 = 13;
      output.thac1 = 12;
      output.thac2 = 11;
      output.thac3 = 10;
      output.thac4 = 9;
      output.thac5 = 8;
      output.thac6 = 7;
      output.thac7 = 6;
      output.thac8 = 5;
      output.thac9 = 4;
      output.thac10 = 3;
    } else if (levelSelected >= 21) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 19;
      output[`thac-7`] = 18;
      output[`thac-6`] = 17;
      output[`thac-5`] = 16;
      output[`thac-4`] = 15;
      output[`thac-3`] = 14;
      output[`thac-2`] = 13;
      output[`thac-1`] = 12;
      output.thac00 = 11;
      output.thac0 = 11;
      output.thac1 = 10;
      output.thac2 = 9;
      output.thac3 = 8;
      output.thac4 = 7;
      output.thac5 = 6;
      output.thac6 = 5;
      output.thac7 = 4;
      output.thac8 = 3;
      output.thac9 = 2;
      output.thac10 = 1;
    }
    output.attack_matrix_flag = 0;
  }
  // thieves table
  if (classSelected === 4) {
    if (levelSelected === 0) {
      // clog('Choose a class level greater than 0 to continue.');
    } else if (levelSelected < 5) {
      output[`thac-10`] = 26;
      output[`thac-9`] = 25;
      output[`thac-8`] = 24;
      output[`thac-7`] = 23;
      output[`thac-6`] = 22;
      output[`thac-5`] = 21;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 20;
      output.thac0 = 20;
      output.thac1 = 20;
      output.thac2 = 19;
      output.thac3 = 18;
      output.thac4 = 17;
      output.thac5 = 16;
      output.thac6 = 15;
      output.thac7 = 14;
      output.thac8 = 13;
      output.thac9 = 12;
      output.thac10 = 11;
    } else if (levelSelected < 9) {
      output[`thac-10`] = 24;
      output[`thac-9`] = 23;
      output[`thac-8`] = 22;
      output[`thac-7`] = 21;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 19;
      output.thac0 = 19;
      output.thac1 = 18;
      output.thac2 = 17;
      output.thac3 = 16;
      output.thac4 = 15;
      output.thac5 = 14;
      output.thac6 = 13;
      output.thac7 = 12;
      output.thac8 = 11;
      output.thac9 = 10;
      output.thac10 = 9;
    } else if (levelSelected < 13) {
      output[`thac-10`] = 21;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 19;
      output[`thac-2`] = 18;
      output[`thac-1`] = 17;
      output.thac00 = 16;
      output.thac0 = 16;
      output.thac1 = 15;
      output.thac2 = 14;
      output.thac3 = 13;
      output.thac4 = 12;
      output.thac5 = 11;
      output.thac6 = 10;
      output.thac7 = 9;
      output.thac8 = 8;
      output.thac9 = 7;
      output.thac10 = 6;
    } else if (levelSelected < 17) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 19;
      output[`thac-4`] = 18;
      output[`thac-3`] = 17;
      output[`thac-2`] = 16;
      output[`thac-1`] = 15;
      output.thac00 = 14;
      output.thac0 = 14;
      output.thac1 = 13;
      output.thac2 = 12;
      output.thac3 = 11;
      output.thac4 = 10;
      output.thac5 = 9;
      output.thac6 = 8;
      output.thac7 = 7;
      output.thac8 = 6;
      output.thac9 = 5;
      output.thac10 = 4;
    } else if (levelSelected < 21) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 19;
      output[`thac-6`] = 18;
      output[`thac-5`] = 17;
      output[`thac-4`] = 16;
      output[`thac-3`] = 15;
      output[`thac-2`] = 14;
      output[`thac-1`] = 13;
      output.thac00 = 12;
      output.thac0 = 12;
      output.thac1 = 11;
      output.thac2 = 10;
      output.thac3 = 9;
      output.thac4 = 8;
      output.thac5 = 7;
      output.thac6 = 6;
      output.thac7 = 5;
      output.thac8 = 4;
      output.thac9 = 3;
      output.thac10 = 2;
    } else if (levelSelected >= 21) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 19;
      output[`thac-8`] = 18;
      output[`thac-7`] = 17;
      output[`thac-6`] = 16;
      output[`thac-5`] = 15;
      output[`thac-4`] = 14;
      output[`thac-3`] = 13;
      output[`thac-2`] = 12;
      output[`thac-1`] = 11;
      output.thac00 = 10;
      output.thac0 = 10;
      output.thac1 = 9;
      output.thac2 = 8;
      output.thac3 = 7;
      output.thac4 = 6;
      output.thac5 = 5;
      output.thac6 = 4;
      output.thac7 = 3;
      output.thac8 = 2;
      output.thac9 = 1;
      output.thac10 = 0;
    }
    output.attack_matrix_flag = 0;
  }
  // monsters table
  if (classSelected === 5) {
    if (hitdiceSelected === 0) {
      // clog('Need to select HD to continue.');
    } else if (hitdiceSelected === 1) {
      output[`thac-10`] = 26;
      output[`thac-9`] = 25;
      output[`thac-8`] = 24;
      output[`thac-7`] = 23;
      output[`thac-6`] = 22;
      output[`thac-5`] = 21;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 20;
      output.thac0 = 20;
      output.thac1 = 20;
      output.thac2 = 19;
      output.thac3 = 18;
      output.thac4 = 17;
      output.thac5 = 16;
      output.thac6 = 15;
      output.thac7 = 14;
      output.thac8 = 13;
      output.thac9 = 12;
      output.thac10 = 11;
    } else if (hitdiceSelected === 2) {
      output[`thac-10`] = 25;
      output[`thac-9`] = 24;
      output[`thac-8`] = 23;
      output[`thac-7`] = 22;
      output[`thac-6`] = 21;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 20;
      output.thac0 = 20;
      output.thac1 = 19;
      output.thac2 = 18;
      output.thac3 = 17;
      output.thac4 = 16;
      output.thac5 = 15;
      output.thac6 = 14;
      output.thac7 = 13;
      output.thac8 = 12;
      output.thac9 = 11;
      output.thac10 = 10;
    } else if (hitdiceSelected === 3) {
      output[`thac-10`] = 24;
      output[`thac-9`] = 23;
      output[`thac-8`] = 22;
      output[`thac-7`] = 21;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 20;
      output.thac00 = 19;
      output.thac0 = 19;
      output.thac1 = 18;
      output.thac2 = 17;
      output.thac3 = 16;
      output.thac4 = 15;
      output.thac5 = 14;
      output.thac6 = 13;
      output.thac7 = 12;
      output.thac8 = 11;
      output.thac9 = 10;
      output.thac10 = 9;
    } else if (hitdiceSelected === 4) {
      output[`thac-10`] = 23;
      output[`thac-9`] = 22;
      output[`thac-8`] = 21;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 20;
      output[`thac-2`] = 20;
      output[`thac-1`] = 19;
      output.thac00 = 18;
      output.thac0 = 18;
      output.thac1 = 17;
      output.thac2 = 16;
      output.thac3 = 15;
      output.thac4 = 14;
      output.thac5 = 13;
      output.thac6 = 12;
      output.thac7 = 11;
      output.thac8 = 10;
      output.thac9 = 9;
      output.thac10 = 8;
    } else if (hitdiceSelected === 5) {
      output[`thac-10`] = 21;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 20;
      output[`thac-3`] = 19;
      output[`thac-2`] = 18;
      output[`thac-1`] = 17;
      output.thac00 = 16;
      output.thac0 = 16;
      output.thac1 = 15;
      output.thac2 = 14;
      output.thac3 = 13;
      output.thac4 = 12;
      output.thac5 = 11;
      output.thac6 = 10;
      output.thac7 = 9;
      output.thac8 = 8;
      output.thac9 = 7;
      output.thac10 = 6;
    } else if (hitdiceSelected === 6) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 20;
      output[`thac-5`] = 20;
      output[`thac-4`] = 19;
      output[`thac-3`] = 18;
      output[`thac-2`] = 17;
      output[`thac-1`] = 16;
      output.thac00 = 15;
      output.thac0 = 15;
      output.thac1 = 14;
      output.thac2 = 13;
      output.thac3 = 12;
      output.thac4 = 11;
      output.thac5 = 10;
      output.thac6 = 9;
      output.thac7 = 8;
      output.thac8 = 7;
      output.thac9 = 6;
      output.thac10 = 5;
    } else if (hitdiceSelected === 7) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 20;
      output[`thac-6`] = 19;
      output[`thac-5`] = 18;
      output[`thac-4`] = 17;
      output[`thac-3`] = 16;
      output[`thac-2`] = 15;
      output[`thac-1`] = 14;
      output.thac00 = 13;
      output.thac0 = 13;
      output.thac1 = 12;
      output.thac2 = 11;
      output.thac3 = 10;
      output.thac4 = 9;
      output.thac5 = 8;
      output.thac6 = 7;
      output.thac7 = 6;
      output.thac8 = 5;
      output.thac9 = 4;
      output.thac10 = 3;
    } else if (hitdiceSelected === 8) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 20;
      output[`thac-8`] = 20;
      output[`thac-7`] = 19;
      output[`thac-6`] = 18;
      output[`thac-5`] = 17;
      output[`thac-4`] = 16;
      output[`thac-3`] = 15;
      output[`thac-2`] = 14;
      output[`thac-1`] = 13;
      output.thac00 = 12;
      output.thac0 = 12;
      output.thac1 = 11;
      output.thac2 = 10;
      output.thac3 = 9;
      output.thac4 = 8;
      output.thac5 = 7;
      output.thac6 = 6;
      output.thac7 = 5;
      output.thac8 = 4;
      output.thac9 = 3;
      output.thac10 = 2;
    } else if (hitdiceSelected === 9) {
      output[`thac-10`] = 20;
      output[`thac-9`] = 19;
      output[`thac-8`] = 18;
      output[`thac-7`] = 17;
      output[`thac-6`] = 16;
      output[`thac-5`] = 15;
      output[`thac-4`] = 14;
      output[`thac-3`] = 13;
      output[`thac-2`] = 12;
      output[`thac-1`] = 11;
      output.thac00 = 10;
      output.thac0 = 10;
      output.thac1 = 9;
      output.thac2 = 8;
      output.thac3 = 7;
      output.thac4 = 6;
      output.thac5 = 5;
      output.thac6 = 4;
      output.thac7 = 3;
      output.thac8 = 2;
      output.thac9 = 1;
      output.thac10 = 0;
    } else if (hitdiceSelected === 10) {
      output[`thac-10`] = 19;
      output[`thac-9`] = 18;
      output[`thac-8`] = 17;
      output[`thac-7`] = 16;
      output[`thac-6`] = 15;
      output[`thac-5`] = 14;
      output[`thac-4`] = 13;
      output[`thac-3`] = 12;
      output[`thac-2`] = 11;
      output[`thac-1`] = 10;
      output.thac00 = 9;
      output.thac0 = 9;
      output.thac1 = 8;
      output.thac2 = 7;
      output.thac3 = 6;
      output.thac4 = 5;
      output.thac5 = 4;
      output.thac6 = 3;
      output.thac7 = 2;
      output.thac8 = 1;
      output.thac9 = 0;
      output.thac10 = -1;
    } else if (hitdiceSelected === 11) {
      output[`thac-10`] = 18;
      output[`thac-9`] = 17;
      output[`thac-8`] = 16;
      output[`thac-7`] = 15;
      output[`thac-6`] = 14;
      output[`thac-5`] = 13;
      output[`thac-4`] = 12;
      output[`thac-3`] = 11;
      output[`thac-2`] = 10;
      output[`thac-1`] = 9;
      output.thac00 = 8;
      output.thac0 = 8;
      output.thac1 = 7;
      output.thac2 = 6;
      output.thac3 = 5;
      output.thac4 = 4;
      output.thac5 = 3;
      output.thac6 = 2;
      output.thac7 = 1;
      output.thac8 = 0;
      output.thac9 = -1;
      output.thac10 = -2;
    } else if (hitdiceSelected === 12) {
      output[`thac-10`] = 17;
      output[`thac-9`] = 16;
      output[`thac-8`] = 15;
      output[`thac-7`] = 14;
      output[`thac-6`] = 13;
      output[`thac-5`] = 12;
      output[`thac-4`] = 11;
      output[`thac-3`] = 10;
      output[`thac-2`] = 9;
      output[`thac-1`] = 8;
      output.thac00 = 7;
      output.thac0 = 7;
      output.thac1 = 6;
      output.thac2 = 5;
      output.thac3 = 4;
      output.thac4 = 3;
      output.thac5 = 2;
      output.thac6 = 1;
      output.thac7 = 0;
      output.thac8 = -1;
      output.thac9 = -2;
      output.thac10 = -3;
    }
    output.attack_matrix_flag = 0;
  }
  // NO CLASS found when Sync is enabled: Reset table
  if (classSelected === 99) {
    console.error('Error: Class not recognized or class name is empty.');
    output[`thac-10`] = 20;
    output[`thac-9`] = 20;
    output[`thac-8`] = 20;
    output[`thac-7`] = 20;
    output[`thac-6`] = 20;
    output[`thac-5`] = 20;
    output[`thac-4`] = 20;
    output[`thac-3`] = 20;
    output[`thac-2`] = 20;
    output[`thac-1`] = 20;
    output.thac00 = 20;
    output.thac0 = 20;
    output.thac1 = 20;
    output.thac2 = 20;
    output.thac3 = 20;
    output.thac4 = 20;
    output.thac5 = 20;
    output.thac6 = 20;
    output.thac7 = 20;
    output.thac8 = 20;
    output.thac9 = 20;
    output.thac10 = 20;
    output.attack_matrix_flag = 0;
  }
  await setAttrsAsync(output, {silent: true});
  await calcThac0(classSelected);
};

on(
  'change:matrix_class change:matrix_level change:matrix_hitdice change:autofill_matrix change:sync_matrix_class change:toggle_fighter5 change:class_selected change:class change:secondclass change:thirdclass change:level change:level_2 change:level_3',
  async (eventInfo) => {
    await calcHitTable(eventInfo);
  },
);

// flags Attack Matrix with a warning if it hasn't been filled-in
on('sheet:opened change:thac0 change:thac00 change:autofill_matrix change:sync_matrix_level change:sync_matrix_class change:sync_class_selected', async (eventInfo) => {
  const v = await getAttrsAsync(['thac0', 'thac1', 'thac2', 'thac00', 'thac01', 'thac02', 'autofill_matrix']);
  const autocalcFill = int(v.autofill_matrix);
  // if auto-fill is not enabled, exit.
  if (!autocalcFill) return;

  const output = {};
  const thac0 = int(v.thac0);
  const thac1 = int(v.thac1);
  const thac2 = int(v.thac2);
  const thac00 = int(v.thac00);
  const thac01 = int(v.thac01);
  const thac02 = int(v.thac02);
  const toHitIsDefaultValue = thac0 + thac1 + thac2;
  const thac0IsDefaultValue = thac00 + thac01 + thac02;
  // clog(`toHitIsDefaultValue:${toHitIsDefaultValue} thac0IsDefaultValue:${thac0IsDefaultValue}`);
  output.attack_matrix_flag = toHitIsDefaultValue === 60 && thac0IsDefaultValue === 60 ? 1 : 0;
  await setAttrsAsync(output, {silent: true});
});

on('change:thac00', async (eventInfo) => {
  await calcThac0();
});

// Sync Caster class
on(
  'change:sync_caster_class1 change:sync_caster_class2 change:caster_class1_selected change:caster_class2_selected change:class change:secondclass change:thirdclass change:level change:level_2 change:level_3',
  async (eventInfo) => {
    // clog(`Matrix Autofill Δ detected:${eventInfo.sourceAttribute}`);
    const v = await getAttrsAsync([
      'sync_caster_class1',
      'sync_caster_class2',
      'caster_class1_selected',
      'caster_class2_selected',
      'class',
      'secondclass',
      'thirdclass',
      'level',
      'level_2',
      'level_3',
    ]);

    const output = {};
    const syncClass1 = int(v.sync_caster_class1);
    const syncClass2 = int(v.sync_caster_class2);
    const class1Linked = int(v.caster_class1_selected);
    const class2Linked = int(v.caster_class2_selected);
    const class1Name = (v.class || '').trim();
    const class2Name = (v.secondclass || '').trim();
    const class3Name = (v.thirdclass || '').trim();
    const class1Level = int(v.level);
    const class2Level = int(v.level_2);
    const class3Level = int(v.level_3);

    if (syncClass1) {
      if (class1Linked === 1) {
        output.caster_class1_level = class1Level;
        output.caster_class1_name = class1Name;
      }
      if (class1Linked === 2) {
        output.caster_class1_level = class2Level;
        output.caster_class1_name = class2Name;
      }
      if (class1Linked === 3) {
        output.caster_class1_level = class3Level;
        output.caster_class1_name = class3Name;
      }
    }
    if (syncClass2) {
      if (class2Linked === 1) {
        output.caster_class2_level = class1Level;
        output.caster_class2_name = class1Name;
      }
      if (class2Linked === 2) {
        output.caster_class2_level = class2Level;
        output.caster_class2_name = class2Name;
      }
      if (class2Linked === 3) {
        output.caster_class2_level = class2Level;
        output.caster_class2_name = class3Name;
      }
    }
    await setAttrsAsync(output, {silent: true});
    await setSpellsCasterClass();
  },
);

// Auto-fill Abilities
const getValidVariable = (str_value, string_type, lower_bound, higher_bound) => {
  if (str_value < lower_bound) {
    console.log(`WARNING: ${string_type} value is not a number or out of range. [${str_value}]. Defaulting to ${lower_bound}.`);
    return lower_bound;
  }
  if (str_value > higher_bound) {
    console.log(`WARNING: ${string_type} value is out of range. [${str_value}]. Defaulting to ${higher_bound}.`);
    return higher_bound;
  }
  // Keep value between lowerbound and higherbound.
  return Math.min(Math.max(str_value, lower_bound), higher_bound);
};

// Strength Table Entry
class StrengthCheck {
  constructor(meleebonus, dmgbonus, encumbrancebonus, minorstrengthfeat, minorstrengthfeat_locked, majorstrengthfeat) {
    this.meleebonus = meleebonus;
    this.dmgbonus = dmgbonus;
    this.majorstrengthfeat = majorstrengthfeat;
    this.minorstrengthfeat = minorstrengthfeat;
    this.minorstrengthfeat_locked = minorstrengthfeat_locked;
    this.encumbrancebonus = encumbrancebonus;
  }

  getMeleeAttackBonus() {
    return this.meleebonus;
  }

  getMeleeDamageBonus() {
    return this.dmgbonus;
  }

  getMajorStrengthCheck() {
    return this.majorstrengthfeat;
  }

  getMinorStrengthCheck(locked = false) {
    if (!locked) return this.minorstrengthfeat;
    return this.minorstrengthfeat_locked;
  }

  getEncumbranceBonus() {
    return this.encumbrancebonus;
  }
}
class StrengthAdjustmentTable {
  constructor() {
    // MeleeAttackBonus, MeleeDamageBonus, EncumbranceBonus, MinorStrengthCheck, MinorStrengthCheck(locked), MajorStrengthCheck
    this.strength_dict = {
      3: new StrengthCheck(-3, -1, -350, 1, 0, 0),
      4: new StrengthCheck(-2, -1, -250, 1, 0, 0),
      5: new StrengthCheck(-2, -1, -250, 1, 0, 0),
      6: new StrengthCheck(-1, 0, -150, 1, 0, 0),
      7: new StrengthCheck(-1, 0, -150, 1, 0, 0),
      8: new StrengthCheck(0, 0, 0, 2, 0, 1),
      9: new StrengthCheck(0, 0, 0, 2, 0, 1),
      10: new StrengthCheck(0, 0, 0, 2, 0, 2),
      11: new StrengthCheck(0, 0, 0, 2, 0, 2),
      12: new StrengthCheck(0, 0, 100, 2, 0, 4),
      13: new StrengthCheck(0, 0, 100, 2, 0, 4),
      14: new StrengthCheck(0, 0, 200, 2, 0, 7),
      15: new StrengthCheck(0, 0, 200, 2, 0, 7),
      16: new StrengthCheck(0, 1, 350, 3, 0, 10),
      17: new StrengthCheck(1, 1, 500, 3, 0, 13),
      18: {
        None: new StrengthCheck(1, 2, 750, 3, 0, 16),
        '01-50': new StrengthCheck(1, 3, 1000, 3, 0, 20),
        '51-75': new StrengthCheck(2, 3, 1250, 4, 0, 25),
        '76-90': new StrengthCheck(2, 4, 1500, 4, 0, 30),
        '91-99': new StrengthCheck(2, 5, 2000, 4, 1, 35),
        '00': new StrengthCheck(3, 6, 3000, 5, 2, 40),
      },
      19: new StrengthCheck(3, 7, 4500, 7, 3, 50),
      20: new StrengthCheck(3, 8, 5000, 7, 3, 60),
      21: new StrengthCheck(4, 9, 6000, 9, 4, 70),
      22: new StrengthCheck(4, 10, 7500, 11, 4, 80),
      23: new StrengthCheck(5, 11, 9000, 11, 5, 90),
      24: new StrengthCheck(6, 12, 12000, 19, 7, 100),
      25: new StrengthCheck(7, 14, 15000, 23, 9, 100),
    };
  }

  // Grab the correct data row corresponding to Strength
  getEntry(str_value, str_per_value) {
    const str_value_STR = getValidVariable(str_value, 'strength', 3, 25);
    // Get the normal [1-17],[19-25] table entries.
    if (str_value_STR !== 18) return this.strength_dict[str_value_STR];
    // Get the 18 + percentile table entries
    if (str_per_value <= 0) return this.strength_dict[str_value_STR].None;
    if (str_per_value <= 50) return this.strength_dict[str_value_STR]['01-50'];
    if (str_per_value <= 75) return this.strength_dict[str_value_STR]['51-75'];
    if (str_per_value <= 90) return this.strength_dict[str_value_STR]['76-90'];
    if (str_per_value <= 99) return this.strength_dict[str_value_STR]['91-99'];
    return this.strength_dict[str_value_STR]['00'];
  }

  getStrengthValue(type, str_value_STR, str_per_value = 0, lock_flag = false) {
    switch (type) {
      case 'Attack':
        return this.getEntry(str_value_STR, str_per_value).getMeleeAttackBonus();
      case 'Damage':
        return this.getEntry(str_value_STR, str_per_value).getMeleeDamageBonus();
      case 'Major':
        return this.getEntry(str_value_STR, str_per_value).getMajorStrengthCheck();
      case 'Minor':
        return this.getEntry(str_value_STR, str_per_value).getMinorStrengthCheck(lock_flag);
      case 'Encumbrance':
        return this.getEntry(str_value_STR, str_per_value).getEncumbranceBonus();
      default:
        console.log(`WARNING: Invalid Test.`);
        return 'Invalid Test';
    }
  }
}

// Intelligence Table Entry
class IntelligenceEntry {
  constructor(bonuslanguages, knowspell, minspells, maxspells) {
    this.bonuslanguages = bonuslanguages;
    this.knowspell = knowspell;
    this.minspells = minspells;
    this.maxspells = maxspells;
  }

  getBonusLanguages() {
    return this.bonuslanguages;
  }

  getKnowSpell() {
    return this.knowspell;
  }

  getMinSpells() {
    return this.minspells;
  }

  getMaxSpells() {
    return this.maxspells;
  }
}
class IntelligenceAdjustmentTable {
  constructor() {
    // bonuslanguages, knowspell, minspells, maxspells
    this.intelligence_dict = {
      3: new IntelligenceEntry(0, 0, 0, 0),
      4: new IntelligenceEntry(0, 0, 0, 0),
      5: new IntelligenceEntry(0, 0, 0, 0),
      6: new IntelligenceEntry(0, 0, 0, 0),
      7: new IntelligenceEntry(0, 0, 0, 0),
      8: new IntelligenceEntry(1, 0, 0, 0),
      9: new IntelligenceEntry(1, 35, 4, 6),
      10: new IntelligenceEntry(2, 45, 5, 7),
      11: new IntelligenceEntry(2, 45, 5, 7),
      12: new IntelligenceEntry(3, 45, 5, 7),
      13: new IntelligenceEntry(3, 55, 6, 9),
      14: new IntelligenceEntry(4, 55, 6, 9),
      15: new IntelligenceEntry(4, 65, 7, 11),
      16: new IntelligenceEntry(5, 65, 7, 11),
      17: new IntelligenceEntry(6, 75, 8, 14),
      18: new IntelligenceEntry(7, 85, 9, 18),
      19: new IntelligenceEntry(8, 95, 10, 99),
      20: new IntelligenceEntry(9, 96, 11, 99),
      21: new IntelligenceEntry(10, 97, 12, 99),
      22: new IntelligenceEntry(11, 98, 13, 99),
      23: new IntelligenceEntry(12, 99, 14, 99),
      24: new IntelligenceEntry(13, 100, 15, 99),
      25: new IntelligenceEntry(14, 100, 16, 99),
    };
  }
  getEntry(str_value) {
    return this.intelligence_dict[getValidVariable(str_value, 'intelligence', 3, 25)];
  }
}

// Wisdom Table Entry
class WisdomEntry {
  constructor(mentalsavebonus, spellbonus, spellfailure) {
    this.mentalsavebonus = mentalsavebonus;
    this.spellbonus = spellbonus;
    this.spellfailure = spellfailure;
  }

  getMentalSaveBonus() {
    return this.mentalsavebonus;
  }

  getSpellBonus() {
    return this.spellbonus;
  }

  getSpellFailure() {
    return this.spellfailure;
  }
}
class WisdomAdjustmentTable {
  constructor() {
    // mentalsavebonus, spellbonus, spellfailure
    this.wisdom_dict = {
      3: new WisdomEntry('-3', 'None', 20),
      4: new WisdomEntry('-2', 'None', 20),
      5: new WisdomEntry('-1', 'None', 20),
      6: new WisdomEntry('-1', 'None', 20),
      7: new WisdomEntry('-1', 'None', 20),
      8: new WisdomEntry('0', 'None', 20),
      9: new WisdomEntry('0', 'None', 20),
      10: new WisdomEntry('0', 'None', 15),
      11: new WisdomEntry('0', 'None', 10),
      12: new WisdomEntry('0', 'None', 5),
      13: new WisdomEntry('0', '1/0/0/0/0/0/0', 0),
      14: new WisdomEntry('0', '2/0/0/0/0/0/0', 0),
      15: new WisdomEntry('1', '2/1/0/0/0/0/0', 0),
      16: new WisdomEntry('2', '2/2/0/0/0/0/0', 0),
      17: new WisdomEntry('3', '2/2/1/0/0/0/0', 0),
      18: new WisdomEntry('4', '2/2/1/1/0/0/0', 0),
      19: new WisdomEntry('4', '3/2/1/2/0/0/0', 0),
      20: new WisdomEntry('4', '3/3/1/3/0/0/0', 0),
      21: new WisdomEntry('4', '3/3/2/3/1/0/0', 0),
      22: new WisdomEntry('4', '3/3/2/4/2/0/0', 0),
      23: new WisdomEntry('4', '3/3/2/4/4/0/0', 0),
      24: new WisdomEntry('4', '3/3/2/4/4/2/1', 0),
      25: new WisdomEntry('4', '3/3/2/4/4/3/1', 0),
    };
  }

  getEntry(str_value) {
    return this.wisdom_dict[getValidVariable(str_value, 'wisdom', 3, 25)];
  }
}

// Dexterity Class Entry
class DexterityEntry {
  constructor(surprisebonus, rangedbonus, armorbonus) {
    this.surprisebonus = surprisebonus;
    this.rangedbonus = rangedbonus;
    this.armorbonus = armorbonus;
  }

  getSurpriseBonus() {
    return this.surprisebonus;
  }

  getRangedBonus() {
    return this.rangedbonus;
  }

  getArmorBonus() {
    return this.armorbonus;
  }
}
class DexterityAdjustmentTable {
  constructor() {
    // surprisebonus rangedbonus armorbonus
    this.dexterity_dict = {
      3: new DexterityEntry(3, -3, 4),
      4: new DexterityEntry(2, -2, 3),
      5: new DexterityEntry(1, -1, 2),
      6: new DexterityEntry(0, 0, 1),
      7: new DexterityEntry(0, 0, 0),
      8: new DexterityEntry(0, 0, 0),
      9: new DexterityEntry(0, 0, 0),
      10: new DexterityEntry(0, 0, 0),
      11: new DexterityEntry(0, 0, 0),
      12: new DexterityEntry(0, 0, 0),
      13: new DexterityEntry(0, 0, 0),
      14: new DexterityEntry(0, 0, 0),
      15: new DexterityEntry(0, 0, -1),
      16: new DexterityEntry(-1, 1, -2),
      17: new DexterityEntry(-2, 2, -3),
      18: new DexterityEntry(-3, 3, -4),
      19: new DexterityEntry(-3, 3, -4),
      20: new DexterityEntry(-3, 3, -4),
      21: new DexterityEntry(-4, 4, -5),
      22: new DexterityEntry(-4, 4, -5),
      23: new DexterityEntry(-4, 4, -5),
      24: new DexterityEntry(-5, 5, -6),
      25: new DexterityEntry(-5, 5, -6),
    };
  }

  getEntry(str_value) {
    return this.dexterity_dict[getValidVariable(str_value, 'dexterity', 3, 25)];
  }
}

class ConstitutionEntry {
  constructor(hitpointbonus, systemshock, resurrectionsurvival) {
    this.hitpointbonus = hitpointbonus;
    this.systemshock = systemshock;
    this.resurrectionsurvival = resurrectionsurvival;
  }

  getHitpointBonus() {
    return this.hitpointbonus;
  }

  getSystemShock() {
    return this.systemshock;
  }

  getResurrectionSurvival() {
    return this.resurrectionsurvival;
  }
}
class ConstitutionAdjustmentTable {
  constructor() {
    // hitpointbonus systemshock resurrectionsurvival
    this.constitution_dict = {
      3: new ConstitutionEntry('-2', 35, 40),
      4: new ConstitutionEntry('-1', 40, 45),
      5: new ConstitutionEntry('-1', 45, 50),
      6: new ConstitutionEntry('0', 50, 55),
      7: new ConstitutionEntry('0', 55, 60),
      8: new ConstitutionEntry('0', 60, 65),
      9: new ConstitutionEntry('0', 65, 70),
      10: new ConstitutionEntry('0', 70, 75),
      11: new ConstitutionEntry('0', 75, 80),
      12: new ConstitutionEntry('0', 80, 85),
      13: new ConstitutionEntry('0', 85, 90),
      14: new ConstitutionEntry('0', 88, 92),
      15: new ConstitutionEntry('1', 91, 94),
      16: new ConstitutionEntry('2', 95, 96),
      // *cap @ +2 unless fighter type
      // 17 +3*
      // 18 +4*
      17: new ConstitutionEntry('3', 97, 98),
      18: new ConstitutionEntry('4', 99, 100),
      19: new ConstitutionEntry('5', 99, 100),
      20: new ConstitutionEntry('5', 99, 100),
      21: new ConstitutionEntry('6', 99, 100),
      22: new ConstitutionEntry('6', 99, 100),
      23: new ConstitutionEntry('6', 99, 100),
      24: new ConstitutionEntry('7', 99, 100),
      25: new ConstitutionEntry('7', 99, 100),
    };
  }

  getEntry(str_value) {
    return this.constitution_dict[getValidVariable(str_value, 'constitution', 3, 25)];
  }
}
class CharismaEntry {
  constructor(maximumhenchmen, loyaltybonus, reactionbonus, comeliness_cha_adj) {
    this.maximumhenchmen = maximumhenchmen;
    this.loyaltybonus = loyaltybonus;
    this.reactionbonus = reactionbonus;
    this.comeliness = comeliness_cha_adj;
  }

  MaximumHenchmen() {
    return this.maximumhenchmen;
  }

  getLoyaltyBonus() {
    return this.loyaltybonus;
  }

  getReactionBonus() {
    return this.reactionbonus;
  }

  getComeliness() {
    return this.comeliness;
  }
}
class CharismaAdjustmentTable {
  constructor() {
    // maximumhenchmen loyaltybonus reactionbonus comeliness_cha_adj
    this.charisma_dict = {
      3: new CharismaEntry(1, -30, -25, -5),
      4: new CharismaEntry(1, -25, -20, -3),
      5: new CharismaEntry(2, -20, -15, -3),
      6: new CharismaEntry(2, -15, -10, -1),
      7: new CharismaEntry(3, -10, -5, -1),
      8: new CharismaEntry(3, -5, 0, -1),
      9: new CharismaEntry(4, 0, 0, 0),
      10: new CharismaEntry(4, 0, 0, 0),
      11: new CharismaEntry(4, 0, 0, 0),
      12: new CharismaEntry(5, 0, 0, 0),
      13: new CharismaEntry(5, 0, 5, 1),
      14: new CharismaEntry(6, 5, 10, 1),
      15: new CharismaEntry(7, 15, 15, 1),
      16: new CharismaEntry(8, 20, 25, 2),
      17: new CharismaEntry(10, 30, 30, 2),
      18: new CharismaEntry(15, 40, 35, 3),
      19: new CharismaEntry(20, 50, 40, 5),
      20: new CharismaEntry(25, 60, 45, 5),
      21: new CharismaEntry(30, 70, 50, 5),
      22: new CharismaEntry(35, 80, 55, 5),
      23: new CharismaEntry(40, 90, 60, 5),
      24: new CharismaEntry(45, 100, 65, 5),
      25: new CharismaEntry(50, 100, 70, 5),
    };
  }

  getEntry(str_value) {
    return this.charisma_dict[getValidVariable(str_value, 'charisma', 3, 25)];
  }
}

// Thief Skills Dex Entry
class ThiefSkillsDexEntry {
  constructor(pickPockets, openLocks, findRemoveTraps, moveSilently, hideInShadows) {
    this.pickPockets = pickPockets;
    this.openLocks = openLocks;
    this.findRemoveTraps = findRemoveTraps;
    this.moveSilently = moveSilently;
    this.hideInShadows = hideInShadows;
  }
  getPickPockets() {
    return this.pickPockets;
  }
  getOpenLocks() {
    return this.openLocks;
  }
  getFindRemoveTraps() {
    return this.findRemoveTraps;
  }
  getMoveSilently() {
    return this.moveSilently;
  }
  getHideInShadows() {
    return this.hideInShadows;
  }
}
class ThiefSkillsDexAdjustmentTable {
  constructor() {
    // pickPockets, openLocks, findRemoveTraps, moveSilently, hideInShadows
    this.dexterity_dict = {
      8: new ThiefSkillsDexEntry(-15, -10, -10, -20, -10),
      9: new ThiefSkillsDexEntry(-15, -10, -10, -20, -10),
      10: new ThiefSkillsDexEntry(-10, -5, -10, -15, -5),
      11: new ThiefSkillsDexEntry(-5, 0, -5, -10, 0),
      12: new ThiefSkillsDexEntry(0, 0, 0, -5, 0),
      13: new ThiefSkillsDexEntry(0, 0, 0, 0, 0),
      14: new ThiefSkillsDexEntry(0, 0, 0, 0, 0),
      15: new ThiefSkillsDexEntry(0, 0, 0, 0, 0),
      16: new ThiefSkillsDexEntry(0, 5, 0, 0, 0),
      17: new ThiefSkillsDexEntry(5, 10, 0, 5, 5),
      18: new ThiefSkillsDexEntry(10, 15, 5, 10, 10),
      19: new ThiefSkillsDexEntry(15, 20, 10, 12, 12),
      20: new ThiefSkillsDexEntry(20, 25, 15, 15, 15),
      21: new ThiefSkillsDexEntry(25, 30, 20, 18, 18),
      22: new ThiefSkillsDexEntry(30, 35, 25, 20, 20),
      23: new ThiefSkillsDexEntry(35, 40, 30, 23, 23),
      24: new ThiefSkillsDexEntry(40, 45, 35, 25, 25),
      25: new ThiefSkillsDexEntry(45, 50, 40, 30, 30),
    };
  }
  getEntry(str_value) {
    return this.dexterity_dict[getValidVariable(str_value, 'dexterity', 8, 25)];
  }
}

// Thief Skills Racial Entry
class ThiefSkillsRacialEntry {
  constructor(pickPockets, openLocks, findRemoveTraps, moveSilently, hideInShadows, hearNoise, climbWalls, readLanguages) {
    this.pickPockets = pickPockets;
    this.openLocks = openLocks;
    this.findRemoveTraps = findRemoveTraps;
    this.moveSilently = moveSilently;
    this.hideInShadows = hideInShadows;
    this.hearNoise = hearNoise;
    this.climbWalls = climbWalls;
    this.readLanguages = readLanguages;
  }
  getPickPockets() {
    return this.pickPockets;
  }
  getOpenLocks() {
    return this.openLocks;
  }
  getFindRemoveTraps() {
    return this.findRemoveTraps;
  }
  getMoveSilently() {
    return this.moveSilently;
  }
  getHideInShadows() {
    return this.hideInShadows;
  }
  getHearNoise() {
    return this.hearNoise;
  }
  getClimbWalls() {
    return this.climbWalls;
  }
  getReadLanguages() {
    return this.readLanguages;
  }
}
class ThiefSkillsRacialAdjustmentTable {
  // thief_race_selected selector is 0=n/a, 1=Human, 2=Dwarf, 3=Elf, 4=Gnome, 5=Half-elf, 6=Halfling, 7=Half-orc
  constructor() {
    // pickPockets, openLocks, findRemoveTraps, moveSilently, hideInShadows, hearNoise, climbWalls, readLanguages
    this.dexterity_dict = {
      0: new ThiefSkillsRacialEntry(0, 0, 0, 0, 0, 0, 0, 0), // n/a
      1: new ThiefSkillsRacialEntry(0, 0, 0, 0, 0, 0, 0, 0), // human
      2: new ThiefSkillsRacialEntry(0, 10, 15, 0, 0, 0, -10, -5), // dwarf
      3: new ThiefSkillsRacialEntry(5, -5, 0, 5, 10, 5, 0, 0), // elf
      4: new ThiefSkillsRacialEntry(0, 5, 10, 5, 5, 10, -15, 0), // gnome
      5: new ThiefSkillsRacialEntry(10, 0, 0, 0, 5, 0, 0, 0), // half-elf
      6: new ThiefSkillsRacialEntry(5, 5, 5, 10, 15, 5, -15, -5), // halfling
      7: new ThiefSkillsRacialEntry(-5, 5, 5, 0, 0, 5, 5, -10), // half-orc
    };
  }
  getEntry(str_value) {
    return this.dexterity_dict[getValidVariable(str_value, 'thief_race_selected', 0, 7)];
  }
}

// ensure that class related areas are visible
const classView = async () => {
  const output = {};
  const v = await getAttrsAsync(['toggle_spells', 'toggle_thief_skills', 'class', 'secondclass', 'thirdclass']);
  const classes = [v.class, v.secondclass, v.thirdclass];
  if (/druid|cleric|paladin|bard|magic-user|illusionist|magic|mage|wizard/gi.test(classes)) {
    output.toggle_spells = 0;
  }
  if (/thief|assassin|rogue|thief-acrobat|acrobat/gi.test(classes)) {
    output.toggle_thief_skills = 0;
  }
  await setAttrsAsync(output, {silent: true});
};

// Globals for Ability Calcs
const AT_STR = new StrengthAdjustmentTable();
const AT_INT = new IntelligenceAdjustmentTable();
const AT_WIS = new WisdomAdjustmentTable();
const AT_DEX = new DexterityAdjustmentTable();
const AT_CON = new ConstitutionAdjustmentTable();
const AT_CHA = new CharismaAdjustmentTable();
const AT_THIEF_SKILLS_DEX = new ThiefSkillsDexAdjustmentTable();
const AT_THIEF_SKILLS_RACIAL = new ThiefSkillsRacialAdjustmentTable();

// Allows easy modification of variables
const parseValues = (values, stat, type = 'int') => {
  if (type === 'int') return parseInt(values[stat]) || 0;
  if (type === 'float') return parseFloat(values[stat]) || 0;
  if (type === 'str') return values[stat];
  return null;
};

// Ability Row Calculations
const strengthCalcs = async () => {
  const values = await getAttrsAsync(['strength', 'exceptionalstrength']);
  const output = {};
  const stat_str = await parseValues(values, 'strength', 'int');
  let stat_str_per = await parseValues(values, 'exceptionalstrength');
  // Special check for perfect strength
  if ((await parseValues(values, 'exceptionalstrength', 'str')) === '00') stat_str_per = 100;
  output.exceptionalstrength = stat_str_per;
  output.meleebonus = (AT_STR.getStrengthValue('Attack', stat_str, stat_str_per) <= 0 ? '' : '+') + AT_STR.getStrengthValue('Attack', stat_str, stat_str_per);
  output.dmgbonus = (AT_STR.getStrengthValue('Damage', stat_str, stat_str_per) <= 0 ? '' : '+') + AT_STR.getStrengthValue('Damage', stat_str, stat_str_per);
  output.majorstrengthfeat = AT_STR.getStrengthValue('Major', stat_str, stat_str_per);
  output.minorstrengthfeat = AT_STR.getStrengthValue('Minor', stat_str, stat_str_per);
  output.minorstrengthfeat_locked = AT_STR.getStrengthValue('Minor', stat_str, stat_str_per, true);
  output.encumbrancebonus = (AT_STR.getStrengthValue('Encumbrance', stat_str, stat_str_per) <= 0 ? '' : '+') + AT_STR.getStrengthValue('Encumbrance', stat_str, stat_str_per);
  await setAttrsAsync(output);
};

const intelligenceCalcs = async () => {
  const values = await getAttrsAsync(['intelligence', 'bonuslanguages', 'race']);
  const output = {};
  const stat_int = await parseValues(values, 'intelligence', 'int');
  const race_value = await parseValues(values, 'race', 'str');
  let tableBonus = +AT_INT.getEntry(stat_int).getBonusLanguages();
  if (/human/gi.test(race_value)) {
    // bonus language INT table data is given for humans
    output.bonuslanguages = tableBonus;
  } else if (/dwarf/gi.test(race_value) || /gnome/gi.test(race_value) || /orc/gi.test(race_value)) {
    // dwarf, gnome, and half-orc are capped at 2
    output.bonuslanguages = Math.min(tableBonus, 2);
  } else if (/half-elf/gi.test(race_value) || /halfling/gi.test(race_value) || /hobbit/gi.test(race_value)) {
    // half-elf or halfling gain +1 for every point above 16
    if (tableBonus <= 5) {
      tableBonus = 0;
    } else if (tableBonus === 6) {
      tableBonus = 1;
    } else if (tableBonus === 7) {
      tableBonus = 2;
    } else if (tableBonus === 8) {
      tableBonus = 3;
    } else if (tableBonus === 9) {
      tableBonus = 4;
    } else if (tableBonus === 10) {
      tableBonus = 5;
    } else if (tableBonus === 11) {
      tableBonus = 6;
    } else if (tableBonus === 12) {
      tableBonus = 7;
    } else if (tableBonus === 13) {
      tableBonus = 8;
    } else if (tableBonus >= 14) {
      tableBonus = 9;
    }
    output.bonuslanguages = tableBonus;
  } else if (/elf/gi.test(race_value)) {
    // elf +1 for every point above 15
    if (tableBonus <= 4) {
      tableBonus = 0;
    } else if (tableBonus === 5) {
      tableBonus = 1;
    } else if (tableBonus == 6) {
      tableBonus = 2;
    } else if (tableBonus === 7) {
      tableBonus = 3;
    } else if (tableBonus === 8) {
      tableBonus = 4;
    } else if (tableBonus === 9) {
      tableBonus = 5;
    } else if (tableBonus === 10) {
      tableBonus = 6;
    } else if (tableBonus === 11) {
      tableBonus = 7;
    } else if (tableBonus === 12) {
      tableBonus = 8;
    } else if (tableBonus === 13) {
      tableBonus = 9;
    } else if (tableBonus >= 14) {
      tableBonus = 10;
    }
    output.bonuslanguages = tableBonus;
  } else {
    output.bonuslanguages = 0;
  }
  output.knowspell = AT_INT.getEntry(stat_int).getKnowSpell();
  output.minspells = AT_INT.getEntry(stat_int).getMinSpells();
  output.maxspells = AT_INT.getEntry(stat_int).getMaxSpells();
  await setAttrsAsync(output, {silent: true});
};

const wisdomCalcs = async () => {
  const values = await getAttrsAsync(['wisdom']);
  const output = {};
  const stat_wis = await parseValues(values, 'wisdom', 'int');
  output.mentalsavebonus = (AT_WIS.getEntry(stat_wis).getMentalSaveBonus() <= 0 ? '' : '+') + AT_WIS.getEntry(stat_wis).getMentalSaveBonus();
  output.spellbonus = AT_WIS.getEntry(stat_wis).getSpellBonus();
  output.spellfailure = AT_WIS.getEntry(stat_wis).getSpellFailure();
  await setAttrsAsync(output, {silent: true});
};

const dexterityCalcs = async () => {
  const values = await getAttrsAsync(['dexterity']);
  const output = {};
  const stat_dex = await parseValues(values, 'dexterity', 'int');
  const surpriseBon = AT_DEX.getEntry(stat_dex).getSurpriseBonus();
  const surprisebonus_add_sign = (-1 * surpriseBon <= 0 ? '' : '+') + -1 * surpriseBon;
  output.surprisebonus = AT_DEX.getEntry(stat_dex).getSurpriseBonus();
  output.surprisebonus_inverted = surprisebonus_add_sign;
  output.rangedbonus = (AT_DEX.getEntry(stat_dex).getRangedBonus() <= 0 ? '' : '+') + AT_DEX.getEntry(stat_dex).getRangedBonus();
  output.armorbonus = (AT_DEX.getEntry(stat_dex).getArmorBonus() <= 0 ? '' : '+') + AT_DEX.getEntry(stat_dex).getArmorBonus();
  await setAttrsAsync(output);
};

const constitutionCalcs = async () => {
  const values = await getAttrsAsync(['constitution', 'class', 'secondclass', 'thirdclass']);
  const output = {};
  const stat_con = await parseValues(values, 'constitution', 'int');
  // check classes for FRP otherwise cap at HP bonus at +2
  const classes = [values.class, values.secondclass, values.thirdclass];
  if (/fighter/gi.test(classes) || /paladin/gi.test(classes) || /ranger/gi.test(classes)) {
    // clog(`${classes.join(' ')} class. Using expanded HP bonus.`);
    output.hitpointbonus = (AT_CON.getEntry(stat_con).getHitpointBonus() <= 0 ? '' : '+') + AT_CON.getEntry(stat_con).getHitpointBonus();
  } else {
    output.hitpointbonus = (Math.min(AT_CON.getEntry(stat_con).getHitpointBonus(), 2) <= 0 ? '' : '+') + Math.min(AT_CON.getEntry(stat_con).getHitpointBonus(), 2);
  }
  output.systemshock = AT_CON.getEntry(stat_con).getSystemShock();
  output.resurrectionsurvival = AT_CON.getEntry(stat_con).getResurrectionSurvival();
  await setAttrsAsync(output);
};

const charismaCalcs = async () => {
  const values = await getAttrsAsync(['charisma']);
  const output = {};
  const stat_cha = await parseValues(values, 'charisma', 'int');
  output.maximumhenchmen = AT_CHA.getEntry(stat_cha).MaximumHenchmen();
  output.loyaltybonus = (AT_CHA.getEntry(stat_cha).getLoyaltyBonus() <= 0 ? '' : '+') + AT_CHA.getEntry(stat_cha).getLoyaltyBonus();
  output.reactionbonus = (AT_CHA.getEntry(stat_cha).getReactionBonus() <= 0 ? '' : '+') + AT_CHA.getEntry(stat_cha).getReactionBonus();
  output.comeliness_cha_adj = (AT_CHA.getEntry(stat_cha).getComeliness() <= 0 ? '' : '+') + AT_CHA.getEntry(stat_cha).getComeliness();
  await setAttrsAsync(output, {silent: true});
};

const thiefSkillsDexCalcs = async (autofill_thief_dex) => {
  const values = await getAttrsAsync(['dexterity']);
  const output = {};
  //get dexterity value and look up table data
  const stat_dex = await parseValues(values, 'dexterity', 'int');
  const pickPockets = AT_THIEF_SKILLS_DEX.getEntry(stat_dex).getPickPockets();
  const openLocks = AT_THIEF_SKILLS_DEX.getEntry(stat_dex).getOpenLocks();
  const findRemoveTraps = AT_THIEF_SKILLS_DEX.getEntry(stat_dex).getFindRemoveTraps();
  const moveSilently = AT_THIEF_SKILLS_DEX.getEntry(stat_dex).getMoveSilently();
  const hideInShadows = AT_THIEF_SKILLS_DEX.getEntry(stat_dex).getHideInShadows();
  output.pickpockets_ability_mod = autofill_thief_dex === 1 ? pickPockets : 0;
  output.openlocks_ability_mod = autofill_thief_dex === 1 ? openLocks : 0;
  output.findtraps_ability_mod = autofill_thief_dex === 1 ? findRemoveTraps : 0;
  output.movequietly_ability_mod = autofill_thief_dex === 1 ? moveSilently : 0;
  output.hideinshadows_ability_mod = autofill_thief_dex === 1 ? hideInShadows : 0;
  await setAttrsAsync(output);
};

const thiefSkillsRacialCalcs = async (autofill_thief_race) => {
  const values = await getAttrsAsync(['thief_race_selected']);
  const output = {};
  //get racial value from select and look up table data
  const stat_dex = await parseValues(values, 'thief_race_selected', 'int');
  const pickPockets = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getPickPockets();
  const openLocks = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getOpenLocks();
  const findRemoveTraps = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getFindRemoveTraps();
  const moveSilently = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getMoveSilently();
  const hideInShadows = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getHideInShadows();
  const hearNoise = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getHearNoise();
  const climbWalls = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getClimbWalls();
  const readLanguages = AT_THIEF_SKILLS_RACIAL.getEntry(stat_dex).getReadLanguages();

  output.pickpockets_racial_mod = autofill_thief_race === 1 ? pickPockets : 0;
  output.openlocks_racial_mod = autofill_thief_race === 1 ? openLocks : 0;
  output.findtraps_racial_mod = autofill_thief_race === 1 ? findRemoveTraps : 0;
  output.movequietly_racial_mod = autofill_thief_race === 1 ? moveSilently : 0;
  output.hideinshadows_racial_mod = autofill_thief_race === 1 ? hideInShadows : 0;
  output.hearnoise_racial_mod = autofill_thief_race === 1 ? hearNoise : 0;
  output.climbwalls_racial_mod = autofill_thief_race === 1 ? climbWalls : 0;
  output.readlanguages_racial_mod = autofill_thief_race === 1 ? readLanguages : 0;
  await setAttrsAsync(output);
};

// Thief Skills Dex Calculations
on('change:autofill_thief_dex change:dexterity', async (eventInfo) => {
  const v = await getAttrsAsync(['autofill_thief_dex']);
  const autofill_thief_dex = int(v.autofill_thief_dex);
  await thiefSkillsDexCalcs(autofill_thief_dex);
});

// match class name to core class & return # for hit table lookup
const matchRaceName = async (name) => {
  const lowerCaseName = name.trim().toLowerCase();
  if (/human/.test(lowerCaseName)) {
    return 1;
  } else if (/dwarf/.test(lowerCaseName)) {
    return 2;
  } else if (/half-elf/.test(lowerCaseName)) {
    // Check for "half-elf" before "elf"
    return 5;
  } else if (/elf/.test(lowerCaseName)) {
    return 3;
  } else if (/gnome/.test(lowerCaseName)) {
    return 4;
  } else if (/halfling|hobbit/.test(lowerCaseName)) {
    return 6;
  } else if (/half-orc/.test(lowerCaseName)) {
    return 7;
  } else {
    return 0;
  }
};

// Thief Skills Racial Calculations
on('change:race change:autofill_thief_race change:thief_race_selected', async (eventInfo) => {
  const triggerAttr = eventInfo.sourceAttribute;
  const v = await getAttrsAsync(['race', 'autofill_thief_race']);
  const output = {};
  const autofill_thief_race = int(v.autofill_thief_race);
  // check attr_race for a match to the race selector
  const race = (v.race || 'human').trim();
  if (triggerAttr === 'autofill_thief_race' || triggerAttr === 'race') {
    output.thief_race_selected = await matchRaceName(race);
  }
  await setAttrsAsync(output, {silent: true});
  await thiefSkillsRacialCalcs(autofill_thief_race);
});

// Strength Calculations
on('change:strength change:exceptionalstrength', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await strengthCalcs();
});

// Intelligence Calculations
on('change:intelligence change:race', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await intelligenceCalcs();
});

// Wisdom Calculations
on('change:wisdom', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await wisdomCalcs();
});

// Dexterity Calculations
on('change:dexterity', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await dexterityCalcs();
});

// Constitution Calculations and checks for hidden class sections
on('change:constitution change:class change:secondclass change:thirdclass', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await constitutionCalcs();
  await classView();
});

// Charisma Calculations
on('change:charisma change:comeliness', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await charismaCalcs();
});

const portraitUrlCalc = async () => {
  const v = await getAttrsAsync(['character_avatar', 'sheet_image', 'sheet_image_url']);
  const output = {};
  const whichImage = int(v.sheet_image);
  // roll20 urls includes extra meta after the image extension
  const avatarURL = (function getAvatarUrl(url) {
    // check url for common image extension
    const extensions = /(\.png|\.jpg|\.gif)/i;
    const match = url.match(extensions);
    // trim excess after extension
    if (match) {
      return url.slice(0, match.index + match[0].length);
    }
    return url;
  })(v.character_avatar);

  const sheetURL = v.sheet_image_url || avatarURL;
  if (whichImage === 0) {
    output.sheet_image_src = sheetURL;
  }
  if (whichImage === 1) {
    output.sheet_image_src = avatarURL;
  }
  if (whichImage === 2) {
    output.sheet_image_src = '';
  }
  await setAttrsAsync(output, {silent: true});
};

on('change:character_avatar change:sheet_image change:sheet_image_url', async (eventInfo) => {
  // clog(`Δ detected: ${eventInfo.sourceAttribute}`);
  await portraitUrlCalc();
});

// uses CRP to auto-update link with sheet_image_src
on('clicked:postimage', async (eventInfo) => {
  await portraitUrlCalc();
  const roll_string = `?{Display the portrait image?|YES,@{sheet_image_src}|NO,&nbsp;}`;
  await new Promise((resolve) => {
    startRoll(roll_string, (roll) => {
      finishRoll(roll.rollId);
      resolve();
    });
  });
});

// psionic calcs
on('change:psionic_ability_strength_max change:psionic_attack change:psionic_defense', async (eventInfo) => {
  const v = await getAttrsAsync(['psionic_ability_strength_max']);
  const output = {};
  const strengthMax = int(v.psionic_ability_strength_max);
  output.psionic_attack_max = float(strengthMax / 2).toFixed(1);
  output.psionic_defense_max = float(strengthMax / 2).toFixed(1);
  await setAttrsAsync(output, {silent: true});
});

const weaponInUse = async () => {
  const idArray = await getSectionIDsAsync('weapon');
  const output = {};
  // if no rows, exit.
  if (idArray.length === 0) {
    output.weapon_in_use = '';
    output.weapon_in_use_speed = '';
    output.weapon_in_use_misc = '';
    await setAttrsAsync(output, {silent: true});
    return;
  }
  const weaponsInUse = [];
  const fields = idArray.flatMap((id) => [
    `repeating_weapon_${id}_weapon_name`,
    `repeating_weapon_${id}_weapon_use`,
    `repeating_weapon_${id}_weapon_speed`,
    `repeating_weapon_${id}_weapon_misc`,
  ]);
  const v = await getAttrsAsync(fields);
  idArray.forEach((id) => {
    const inUse = int(v[`repeating_weapon_${id}_weapon_use`]);
    // Logic: Only process if the weapon is actually checked 'on'
    if (inUse === 1) {
      const name = v[`repeating_weapon_${id}_weapon_name`] || 'Unknown';
      const rawSpeed = String(v[`repeating_weapon_${id}_weapon_speed`] || '0');
      const speedMatch = rawSpeed.match(/\d+/);
      const speed = speedMatch ? int(speedMatch[0]) : 0;
      const misc = v[`repeating_weapon_${id}_weapon_misc`] || '';
      // clog(`Processing ID:${id} - Name:${name}, Speed:${speed}`);
      weaponsInUse.push({id, name, inUse, speed, misc});
    }
  });
  if (weaponsInUse.length > 0) {
    // Sort by speed ascending and take the first one (lowest speed)
    weaponsInUse.sort((a, b) => a.speed - b.speed);
    const lowest = weaponsInUse[0];
    output.weapon_in_use = lowest.name;
    output.weapon_in_use_speed = lowest.speed;
    output.weapon_in_use_misc = lowest.misc;
  } else {
    output.weapon_in_use = '';
    output.weapon_in_use_speed = '';
    output.weapon_in_use_misc = '';
  }
  await setAttrsAsync(output, {silent: true});
};

on(
  'change:repeating_weapon:weapon_name change:repeating_weapon:weapon_use change:repeating_weapon:weapon_speed change:repeating_weapon:weapon_misc remove:repeating_weapon',
  async (eventInfo) => {
    // clog(eventInfo.sourceAttribute);
    await weaponInUse();
  },
);

// async version of getSectionIDsOrdered
const getSectionIDsOrderedAsync = async (sectionName) => {
  const idArray = await getSectionIDsAsync(sectionName);
  const v = await getAttrsAsync([`_reporder_repeating_${sectionName}`]);
  const reporderStr = v[`_reporder_repeating_${sectionName}`] || '';
  const reporderArray = reporderStr ? reporderStr.split(',') : [];
  // Ensure we are only using IDs that actually exist in the current idArray
  const validReporder = reporderArray.filter((id) => idArray.includes(id.toLowerCase()));
  const ids = [...new Set([...validReporder, ...idArray])];
  return ids;
};

// sort repeating rows
on('clicked:spell-sort-alphabetical clicked:spell-sort-level', async (eventInfo) => {
  const buttonClicked = eventInfo.triggerName.replace('clicked:', '');
  // clog(`Δ detected: Sorting Spells ${buttonClicked}`);
  const v = await getAttrsAsync(['spells_sheet_busy']);
  // Exit if already sorting
  if (int(v.spells_sheet_busy) === 1) return;
  // flag as busy on sheet
  await setAttrsAsync({spells_sheet_busy: 1});

  try {
    const sectionName = 'spells';
    // needed to grab current/previous order
    const ids = await getSectionIDsOrderedAsync(sectionName);
    const idArray = await getSectionIDsAsync(sectionName);
    if (idArray.length > 0) {
      // grab attrs used for sorting
      const fields = idArray.flatMap((id) => [`repeating_spells_${id}_spell_caster_class`, `repeating_spells_${id}_spell_level`, `repeating_spells_${id}_spell_name`]);
      const v = await getAttrsAsync(fields);
      const output = {};
      const spells = idArray.map((id) => ({
        id,
        casterClass: v[`repeating_spells_${id}_spell_caster_class`] || 0,
        level: v[`repeating_spells_${id}_spell_level`], // can be '?'
        name: (v[`repeating_spells_${id}_spell_name`] || '').trim(),
      }));

      const getLevelValue = (level) => {
        if (level === '?') return -1;
        return level || 0;
      };

      // sort logic
      if (buttonClicked === 'spell-sort-alphabetical') {
        // sort by spell name A-Z
        spells.sort((a, b) => {
          return a.name.localeCompare(b.name, undefined, {sensitivity: 'base'});
        });
      } else if (buttonClicked === 'spell-sort-level') {
        // sort by Caster Class, then level 0-9, then by spell name A-Z
        spells.sort((a, b) => {
          const aLevel = getLevelValue(a.level);
          const bLevel = getLevelValue(b.level);
          return (
            a.casterClass - b.casterClass ||
            aLevel - bLevel || // Sort using the new values
            a.name.localeCompare(b.name, undefined, {sensitivity: 'base'})
          );
        });
      }

      // new sort order
      const order = spells.map((s) => `${s.id}`);
      setSectionOrder('spells', order);

      // give sheet time to render rows
      if (order.length > 35) {
        await sleep(100);
      } else {
        await sleep(20);
      }

      // ensure the ids being saved are unique (no case mismatches)
      const uniquePreviousIds = [...new Set(ids.map((id) => id.toLowerCase()))];
      // save previous order/state for 'Undo'
      output.spells_previous_order_array = uniquePreviousIds.join(',');

      await setAttrsAsync(output, {silent: true});
      // clog(`Sort complete. Previous order saved.`);
      // console.log(spells);
    }
  } catch (error) {
    console.error('Error: Sort failed.', error);
  } finally {
    await setAttrsAsync({spells_sheet_busy: 0});
    // clog(`Sheet busy flag cleared.`);
  }
});

on('clicked:spell-sort-undo', async (eventInfo) => {
  // clog(`Δ detected: Undo last Sort`);
  const v = await getAttrsAsync(['spells_sheet_busy']);
  // Exit if already sorting
  if (int(v.spells_sheet_busy) === 1) return;
  // flag as busy on sheet
  await setAttrsAsync({spells_sheet_busy: 1});

  try {
    const sectionName = 'spells';
    const [v, currentIDs] = await Promise.all([getAttrsAsync(['spells_previous_order_array']), getSectionIDsAsync(sectionName)]);
    const savedOrderStr = v.spells_previous_order_array || '';
    // no 'Undo', bait out.
    if (!savedOrderStr) {
      // clog('No undo history found.');
    } else {
      const currentSet = new Set(currentIDs.map((id) => id.toLowerCase()));
      // Filter and ensure uniqueness again just in case
      const validOrder = [
        ...new Set(
          savedOrderStr
            .split(',')
            .map((id) => id.toLowerCase())
            .filter((id) => currentSet.has(id)),
        ),
      ];
      // clog(`Restoring order for ${validOrder.length} rows.`);
      setSectionOrder(sectionName, validOrder);
      // Done. Clearing Undo.
      await setAttrsAsync({spells_previous_order_array: ''}, {silent: true});
    }
  } catch (error) {
    console.error('Error: Undo failed', error);
  } finally {
    await setAttrsAsync({spells_sheet_busy: 0});
    // clog(`Undo process finished. Sheet unlocked.`);
  }
});

on('clicked:equipment-sort-alphabetical clicked:equipment-sort-location', async (eventInfo) => {
  const buttonClicked = eventInfo.triggerName.replace('clicked:', '');
  // clog(`Δ detected: Sorting Equipment ${buttonClicked}`);
  const v = await getAttrsAsync(['equipment_sheet_busy']);
  // Exit if already sorting
  if (int(v.equipment_sheet_busy) === 1) return;
  // flag as busy on sheet
  await setAttrsAsync({equipment_sheet_busy: 1});

  try {
    const sectionName = 'equipment';
    // needed to grab current/previous order
    const ids = await getSectionIDsOrderedAsync(sectionName);
    const idArray = await getSectionIDsAsync(sectionName);
    if (idArray.length > 0) {
      // grab attrs used for sorting
      const fields = idArray.flatMap((id) => [`repeating_equipment_${id}_equipment_item`, `repeating_equipment_${id}_equipment_location`]);
      const v = await getAttrsAsync(fields);
      const output = {};
      const equipment = idArray.map((id) => ({
        id,
        name: (v[`repeating_equipment_${id}_equipment_item`] || '').trim(),
        location: (v[`repeating_equipment_${id}_equipment_location`] || '').trim(),
      }));

      // sort logic
      if (buttonClicked === 'equipment-sort-alphabetical') {
        // sort by equipment name A-Z
        equipment.sort((a, b) => {
          return a.name.localeCompare(b.name, undefined, {sensitivity: 'base'});
        });
      } else if (buttonClicked === 'equipment-sort-location') {
        // location first
        equipment.sort((a, b) => {
          const locationComparison = a.location.localeCompare(b.location, undefined, {sensitivity: 'base'});
          // If locations are different (non-zero result), return the location comparison
          if (locationComparison !== 0) {
            return locationComparison;
          }
          // If locations are the same (locationComparison is 0), then compare by equipment name
          return a.name.localeCompare(b.name, undefined, {sensitivity: 'base'});
        });
      }

      // new sort order
      const order = equipment.map((s) => s.id);
      setSectionOrder(sectionName, order);

      // give sheet time to render rows
      if (order.length > 35) {
        await sleep(100);
      } else {
        await sleep(20);
      }
      // ensure the ids being saved are unique (no case mismatches)
      const uniquePreviousIds = [...new Set(ids.map((id) => id.toLowerCase()))];
      // save previous order/state for 'Undo'
      output.equipment_previous_order_array = uniquePreviousIds.join(',');

      await setAttrsAsync(output, {silent: true});
      // clog(`Sort complete. Previous order saved.`);
      // console.log(equipment);
    }
  } catch (error) {
    console.error('Error: Sort failed.', error);
  } finally {
    await setAttrsAsync({equipment_sheet_busy: 0});
    // clog(`Sheet busy flag cleared.`);
  }
});

on('clicked:equipment-sort-undo', async (eventInfo) => {
  // clog(`Δ detected: Undo last Sort`);
  const v = await getAttrsAsync(['equipment_sheet_busy']);
  // Exit if already sorting
  if (int(v.equipment_sheet_busy) === 1) return;
  // flag as busy on sheet
  await setAttrsAsync({equipment_sheet_busy: 1});

  try {
    const sectionName = 'equipment';
    const [v, currentIDs] = await Promise.all([getAttrsAsync(['equipment_previous_order_array']), getSectionIDsAsync(sectionName)]);
    const savedOrderStr = v.equipment_previous_order_array || '';
    // no 'Undo', exit.
    if (!savedOrderStr) {
      // clog('No undo history found.');
    } else {
      const currentSet = new Set(currentIDs.map((id) => id.toLowerCase()));
      // Filter and ensure uniqueness again just in case
      const validOrder = [
        ...new Set(
          savedOrderStr
            .split(',')
            .map((id) => id.toLowerCase())
            .filter((id) => currentSet.has(id)),
        ),
      ];
      // clog(`Restoring order for ${validOrder.length} rows.`);
      setSectionOrder(sectionName, validOrder);
      // Done. Clearing Undo.
      await setAttrsAsync({equipment_previous_order_array: ''}, {silent: true});
    }
  } catch (error) {
    console.error('Error: Undo failed.', error);
  } finally {
    await setAttrsAsync({equipment_sheet_busy: 0});
    // clog(`Undo process finished. Sheet unlocked.`);
  }
});

// CRP
// non-repeating buttons
const buttonSet = [];

// enables drag/drop of action buttons by syncing with a normal button
on('sheet:opened change:character_name', async (eventInfo) => {
  // console.log(`Syncing Action buttons for macrobar.`);
  const idArrayWeapons = await getSectionIDsAsync('repeating_weapon');
  const idArrayEquipment = await getSectionIDsAsync('repeating_equipment');
  const idArrayAbility = await getSectionIDsAsync('repeating_ability');
  let output = {};
  const v = await getAttrsAsync(['character_name']);
  // process non-repeating buttons
  output = buttonSet.reduce((all, one) => {
    return {...all, [one]: `%{${v.character_name}|${one}-button}`};
  }, {});
  // process each repeating sections buttons
  idArrayWeapons.forEach((id) => {
    // repeating buttons
    const repeatingButtonSet = ['weapon_attack_roll', 'weapon_attack_npc_roll'];
    const attribute_values = repeatingButtonSet.reduce((all, one) => {
      // added .replaceAll step for action buttons
      return {...all, [`repeating_weapon_${id}_${one}`]: `%{${v.character_name}|repeating_weapon_${id}_${one.replaceAll('_', '-')}-button}`};
    }, {});
    output = {...output, ...attribute_values};
  });
  idArrayEquipment.forEach((id) => {
    // repeating buttons
    const repeatingButtonSet = ['equipment_roll'];
    const attribute_values = repeatingButtonSet.reduce((all, one) => {
      // added .replaceAll step for action buttons
      return {...all, [`repeating_equipment_${id}_${one}`]: `%{${v.character_name}|repeating_equipment_${id}_${one.replaceAll('_', '-')}-button}`};
    }, {});
    output = {...output, ...attribute_values};
  });
  idArrayAbility.forEach((id) => {
    // repeating buttons
    const repeatingButtonSet = ['ability_roll', 'ability_npc_roll'];
    const attribute_values = repeatingButtonSet.reduce((all, one) => {
      // added .replaceAll step for action buttons
      return {...all, [`repeating_ability_${id}_${one}`]: `%{${v.character_name}|repeating_ability_${id}_${one.replaceAll('_', '-')}-button}`};
    }, {});
    output = {...output, ...attribute_values};
  });
  await setAttrsAsync(output, {silent: true});
});

on(
  'clicked:repeating_weapon:weapon-attack-roll-button clicked:repeating_weapon:weapon-attack-npc-roll-button clicked:repeating_equipment:equipment-roll-button clicked:repeating_ability:ability-roll-button clicked:repeating_ability:ability-npc-roll-button',
  async (eventInfo) => {
    const id = eventInfo.sourceAttribute.split('_')[2].toLowerCase();
    // console.log(`${eventInfo.triggerName} id:${id}`);
    const fields = [
      'toggle_to_hit_table',
      'best_ac_hit_method',
      'hide_best_ac_hit',
      'thac0',
      'thac00',
      'thac1',
      `repeating_weapon_${id}_weapon_whisper_to_hit`,
      `repeating_weapon_${id}_weapon_tracking`,
      `repeating_weapon_${id}_weapon_attack_type`, // 1 || 3 is ranged
      `repeating_weapon_${id}_weapon_ammo`,
      `repeating_weapon_${id}_weapon_ammo_max`,
      `repeating_equipment_${id}_equipment_tracking`,
      `repeating_equipment_${id}_equipment_current`,
      `repeating_equipment_${id}_equipment_current_max`,
      `repeating_equipment_${id}_equipment_quantity`,
      `repeating_equipment_${id}_equipment_quantity_max`,
      `repeating_ability_${id}_ability_tracking`,
      `repeating_ability_${id}_ability_current`,
      `repeating_ability_${id}_ability_current_max`,
    ];
    const v = await getAttrsAsync(fields);
    const output = {};
    // repeating CRP rolls
    const repeatingRolls = {
      [`repeating_weapon_${id}_weapon-attack-roll-button`]: `@{whisper_pc} @{repeating_weapon_${id}_weapon_macro_text}`,
      [`repeating_weapon_${id}_weapon-attack-npc-roll-button`]: `@{whisper_npc} @{repeating_weapon_${id}_weapon_macro_text} @{repeating_weapon_${id}_weapon_damage_chat_menu_npc}`,
      [`repeating_equipment_${id}_equipment-roll-button`]: `@{repeating_equipment_${id}_equipment_macro_text}`,
      [`repeating_ability_${id}_ability-roll-button`]: `@{whisper_pc} @{repeating_ability_${id}_ability_macro_text}`,
      [`repeating_ability_${id}_ability-npc-roll-button`]: `@{whisper_npc} @{repeating_ability_${id}_ability_macro_text}`,
    };
    const toHitTableDefault =
      '/ss gm &{template:attacks-table} {{color=@{color_option}}} {{ToHitAC-10=[[ @{thac-10} ]]}} {{ToHitAC-9=[[ @{thac-9} ]]}} {{ToHitAC-8=[[ @{thac-8} ]]}} {{ToHitAC-7=[[ @{thac-7} ]]}} {{ToHitAC-6=[[ @{thac-6} ]]}} {{ToHitAC-5=[[ @{thac-5} ]]}} {{ToHitAC-4=[[ @{thac-4} ]]}} {{ToHitAC-3=[[ @{thac-3} ]]}} {{ToHitAC-2=[[ @{thac-2} ]]}} {{ToHitAC-1=[[ @{thac-1} ]]}} {{ToHitAC0=[[ @{thac0} ]]}} {{ToHitAC1=[[ @{thac1} ]]}} {{ToHitAC2=[[ @{thac2} ]]}} {{ToHitAC3=[[ @{thac3} ]]}} {{ToHitAC4=[[ @{thac4} ]]}} {{ToHitAC5=[[ @{thac5} ]]}} {{ToHitAC6=[[ @{thac6} ]]}} {{ToHitAC7=[[ @{thac7} ]]}} {{ToHitAC8=[[ @{thac8} ]]}} {{ToHitAC9=[[ @{thac9} ]]}} {{ToHitAC10=[[ @{thac10} ]] }}';
    // Which button was pressed?
    const trigger = eventInfo.triggerName.replace('clicked:', '');
    const roll_string = repeatingRolls[trigger];
    if (!roll_string) {
      console.error(`Roll string undefined for trigger: ${trigger}`);
      return;
    }

    if (trigger.includes('weapon-attack-roll-button') || trigger.includes('weapon-attack-npc-roll-button')) {
      const useTHAC0 = int(v.toggle_to_hit_table);
      // check and adjust for non-Fighters (magic-user, illusionist, thief, assassin)
      // range20 creeps above AC:0, so you need to shift to THAC1 to match to-hit tables
      const THAC1is20 = int(v.thac1) === 20 ? 1 : 0;
      const THAC0 = useTHAC0 ? int(v.thac00) : int(v.thac0) + THAC1is20;
      const toHitTable = v[`repeating_weapon_${id}_weapon_whisper_to_hit`] || toHitTableDefault;
      const hideBestAC = int(v.hide_best_ac_hit);
      const weaponTracking = int(v[`repeating_weapon_${id}_weapon_tracking`]);
      const attackType = int(v[`repeating_weapon_${id}_weapon_attack_type`]);
      const isRanged = attackType === 1 || attackType === 3;
      const ammoValid = await numbersOnly(v[`repeating_weapon_${id}_weapon_ammo`]);
      const ammoMaxValid = await numbersOnly(v[`repeating_weapon_${id}_weapon_ammo_max`]);
      const ammo = ammoValid ? int(v[`repeating_weapon_${id}_weapon_ammo`]) : v[`repeating_weapon_${id}_weapon_ammo`];
      const ammoMax = ammoMaxValid ? int(v[`repeating_weapon_${id}_weapon_ammo_max`]) : v[`repeating_weapon_${id}_weapon_ammo_max`];
      const currentAmmo = isRanged && weaponTracking === 1 && ammoValid && ammo >= 0 ? ammo - 1 : ammo; // allow negative for roll template
      // console.log(`ammoValid:${ammoValid} ammoMaxValid:${ammoMaxValid} weaponTracking:${weaponTracking} isRanged:${isRanged} currentAmmo:${currentAmmo}`);
      // Native async startRoll
      const roll = await startRoll(roll_string);
      // console.log(roll);
      const d20 = int(roll.results.attack1.dice[0]);
      const totalRoll = int(roll.results.attack1.result);
      const bestAcHitMethod = int(v.best_ac_hit_method) || 0;
      let bestAC = 0;
      // Hit Tables use repeating 20's
      if (!useTHAC0) {
        // Option 0: RAW (total adjusted roll)
        if (bestAcHitMethod === 0) {
          if (totalRoll < 20) {
            bestAC = THAC0 - totalRoll;
          } else if (totalRoll <= 25) {
            bestAC = THAC0 - 25;
          } else {
            bestAC = THAC0 - totalRoll - 5;
          }
        }
        // Option 1: Nat20 Always Hits (Any AC)
        else if (bestAcHitMethod === 1) {
          if (d20 === 20) {
            bestAC = '≤-10'; // Auto-hit bypass
          } else if (totalRoll < 20) {
            bestAC = THAC0 - totalRoll;
          } else if (totalRoll <= 25) {
            bestAC = THAC0 - 25;
          } else {
            bestAC = THAC0 - totalRoll - 5;
          }
        }
        // Option 2: DMG p82 Official Clarification
        else if (bestAcHitMethod === 2) {
          if (d20 === 20) {
            if (totalRoll < 20) {
              bestAC = THAC0 - 25; // Penalties frozen on plateau
            } else {
              bestAC = THAC0 - totalRoll - 5; // unfreezes bonuses for target numbers 21+
            }
          } else {
            if (totalRoll < 20) {
              bestAC = THAC0 - totalRoll;
            } else {
              bestAC = THAC0 - 25; // totalRoll >= 20 reaches but cannot extend past plateau without a Nat 20
            }
          }
        } else {
          // bestAcHitMethod value not recognized use RAW
          if (totalRoll < 20) {
            bestAC = THAC0 - totalRoll;
          } else if (totalRoll <= 25) {
            bestAC = THAC0 - 25;
          } else {
            bestAC = THAC0 - totalRoll - 5;
          }
        }
      } else {
        // THAC0 DO NOT use repeating 20's
        // Option 0: RAW (total adjusted roll)
        if (bestAcHitMethod === 0) {
          bestAC = THAC0 - totalRoll;
        }
        // Option 1: Nat20 Always Hits (Any AC)
        else if (bestAcHitMethod === 1) {
          if (d20 === 20) {
            bestAC = '≤-10'; // Auto-hit bypass
          } else {
            bestAC = THAC0 - totalRoll;
          }
        }
        // Option 2: DMG p82 Official Clarification
        // doesn't apply to THAC0
        else {
          // bestAcHitMethod value not recognized use RAW
          bestAC = THAC0 - totalRoll;
        }
      }

      finishRoll(roll.rollId, {
        //'name of key': 'computed value'
        // hides "hits AC" in roll based on sheet settings
        bestAChit: hideBestAC ? 99 : bestAC >= 10 ? '≥10' : bestAC,
        ammoTracking: isRanged ? weaponTracking : 99,
        ammo: currentAmmo,
        ammoMax: ammoMax,
      });
      // hidden attr for macros and/or API access
      output.best_ac_hit = bestAC;
      // Ammo tracking
      output[`repeating_weapon_${id}_weapon_ammo`] = ammoValid ? Math.max(0, currentAmmo) : currentAmmo; // prevents setting a negative value
      output[`repeating_weapon_${id}_weapon_ammo_max`] = ammoMax;
      await setAttrsAsync(output, {silent: true});

      // Post to-Hit table
      const roll2 = await startRoll(toHitTable);
      // console.log(roll2);
      finishRoll(roll2.rollId);
    } else if (trigger.includes('equipment-roll-button')) {
      const equipmentTracking = int(v[`repeating_equipment_${id}_equipment_tracking`]); // 0:none, 1:uses, 2:quantity
      const usesValid = await numbersOnly(v[`repeating_equipment_${id}_equipment_current`]);
      const usesMaxValid = await numbersOnly(v[`repeating_equipment_${id}_equipment_current_max`]);
      const quantityValid = await numbersOnly(v[`repeating_equipment_${id}_equipment_quantity`]);
      const quantityMaxValid = await numbersOnly(v[`repeating_equipment_${id}_equipment_quantity_max`]);
      const uses = usesValid ? int(v[`repeating_equipment_${id}_equipment_current`]) : v[`repeating_equipment_${id}_equipment_current`];
      const usesMax = usesMaxValid ? int(v[`repeating_equipment_${id}_equipment_current_max`]) : v[`repeating_equipment_${id}_equipment_current_max`];
      const currentUses = equipmentTracking === 1 && usesValid && uses >= 0 ? uses - 1 : uses; // allow negative for roll template
      const quantity = quantityValid ? float(v[`repeating_equipment_${id}_equipment_quantity`]) : v[`repeating_equipment_${id}_equipment_quantity`];
      const quantityMax = quantityMaxValid ? float(v[`repeating_equipment_${id}_equipment_quantity_max`]) : v[`repeating_equipment_${id}_equipment_quantity_max`];
      const currentQuantity = equipmentTracking === 2 && quantityValid && quantity >= 0 ? quantity - 1 : quantity; // allow negative for roll template
      const roll = await startRoll(roll_string);
      // console.log(roll);
      if (equipmentTracking === 0) {
        // console.log(`Equipment NONE Equipment and/or Row Not Tracked`);
        finishRoll(roll.rollId, {
          //'name of key': 'computed value'
          uses: uses,
          usesMax: usesMax,
          quantity: quantity,
          quantityMax: quantityMax,
          usesTracking: 0,
          quantityTracking: 0,
        });
      } else if (equipmentTracking === 1) {
        // console.log(`Equipment USES quantityValid:${quantityValid} quantityMaxValid:${quantityMaxValid} equipmentTracking:${equipmentTracking} current:${uses}`);
        finishRoll(roll.rollId, {
          //'name of key': 'computed value'
          uses: currentUses, // allow negative for roll template
          usesMax: usesMax,
          quantity: quantity,
          quantityMax: quantityMax,
          usesTracking: 1,
          quantityTracking: 0, // show raw
        });
        output[`repeating_equipment_${id}_equipment_current`] = usesValid ? Math.max(0, currentUses) : currentUses; // prevents setting a negative value
        output[`repeating_equipment_${id}_equipment_current_max`] = usesMax;
        await setAttrsAsync(output, {silent: true});
      } else if (equipmentTracking === 2) {
        // console.log(`Equipment QUANTITY usesValid:${usesValid} usesMaxValid:${usesMaxValid} equipmentTracking:${equipmentTracking} quantity:${quantity}`);
        finishRoll(roll.rollId, {
          uses: uses,
          usesMax: usesMax,
          quantity: currentQuantity, // allow negative for roll template
          quantityMax: quantityMax,
          usesTracking: 0,
          quantityTracking: 1,
        });
        output[`repeating_equipment_${id}_equipment_quantity`] = quantityValid ? Math.max(0, currentQuantity) : currentQuantity; // prevents setting a negative value
        output[`repeating_equipment_${id}_equipment_quantity_max`] = quantityMax;
        await setAttrsAsync(output, {silent: true});
        await sumEquipmentWeight();
      } else {
        // equipmentTracking value not recognized use None
        finishRoll(roll.rollId, {
          //'name of key': 'computed value'
          uses: uses,
          usesMax: usesMax,
          quantity: quantity,
          quantityMax: quantityMax,
          usesTracking: 0,
          quantityTracking: 0,
        });
      }
    } else if (trigger.includes('ability-roll-button') || trigger.includes('ability-npc-roll-button')) {
      const abilityTracking = int(v[`repeating_ability_${id}_ability_tracking`]);
      const usesValid = await numbersOnly(v[`repeating_ability_${id}_ability_current`]);
      const usesMaxValid = await numbersOnly(v[`repeating_ability_${id}_ability_current_max`]);
      const uses = usesValid ? int(v[`repeating_ability_${id}_ability_current`]) : v[`repeating_ability_${id}_ability_current`];
      const usesMax = usesMaxValid ? int(v[`repeating_ability_${id}_ability_current_max`]) : v[`repeating_ability_${id}_ability_current_max`];
      const currentUses = abilityTracking === 1 && usesValid && uses >= 0 ? uses - 1 : uses; // allow negative for roll template
      console.log(`Ability USES abilityTracking:${abilityTracking} current:${uses}`);
      const roll = await startRoll(roll_string);
      // console.log(roll);
      finishRoll(roll.rollId, {
        uses: currentUses,
        usesMax: usesMax,
        usesTracking: abilityTracking,
      });

      if (abilityTracking === 1) {
        output[`repeating_ability_${id}_ability_current`] = usesValid ? Math.max(0, currentUses) : currentUses; // prevents setting a negative value
        await setAttrsAsync(output, {silent: true});
      }
    } else {
      // NORMAL ROLL NO SPECIAL HANDLING NEEDED
      // console.log(`Normal roll - No special handling`);
      const roll = await startRoll(roll_string);
      // console.log(roll);
      finishRoll(roll.rollId);
    }
  },
);

// apply .readonly-span class directly input
const toggleReadonlyClass = async (attr) => {
  const v = await getAttrsAsync([`${attr}`]);
  const isReadonly = int(v[`${attr}`]);
  const classFromAttr = attr.replaceAll('_', '-');
  if (isReadonly) {
    $20(`.${classFromAttr}`).addClass('readonly-span');
  } else {
    $20(`.${classFromAttr}`).removeClass('readonly-span');
  }
};

on('sheet:opened change:sync_hp_flag', async (eventInfo) => {
  const attr = 'sync_hp_flag';
  await toggleReadonlyClass(attr);
});

on('sheet:opened change:sync_ac_flag', async (eventInfo) => {
  const attr = 'sync_ac_flag';
  await toggleReadonlyClass(attr);
});

// Handles sheet mode (PC/Monster)
// Sets class (.show-pc, .show-monster, or .show-settings)
on('sheet:opened change:toggle_npc change:is_npc', async (eventInfo) => {
  const v = await getAttrsAsync(['toggle_npc', 'is_npc']);
  const isMonster = int(v.is_npc) === 1;
  let primaryTab = int(v.toggle_npc);
  // sync active/current tab
  if (eventInfo?.sourceAttribute === 'is_npc') {
    primaryTab = isMonster ? 1 : 0;
    await setAttrsAsync({toggle_npc: primaryTab}, {silent: true});
  }
  // Determine current .wrapper class
  let currentClass = '';
  // currentClass = primaryTab === 99 ? 'show-settings' : isMonster && primaryTab === 1 ? 'show-monster' : 'show-pc';
  if (isMonster) {
    if (primaryTab === 0) {
      currentClass = 'show-pc';
    } else if (primaryTab === 1) {
      currentClass = 'show-monster';
    } else if (primaryTab === 99) {
      currentClass = 'show-settings';
    }
  } else {
    if (primaryTab !== 99) {
      currentClass = 'show-pc';
    } else {
      currentClass = 'show-settings';
    }
  }
  // remove all classes, then set the current class
  $20('.wrapper').removeClass('show-pc show-monster show-settings').addClass(currentClass);
});
