# 2026-12-22

- Remove the bulk of the old and incorrect RMUPRofessions.
- Fix a display bug for skills not showing where 0 came from.
- List of levelup skills is now viewable.
- Training packages link to the TP in the compendium.
- Talents link to the talent in the compendium.
- Fix the Cancel button when adding a talent.
- Spells:
  - Spell list SCR and spell casting use the Realm Stat directly.
    Casting was missing the Realm Stat.
  - Base SCR on the spells tab now shows only the SCR modifiers.
  - Sheet version 25: remove old 'Realm Stat' entries from SCR modifiers.
    Use SCR modifiers only for other bonuses.
- Charactermancer:
  - Pick base lists based on BaseList selection, not name.
  - Allow override of 6 lists for professions.
  - Fix moving between base list page with profession changes.
  - BaseLists can set how many lists to pick (eg "Chaotic(2),Aspect(1)" for the
    Wilder).  Aspect is one Arcane Aspect list, picked from a dropdown.
- Compendium (Separate upload):
  - Fix professions to be compatible with Arcane,
  - Fix Delusionary and the formatting for a few talents.
  - Fix fighting style ability display.

# 2026-12-17

- Skills:
  - Specialisations with their own stat (eg Unarmed: Strikes) now include it,
    and update when it changes.
- Sheet upgrades no longer re-run every time a sheet is opened.
- Remove unused upgrade functions
- Fix version ranges for old versions (< 12)

# 2026-12-10

- Test Support:
  - Handle multiple getCompendiumData calls
  - Handle more Charactermancer calls
- Training Packages:
  - Fix test dependencies
  - Cache TP lookups
  - Add a Clear TP Cache button
  - TP list updates and re-sorts as you buy skill ranks
  - Show grants and talent prerequisites for each TP
  - Can "purchase" 2 TPs
    - Can purchase without all the requirements ("Requirements not met")
    - Choose the grant, and if the TP grants items
  - Show purchased TPs on the level up review
  - Level up applies the TP bonus rank to the granted skill or specialisation
  - TPs saved on the stats tab
  - Roll bonus items for TPs that grant items; shown in chat and the journal
  - Fix the first bonus item not showing in the TP list
- Level up:
  - Fix talent names not showing for talents bought at level up
  - Fix new specialisations bought at level up having no name
  - Fix level up sometimes finishing before the stat gain roll was applied

# 2026-12-08

- Remove unused cultures file
- Add tests for costs.
- Remove duplicate prints in the output of some tests
- Handle negative monies as borrowing
- Remove old udpateDodge
- Remove old (never completed) grid of DBs
- Fix for secondary critical
- Fix calls for rmuError, change to rmuerror.  Add tests to catch it in future.
- Steam Criticals are now 'E'
- Fix for multiple bleeds from a F+ criticals.

# 2026-12-07

- Re-enable parry support for melee attacks
- Remove a whole host of old code
- Make negative shield skill _not_ penalize your DB
  - Add test
- Handle a wacky case were someone with the same bonus for running & flying
    won't get their flying bonus if they move between them
  - Add test too
- Add support for Caps in BonusAdder
- Fix to update mental Endurance
- DB:
  - Cap for passives
  - Add stun and grapple penalties
  - Adrenal Defense optional rules
- Status
  - Fix strict mode error
  - Don't let endurance take fatigue positive
  - Fix message for increased and reduced fatigue penalties
  - HP Penalties agressively updated
  - Fix for some corrupt injuries
  - Full rest actually fully rests
  - Fatigue heals automatically with any rest
- Inventory test dependancies
- Power development: Watch `co` not `sd`.
- Don't apply profession bonuses for `open` lists to `openother`
- Fix stun text: It's _75_ not _77_.
- Skills
  - Fixes for dynamic skills not updating 
  - Fix for skillrefresh override
  - Make sure skills trigger on the right events

# 2026-12-03

- Add pretty icons for the three DBs (melee, missile & area)
- Re-enable DB Mod (manual DB field)
  - Now supports multiple formats:
    - 8 -> melee, missile & area
    - 8,2 -> melee 8, missile 2, and area 0
    - 12,1,9 -> melee 12, missile 1, and area 9
    - can also use / instead of ,
- Targeted:
  - Remove some sources of fragility in target update code
  - Kill a potential race condition
- Tracker
  - Fetch the new DB
- Delete some old DB code

# 2026-11-26

- Some RR fixes:
  - Don't check for Own Realm on Physical & Fear.
  - Log less.
  - Handle missing stats for arcane better.
  - Fix bug with empty realm calculation.
