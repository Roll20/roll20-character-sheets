# Mythras Sheet Tests

These tests run the sheet worker from the built `Mythras.min.html` in plain Node, outside Roll20. They need Node and nothing else.

```
node Mythras/tests/import.test.js
```

To also compare every MEG fixture with an older build of the sheet, set `MYTHRAS_BASELINE_REF` to any git ref:

```
MYTHRAS_BASELINE_REF=master node Mythras/tests/import.test.js
```

Each comparison fails if the import result differs in anything except Classic Fantasy magic: Channel/Piety, Arcane/Divine Magic traditions and spells, and spells moved out of Sorcery or Folk Magic. It is meant for checking against a build from before those changes.

## How it works
`roll20_harness.js` loads the sheet worker and stubs the Roll20 API: `on`, `getAttrs`, `setAttrs`, `getSectionIDs`, `generateRowID`, `removeRepeatingRow` and `getTranslationByKey`, with translations read from `translation.json`. Attribute defaults come from the sheet HTML, including the defaults for repeating sections. Every `setAttrs` change is passed on to the sheet's `change:*` handlers, as Roll20 does.

Each test opens a fresh sheet (`sheet:opened`), selects a setting, pastes JSON into `import_json_data` and clicks Import. A test fails on any of these:
- a non-empty `import_errors`;
- an exception in any handler;
- `setAttrs` writing `undefined`, `NaN` or an object;
- a missing translation key.

The harness does not render the sheet, run rolls or roll templates, or reproduce Roll20's asynchronous timing. Test changes in Roll20 as well.

## What `import.test.js` covers
- **Classic Fantasy magic:** the `arcane_magic_spells` and `divine_magic_spells` lists. This covers tradition and skill links, spell types, links and advanced traits, `cult_rank`, missing skills, empty or malformed lists, the default setting, multi-character JSON, and editing the sheet after import.
- **How MEG Classic Fantasy templates record magic:**
  - traditions created from the skill pairs alone;
  - `sorcery_spells` moved to Arcane Magic and `folk_spells` moved to Divine Magic, and left alone when the Sorcery or Folk Magic skills are present;
  - Piety skills that name the deity;
  - merging an explicit list with moved spells without duplicates.
- **Channel and Piety:** Channel imports as INT+CHA and Piety as a CHA+POW professional skill, not a passion.
- **Missing `cult_rank`:** imports with no `cult_rank` succeed for every magic tradition.
- **MEG fixtures:** every file in `fixtures/meg/` imports cleanly, with the traditions its skills call for and every Classic Fantasy spell linked to its tradition.

## Fixtures
`fixtures/meg/` holds real exports from the [Mythras Encounter Generator](https://mythras.skoll.xyz/), downloaded with `generate_enemies_json/?id=<id>&amount=1`. The file name is the template id. Names, notes, features and cults have been removed so that no book text is copied, and deity names in skills are replaced with generic ones. Stats, skills, hit locations, attacks, spells and spirits are kept. The set covers:
- folk magic, animism, theism and sorcery;
- Classic Fantasy clerics with Channel and Piety, including `Piety (deity)` names and Divine spells under `folk_spells` (9388);
- Classic Fantasy mages with Arcane Casting and Arcane Knowledge, including Arcane spells under `sorcery_spells` (8728).
