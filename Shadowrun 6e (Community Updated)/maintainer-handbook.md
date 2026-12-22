# Shadowrun 6e (Community Updated) — Maintainer handbook

Technical reference for the F517 implementation. Start here if you have only
this public folder. You do not need the original maintainer, a development
repository or a particular campaign. Search for symbols, not line numbers:
the HTML contains long generated lines.

## 1. Take over from the public files

1. Fork or branch from the current public revision. Record the commit and the
   version in [sheet.json](sheet.json). Keep an untouched copy of all six files.
   Check recent public issues and changes before modifying saved fields.
2. [sheet.html](sheet.html) is the actual sheet fragment, roll templates and
   JavaScript worker. [sheet.css](sheet.css) controls layout and visibility.
   [translation.json](translation.json) supplies labels and messages.
   These three files are usable as-is. The original assembly tools and tests
   are not included. **You can maintain these files directly**; there is no
   compilation step required to load them into Roll20.
3. The selector metadata and [preview.jpg](preview.jpg) are repository assets.
   This handbook is documentation, not a worker or a chat command. Do not
   paste any of those three files into the custom sheet editor.
4. Establish the unmodified behavior in a separate test game with Custom sheet
   access. Save all three runtime inputs together; reload and check the sheet
   version. Create synthetic characters. For conversion, duplicate a backed-up,
   previously unopened character with permission. Do not debug by changing a
   live campaign's template or by sharing someone's export.
5. Make a single change on your branch, repeat the same steps, then save,
   reopen and compare both the UI and saved values. Preserve UTF-8 and LF.
   Avoid reformatting the entire HTML or renaming generated identifiers.

If you later introduce a build system, make it possible to reproduce the
published files and preserve hand edits. Never regenerate over a newer public
fix without reconciling it.

## 2. Check the folder offline

With Node.js 24, run `node` from this folder and paste the following block.
It reads local files and parses the worker **without executing it**. A failed
assertion names the first broken assumption. Exit the console with `.exit`.

```js
{
  const fs = require('node:fs'), assert = require('node:assert/strict');
  const read = name => fs.readFileSync(name, 'utf8');
  const meta = JSON.parse(read('sheet.json'));
  assert.equal(meta.html, 'sheet.html');
  assert.equal(meta.css, 'sheet.css');
  assert.equal(meta.preview, 'preview.jpg');
  assert.ok(fs.statSync(meta.preview).size > 0, 'empty preview');
  const html = read(meta.html), css = read(meta.css);
  assert.ok(css.trim(), 'empty CSS');
  const tr = JSON.parse(read('translation.json'));
  const workers = [...html.matchAll(/<script type="text\/worker">([\s\S]*?)<\/script>/g)];
  assert.equal(workers.length, 1, 'expected one sheet worker');
  new (require('node:vm').Script)(workers[0][1]);
  const markup = html.replace(workers[0][0], '').replace(/<!--[\s\S]*?-->/g, '');
  const keys = new Set([...markup.matchAll(/\bdata-i18n(?:-[\w-]+)?\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]));
  assert.ok(keys.size, 'no static translation keys found');
  for (const k of keys) assert.ok(typeof tr[k] === 'string' && tr[k].trim(), k);
  for (const f of ['sheet.json', meta.html, meta.css, 'translation.json'])
    assert.ok(!read(f).includes('\r'), 'expected LF: ' + f);
  console.log('Worker syntax and static translations OK:', keys.size, 'keys');
}
```

This does not exercise the Roll20 sanitizer, prompts, callbacks, permissions,
dynamic messages, styles or calculations. Use the live checks below too.

## 3. Trace a button to its result

Find the visible wording in translation.json, then search the key in sheet.html.
For a generated name or repeating button, inspect its neighboring fieldset
and action name. Search the worker after `<script type="text/worker">`.
For example, search for `freshnpcmatrixaction`, then the clicked event,
`freshNPCMatrixPlan`, and the training query. Some handlers build event
names from arrays. A roll button or a card link can call another button;
trace the actual binding, not just the visible caption.