- Skills
  - Remove the stupid zero minimum field that was not used.
  - Spells are true, not 'true'.
  - Skill results is robuster.
  - Fix some typos in skill results.
- Fix height and weight showing wrong info.
- Typos on the front page.
- BMR: Correctly round quickness bonus.
- Fix implicit global for derived.
- Fix for saving level up data.
- Test: Add support for removing repeating rows.
- Journal:
  - Fix for bad entries (negative & words).
  - Simplify date handling.
- Attacks:
  - Handle `W` critical code correctly (and generate it).
  - Inventory/Attacks fix for melee/ranged attacks.
  - Don't try and listen on NULL targets.
  - Fetch the correct armor fields from remote targets.
  - Fix critical codes to clamp at 9, not letting 10 slip though.
  - Message about needing _2_ AP for spells, not 1.
  - Better error handling for critical rolls.
- Inventory
  - Fix old value when changing type to something invalid.
  - Persist type when moving items between sections.
  - Correctly support 1/10th of a lb in inventory weights
  - Handle bad weights a bit better too.
  - Try not to trash hidden fields in items.
  - Don't reset item count on edit.
  - Don't barf on weird character weights (negative etc).
  - Handle bad `systemdata`.
  - Don't update twice on deleted data.
- Add Qu*2, for people who want Qu _partially_ broken.


# 2026-11-21

- Fix some typos: Xbow no XBox, remove space in picklock
- DB Update:
    - Now calculate DB vs melee, missile, and area independently.
    - Add movement mode and defense mode selectors
    - Add selector if shield is active
    - Add a dice button to roll shield from the page
- Fix some dependencies
- Use strict on skills.
- Updates for spells
- Fix for Endurance
- FrontPage update no longer tries to update DB (old path).
- Show all a targets DBs.
- Handle creatures with critical reduction IV
- Can now create 'area' attacks
- Pull crit reduction when creating NPCs from PCs
- Force crit reduction for everyone
- Force change of movement mode on creation.
- Attempt at auto update for characters


# 2026-11-03?

- Add a new onCheckAuto to reduce duplicate code and properties.
- Tests for above.
- Save events in the tests so you can change events in tests.

# 2026-11-02

- Spells:
  - Fix for spell list ranks after level up.
  - Fix for spell lists when ranks updates.
  - Fix for spell lists on scr and stat changes.
  - Fix spell mastery on updates.
  - Add common buttons/refresh for all spells helpers.
  - Implement the `refreshspells` and `refreshspellranks` buttons.
  - In spell list info; show the scr_info and spellmastery_info
  - Show general SCR bonus
  - Tests for SCR/Spellmastery updates
- Kill the reset workers function.
- Reorg settings tab,
- Refresh button for stats/realms.
- Bonus Adder now understands PBonus and Rank bonuses.

# 2026-10-28

- Fix for levelup when it's not a specialised skill
- Test-support `getAttrs`/`setAttrs` does not set nil fields.

# 2026-10-27

- Fix tracker to fetch characters again.
- Remove rmuGetAttrs/rmuSetAttrs.
- Fix the manual skillrefresh.
- Fix for leveling up without any talents.
- Remove a lot of debug messages.
- BonusAdder is a bit more robust in the case of bad additions.

# 2026-10-22a

- Add `attr_fix` to work around an issue in Roll20 characters.

# 2026-10-22

- Add Arcane spell failure
- Rearrange non-async code from rmuasync (moved to support)
- Fix test dependencies to be more explicit
- Spells:
  - Fetch trickery & grace when casting spells
  - Fix for total not being defined (again, rare error)
  - Add a basic test for spell casting.
  - More strictness in the spells page.
- Fix attacks with strict

# 2026-10-20

- Add Arcane average option to the options in game
- Stats
  - Add a "Realm Stat" on the character sheet.  Like Will it's a phantom
    stat, but having it clear is useful for Hybrids and Arcane users
  - Kill the stat cache.  Now stuff pulls directly
  - Stats automatically update from dependencies.
  - Add a stat refresh button
- Inventory Add Type (the toggle for the of item to add).  Fix handler so it toggles correctly.
- Test Harness
   - Handle multiple watchers on the same event.
   - Trigger handlers when an attribute is changed.
   - Handle triggering repeating section events.
   - Handle repeating sections.
   - Handle custom roll parsing.
- Add standard suffixes for things like misc or bonus.  Avoid typos.
- Skills update from dependencies.
- Make PP Dev a special skill
- Remove rmuSafe - seems like a failed idea.  Test better is the right solution.
- Handle having pp multipliers with no PP
- Handle invalid stats in skill updates
- Grace & Trickery handled specifically for spell updates
   - No longer rebuild everything for these.
