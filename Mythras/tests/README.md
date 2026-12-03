# Mythras Sheet Tests

These tests run the sheet worker from the built `Mythras.min.html` in plain Node, outside Roll20. They need Node and nothing else.

```
node Mythras/tests/import.test.js
```

To also compare every MEG fixture with an older build of the sheet, set `MYTHRAS_BASELINE_REF` to any git ref:

```
MYTHRAS_BASELINE_REF=master node Mythras/tests/import.test.js
```

Each comparison fails if the import result differs in anything except Channel and Piety, so it is meant for checking against a build from before the Channel/Piety change.

## How it works
`roll20_harness.js` loads the sheet worker and stubs the Roll20 API: `on`, `getAttrs`, `setAttrs`, `getSectionIDs`, `generateRowID`, `removeRepeatingRow` and `getTranslationByKey`, with translations read from `translation.json`. Attribute defaults come from the sheet HTML, including the defaults for repeating sections. Every `setAttrs` change is passed on to the sheet's `change:*` handlers, as Roll20 does.

Each test opens a fresh sheet (`sheet:opened`), selects a setting, pastes JSON into `import_json_data` and clicks Import. A test fails on any of these:
- a non-empty `import_errors`;
- an exception in any handler;
- `setAttrs` writing `undefined`, `NaN` or an object;
- a missing translation key.

The harness does not render the sheet, run rolls or roll templates, or reproduce Roll20's asynchronous timing. Test changes in Roll20 as well.

## What `import.test.js` covers
- **Classic Fantasy magic:** the `arcane_magic_spells` and `divine_magic_spells` lists. This covers tradition and skill links, spell types and links, `cult_rank`, missing skills, empty or malformed lists, the default setting, multi-character JSON, and editing the sheet after import.
- **Channel and Piety:** Channel imports as INT+CHA and Piety as a CHA+POW professional skill, not a passion.
- **Missing `cult_rank`:** imports with no `cult_rank` succeed for every magic tradition.
- **MEG fixtures:** every file in `fixtures/meg/` imports cleanly, with the traditions its skills call for.

## Fixtures
`fixtures/meg/` holds real exports from the [Mythras Encounter Generator](https://mythras.skoll.xyz/), downloaded with `generate_enemies_json/?id=<id>&amount=1`. The file name is the template id. Names, notes, features and cults have been removed so that no book text is copied, while stats, skills, hit locations, attacks, spells and spirits are kept. The set covers folk magic, animism, theism, sorcery, Classic Fantasy clerics with Channel and Piety, and a Classic Fantasy mage with Arcane Casting and Arcane Knowledge.