| Symptom | Where to start |
|---|---|
| Missing control | Compare markup with the selected sheet type, CSS visibility, view, permissions and actual width. |
| Wrong summary but correct dice | Trace change subscriptions, fields read, calculation and summary write. Does reopening repair it? |
| Both values wrong | Trace the plan and each signed contribution, changing one input at a time. |
| Prompt opens but nothing follows | Check cancellation, option parsing, stale inputs, sheet-type guards and the target's worker initialization. |
| Right result, wrong balance | Identify the resource owner and look for a repeated callback or stale write. Don't spend again to debug. |

### Data and event rules

- `attr_body_base` corresponds to the worker key `body_base`. In
  `repeating_skills_-Qa_rating`, the section is skills, ID is -Qa, field is
  rating. Use getSectionIDs and freshRecordIdentity. Roll20 may change the
  case of an event ID. Don't lowercase saved keys or guess between ambiguous
  matches. Never recreate a deleted row from a stale callback.
- Base, manual Mod, old Effects, calculated contributions, displayed total and
  spendable resources are separate. Preserve original spelling, blank versus
  zero, IDs and order. Changing a summary should not rewrite a player's input.
- Follow freshRequestCalculation → freshRunCalculation. Reads are asynchronous.
  Recheck the revision, current inputs and row membership before writing.
  A silent setAttrs suppresses change events; trace the explicit refreshes.
  Skip unchanged writes. Check that another open character cannot inherit
  cached values. See [Roll20 sheet workers](https://help.roll20.net/hc/en-us/articles/360037773513-Sheet-Worker-Scripts).
- For a new visible string, follow the existing translation binding. Check
  dynamic worker strings and template fields separately. A key that exists
  can still describe the wrong action.

### Dispatch by type

Look at sheet_type first. For PCs also check flag_special. These are search
anchors in the public worker, not external modules.

| Character | Entry points | Verify |
|---|---|---|
| PC including AI | freshRequestCalculation, freshPersonaPlan, freshAIRefresh | AI shares PC controls but uses its own ratings and Matrix track. |
| Vehicle | freshVehicleAdoptionPlan, freshVehicleDefensePlan | Keep autonomous and operator inputs separate; apply wounds and universal adjustments once. |
| Grunt | freshGruntAdoptionPlan, freshGruntSharedPlan | Check classification, learned training and group adjustments separately. |
| Spirit | freshSpiritProfilePlan, freshSpiritCalculatedPlan | Distinguish retained inputs, extra modifiers and calculated pools. |
| Sprite | freshSpriteAdoptionPlan, freshSpriteSharedSkillPlan, freshNPCMatrixPlan | Check Level-derived values and named training. |
| Host | freshICAdoptPlan, freshHostDefensePlan | Cancel or change an IC row mid-prompt and check that stale results cannot write. |
| GM Helper | freshHelperSelectedPlan | Tracking a Vehicle is different from loading it as a Host. Preserve prior tracking values. |

For selected-token tests, select a linked token the tester controls. Open
the target sheet once in that session if necessary, close it, then use the
actual chat button. A direct sheet roll does not verify token routing.

## 4. Rolls, Edge and card identity

For shared hit tests follow freshDoRoll, freshRollFlowPrepare, the submitted
dice expression and the matching roll template. Not all rolls take this route.
Initiative sums are not hit tests. Record the initial values, choices and card.

- Six ordinary dice, Mod −1, Edge rating 3 and two additional Wild Dice should
  give eight ordinary dice plus two Wild Dice. Current Edge isn't the rating.
- freshEdgeCost suggests a cost; it does not deduct anything. A base of 4
  with adjustment −1 suggests 3. Submitting 2 from a balance of 5 should leave
  3. Check the owner in freshRollFlowPay, including fresh_vehicle_edge versus
  edge_hex. A duplicate callback must not spend twice. Cancelling the options
  prompt must not submit the test or spend Edge.
- freshBindPostLinks and freshPostFromCard connect buttons to a specific
  receipt and target. Make rolls A and B; use A's button after B. An expired
  receipt must not silently reroll B. Opponent rerolls take Wild successes
  first: exchanging three hits for one reduces the total by two. The original
  roller does not pay the opponent's cost.

## 5. Effects, adoption and interrupted imports

**During play:** freshRefreshEffects schedules aggregation. An invalid active
source retains the entire last valid set of bonuses. Confirm the warning on
a roll, correct or disable the source, then verify recalculation and warning
removal. Don't reset manual fields, spend resources or install a partial sum.

**Old-sheet adoption:** compare a fresh copy before and after preview,
cancellation, confirmation and reopen. An already adopted copy cannot test
first conversion. Inspect freshCombinedPlan for eligible non-AI PCs. With
a clear saved Effects baseline and complete approved sources, manual +4 and
active +2 do not match: preserve +4. Two active +2 contributions can replace
a matching +4 on confirmed conversion. A nonzero legacy Effects baseline
requires review. Inactive sources contributed nothing at conversion. Do not
erase the receipt to force another pass. Check the type-specific adoption
plans separately.

**JSON import:** inspect freshImportSnapshot and freshRunImportTransaction.
Check the preview and scope first. AI imports use shared collections only:
retain AI classification, attributes, persona and damage. The transaction
marks its start, verifies where configured, removes planned rows, writes
and completes. A failure can leave a partial result. Stop edits, preserve
the input privately and compare both old and new rows with a verified copy.
Confirm no client is importing before acknowledging a reviewed interruption.
Acknowledging does not resume cleanup or restore data. Never clear an unknown
marker by hand. Retry only on a fresh duplicate.

## 6. Three reproducible regression checks

**Stale Spirit summary.** In Spirit attacks, use a linked Close Combat skill
of 6, Agility 11, manual attack +1, universal −1, three damage, normal pain
tolerance and no group bonus. Learn Blades as a specialization. Disable
other roll options. Compare the collapsed row and the submitted dice after
each change, without reopening: None 16 → Blades 18 → Ignore Wounds 19 →
restore wounds 18 → None 16. If only the summary is stale, inspect
freshSpiritCalculatedFields and freshSpiritCalculatedRefresh before changing
the roll. Preserve saved pool, ratings, modifiers, damage and learned training.

**Last Essence cost removed.** Use a mundane PC with blank base, manual +0.2,
hole 0.3, one installed cost 0.8 and no other costs. Expect 5.1. Remove the
last row on a duplicate: expect 5.9. Repeat with a device cost of 0.5:
5.4, then 5.9 after clearing it. Check freshEssenceRequest for an early return
before freshEssencePlan. With manual and hole cleared, blank base means 6;
an explicit 0 stays 0. Powering off an implant is not removal.

**Punctuation in a Sprite prompt.** On a Sprite with a Matrix Perception
pool of 10 before training, use Electronics specialization “Computer, Hardware”
and expertise “Sensors, Signals & Processing”. Expect three intact options
including None, producing 10, 12 or 13 dice. Encode labels with freshQueryLabel
when constructing the query, not in saved data. Validate the returned index;
missing is not zero. Cancel: no test roll, no changed inputs. Reopen and check
both names, manual modifiers and the next roll.

## 7. Release and recovery

- Test on disposable copies, without live character exports in commits or
  issue reports. Verify new and populated rows, cancel, repeat, change an
  input during a prompt, close and reopen. Check narrow and normal widths,
  light and dark themes, aligned controls, long labels and reachable editors.
  Verify player behavior as a player. Restore settings and remove only your
  test copies. Record what was actually tested and any remaining uncertainty.
- Compare against the branch point with Git. Review all changes and line
  endings. Keep metadata, displayed version and translations consistent.
  If the preview changes, use a reviewed capture free of private data.
  Submit only this sheet folder. Follow the current
  [Roll20 contribution instructions](https://github.com/Roll20/roll20-character-sheets)
  and include reproduction steps, expected versus actual results, verification
  and compatibility notes. Use the update process for an existing listing.
- If a regression ships, pause further deployment. Identify the last good
  public commit, preserve the failing revision and isolate the offending
  change with git log and git diff. Test a forward fix or reviewed revert on
  a branch, including compatibility with already-written fields. Don't
  rewrite public history. For a custom game, restore a matching set of all
  three runtime files only with the owner's approval. Verify after reload.
- **Code rollback does not restore character data.** Preserve current records
  and the verified pre-change backup. Compare affected fields and repeating
  IDs, protect legitimate intervening edits, and restore affected values on
  a copy first. Verify totals, resources and reopen behavior before the owner
  approves recovery. If no reliable backup exists, document uncertainty;
  do not guess lost values or replay a conversion.

When handing off, leave the public revision, changes, known limitations and
reproduction steps in the public project without personal data. Keep this
handbook aligned with the published worker so the next maintainer can start
with this folder alone.