- Add new version of updateSkills & updateCategories
   - Add test that every category updates.
- RRs
  - Can edit RRs miscbonus on sheet
  - Show hybrid "realms" RRs
  - RR & RR test now JS strict
  - Updated dynamically
  - Fix bug with hybrids
  - Complete tests of nearly all realms
  - Add refresh button
- Fix Mental Focus and Endurance functions
- Fix a couple of (rare?) bugs in async
- Fix for rare bug in injuries (race condition)
- Fix for rare bug in tracker (race condition)
- Fix for rare bug in talents (race condition)
- Show refresh counter for stats/skills
- Removed used hack to get messages
- Fix some race conditions in Edit.
- Streamline version update process.
- Fix build for RR changes.
- Fix Training Packages needing a "Summoning" skill.
- Levelup
  - Fix a case were level could be shown as undefinied
  - Remove pending on level/xp change.
  - Use Roll20 dice roller to roll stat gains
  - Report stat gains to chat (uses /whisper)
  - Fix clear uses to not use a global.
  - Show spent DP on the levelup summary page.
  - Stat gains now counts organic + purchased stat gains.
- Spell Mastery shown in info popup

# 2026-09-29

- Fix for options on the sheet


# 2026-09-17

- Add {Acid|Mana|Void} {Ball|Bolt} to weapon attacks.
    Probably not helpful unless you own Arcane
- Add bone & other as item materials

# 2026-08-??

Fix RR Popup @snowdragon

# 2026-08-21
Fix an issue causing creature DB to be trashed.  Simple fix while I rewrite all
the DBs.



# 2026-08-03

Post GenCon updates.

- Updates to some of the options.  
- Another attempt to hide initiative tracker on PC sheets

# 2026-07-28

The pre-Gencon release.  Been a while with other things.  

- Add a button to hide the initiative tracker on PC sheets
- Partial secret support
- Add basic fighting style support
- Fix TP tests

# 2026-06-16

- Add edit notes to the creature sheet
- Fix burrow / tunnel
- Crawl pace is shown for the currant AP/phase

# 2026-06-11

- Add ability to edit initiative modifiers.

# 2026-06-09

- Fix issue with profession bonuses not saving correctly
    for newer professions.  Report an error if not found. (@aerius9432)
- Fix for specialized skills not having a mod popup. (@snowdragon)
- Fix magicAL ritual not working correctly in creation for some professions
  - Handles both correct and bad case
  - Got rid of a later check that did not work either.
  - Fix Seer & Astrologer costs for rituals
- Create: Kill an async for setting some initial properties.
- Create: Fix for many stat options (3 or more).
- Handle stride of 0 for races.

# 2026-06-04

- New spell loading system:
  - All pure Roll20 calls: Doesn't use the the RMU Async
  - Faster, lots, non-blocking
  - Use the save state structure instead of something unique
  - Handles Aspects from Arcane
- Arcane:
   - Aspects now display all fancy like.
   - Arcane users select aspects during creation
- Remove a spurious print
- Add more 'use strict';
    - Fix a spurious global write of prefix, nameid
    - Fix a lot of bad for loops that wrote to globals
- Make spell update fully async.
    - Should be faster
    - Removes some async/pending errors/warnings
- Training Package have purchase button (unlinked)
    - Toggles on/off based on completion
    - Fix some Training Package skill names

# 2026-06-02

- Spacer for popups in skills
- Header for Combat styles
- Unhide some skills:

# 2026-05-27

- Reset drop data after a drop.
- Alt XP

# 2026-05-26

- Update of build process to handle a new version of VNU.
- Expertise can now be special for a skill (instead of just true false).
   - Power development is now special.
- Add option for average realm stats.
- Signature Style edit box.
- Tracker:
  - Slightly improved error handling.
  - New combat button re-enabled.
  - Deleted old 'next init' which was 100% useless and wrong.
  - Attacks work for creatures.

# 2026-05-05

- Injury string fix missing ')'
- Training Packages:
  - Add 'grants' dropdown

# 2026-04-21

- Bugfix: When raising to average stat; set potential correctly (@snowdragon)
- Round weights of manually added items to 1/10 of a unit, not the whole unit (@snowdragon)
- Training Packages
  - Sheet can now validate all known Training Packages
  - Handle bad Training Packages
  - Sort Training Packages by %/fulfilled/name
  - Change button to "Show Progress".
  - Show description and toggle
- (Character Companion):
  - Data for all skills and Training Packages imported
  - Show human readable descriptions

# 2026-04-13

- Custom Cultures
- Directed Spell -> Directed Spells
- Creature movement changes:
  - Now use fixed fields
  - Update to version 20 brings it in
  - Hide useless fields.
- Update BMR: Don't touch creatures for now.
- Tracker: Fetch BMR for creatures (and PCs)
- Training Packages: Some refactoring; test smaller parts.

# 2026-04-09

- Add _Improved Parry_ and simplify it and restricted parry
- Remove some silly parry messages.
- Staggered only applies to skill rolls for single AP phases.
- Remove -300 penalty for staggered.
- Show a message when ignoring stun.
- In Charactermancer, fix baselist back to go realm (not profession).
- Full support for power levels:
  - Correct number of stat options.
  - Raise temp/pot to correct value.
  - Show temp/pot on the stats page in create.
- Add initiative_misc field (needs to be edited).
- (Partial work on custom cultures - disabled for now as it is not yet complete)

# 2026-04-07

- Fix error during creation on the knacks page.
- Add support for 0 ranks PP development (Arcane).
- Translation: Insert skills as themselves to avoid translation warnings.
- Logging to detect pending reentrancy bugs.
   - Confirmed it happens.
   - Fix to force correct character.

# 2026-03-19

- Fix some typos in skills
- Tracker
    - Add a d1000 tiebreaker to tracker initiative
    - Add new initiative sorting function (w/tests)
    - Add End of Phase marker
    - Little explosion when it's your turn.
    - Send a message on your turn
- Make the main page viewable in dark mode.
    - Happy to take improvements to the colours
- Sort names of creature weapon attacks (so they don't change every release)

# 2026-02-05

Lots of tracker updates
- Fix delete in the new tracker
    - Set icon to safe default
    - Put it at the bottom
- Add a toggle to hide/show created characters
- Fetch the inuse items when adding ones
- Add item for hte inuse item
- Hide unused tracker templates
- Correct message when adding to tracker
- Add tracker to PC sheet
- Add toggle to hide PC trackers
- Initiative button rolls initiative; and sends to pc sheet
- Add 'next' button to advance initiative.

# 2026-01-27

- Refactor the status boxes for grapple, staggered, stun
- Show grapple correctly
- Have a delete grapple button

# 2026-01-22

- Add BMR Crawl to front page.
- Tweak colors of the subbox on the tracker page

# 2026-01-20

- Show PP Mulitplier on front page
  - Attribute is pp_multiplier
- Show height in feet'inches, inches and cm.
- Updates display of height on change
- Sheet version -> 18; upgrade height on load
- Fix initialisation setting vesion instead of version
- Tracker:
  - Better layout
  - Read NPC attacks
  - Read parry/db etc from PCs and from tracker
  - Make attacks from tracker.
- Inventory: Fix appearance of accordian


# 2026-01-15

(went live on the 16th)

- Add tracker back
- Add general "asCharacter" helpers
- Tracker:
  - Can add data using new as character
  - Characters now remember their tracker
  - For All Characters methods to tracker
  - Tracker can set every ones AP/round message
  - Tracker can roll every ones initiative (not to turn tracker though)
  - Track base attributes
- Add option for non-tracker initiative.
- Clean up build so compiled/processed files go to build


# 2026-01-08

- Fix for creatures max PP
- Fix fetch for targetted creatures
- Partial fix for grapple

# 2026-01-06

First update of 2026.

- Expand rmuSafe to make errors harders to make
- Add Void & Mana Crit types (Arcane)
- Add Void and Mana balls and bolts
- Add Acid ball/bolts
- Sleep:
  - Show dialog for sleep
  - Heal hits based on hours
  - Restore PP based on hours
  - Lose PP if over limit
  - Send message to the chat
  - Do a little glow effect.
  - Check that all injuries are treated before sleep
- Injuries:
  - Calculate the dailyrecovery for injuries
  - Show daily recovery for injries
  - Heal injuries penalties on sleep
  - Remove injuries with no penatlies
  - Add a button to refresh injuries
- rmuSafe:
  - don't check repeating sections (for now)
- Sheet: Disable print button.  I've never got it to work
- Fancy new edit button on character sheet for attributes on the main list.
  - Points
  - Age
  - Appearance
  - etc...
- Can now edit varous creature properties:
  - Creature stats (visual change only)
  - Creature level (again, visual only)
  - Attack: OB, size and type (full updates)
  - Hits
  - AT
  - Base DB (others calculated normally)
- Make creatures use the same frame style as characters
- Fix an issue where using more than 1 AP per phase, staggered blocks attacks
    (@JC Farlan, this is for you).
- Hack to try and make loading a little faster.
