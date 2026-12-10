'use strict';
// Tests for the Mythras JSON import, run against the built Mythras.min.html.
//   node Mythras/tests/import.test.js
// Optional: compare every MEG fixture with an older build of the sheet, e.g. the pre-PR commit:
//   MYTHRAS_BASELINE_REF=<git ref> node Mythras/tests/import.test.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');
const h = require('./roll20_harness');

const SHEET_DIR = path.resolve(__dirname, '..');
const TRANSLATIONS = path.join(SHEET_DIR, 'translation.json');
const sheet = h.load(path.join(SHEET_DIR, 'Mythras.min.html'), TRANSLATIONS);
const megDir = path.join(__dirname, 'fixtures', 'meg');
const meg = Object.fromEntries(fs.readdirSync(megDir).filter(f => f.endsWith('.json'))
    .map(f => [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(megDir, f), 'utf8'))]));

let passed = 0, failed = 0;
const failures = [];
function test(name, fn) {
    try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? '\n       ' + note : ''}`); }
    catch (e) { failed++; failures.push(name); console.log(`  FAIL ${name}\n       ${e.message.split('\n').join('\n       ')}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
// Roll20 attribute names and row ids are case-insensitive
function eq(actual, expected, msg) {
    if (String(actual).toLowerCase() !== String(expected).toLowerCase()) throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

/* Open a fresh sheet, choose the setting as a player would, then import. */
function importInto(target, data, {setting = 'classic_fantasy', which = 1} = {}) {
    const c = target.newCharacter();
    c.fire('sheet:opened');
    if (setting !== 'default') c.playerSet({setting_option: setting});
    c.playerSet({import_json_data: JSON.stringify(data), import_character: String(which)});
    c.fire('clicked:import');
    return c;
}
function assertClean(c) {
    eq(c.get('import_errors'), '', 'import_errors');
    assert(c.errors.length === 0, 'sheetworker errors:\n' + c.errors.map(e => `[${e.where}] ${e.error}`).join('\n'));
    assert(c.missingTranslations.size === 0, 'missing translation keys: ' + [...c.missingTranslations].join(', '));
    eq(c.get('import_json_data'), '', 'import_json_data cleared');
}
const clone = o => JSON.parse(JSON.stringify(o));
const proSkill = (c, name) => c.rows('professionalskill').find(r => r.name.toLowerCase() === name.toLowerCase());
const traditionsNamed = (c, name) => c.rows('tradition').filter(r => r.name === name);
const tradition = (c, type) => c.rows('tradition').filter(r => r.type === type);
const spells = (c, type) => c.rows('ability').filter(r => r.type === type);

function checkTradition(c, type, expectedName, skillNames, spellNames) {
    const ts = tradition(c, type);
    eq(ts.length, 1, `${type} tradition count`);
    const t = ts[0];
    eq(t.name, expectedName, `${type} tradition name`);
    eq(t.id, `repeating_tradition_${t._rowid}`, `${type} tradition id`);
    skillNames.forEach((skillName, i) => {
        const n = i + 1;
        const s = proSkill(c, skillName);
        assert(s, `professional skill ${skillName} missing`);
        eq(t[`skill${n}_id`], s.id, `${type} skill${n}_id points at ${skillName}`);
        eq(t[`skill${n}_name`], `@{${s.id}_name}`, `${type} skill${n}_name`);
        eq(t[`skill${n}_total`], `@{${s.id}_total}`, `${type} skill${n}_total`);
        eq(t[`skill${n}_notes`], `@{${s.id}_notes}`, `${type} skill${n}_notes`);
    });
    const sp = spells(c, type);
    eq(sp.map(s => s.name).sort().join('|'), [...spellNames].sort().join('|'), `${type} spell names`);
    sp.forEach(s => {
        eq(s.tradition_id, t.id, `spell ${s.name} tradition_id`);
        eq(s.id, `repeating_ability_${s._rowid}`, `spell ${s.name} id`);
        eq(s.advanced_traits, '^{intensity}: @{dynamic_intensity}', `spell ${s.name} advanced_traits`);
    });
    return t;
}
function checkSkillChars(c, name, char1, char2) {
    const s = proSkill(c, name);
    assert(s, `professional skill ${name} missing`);
    eq(s.char1, `@{${char1}}`, `${name} char1`);
    eq(s.char2, `@{${char2}}`, `${name} char2`);
    // "other" must make char1 + char2 + other equal the imported value
    eq(Number(c.get(char1)) + Number(c.get(char2)) + Number(s.other), s.total, `${name} char1+char2+other = total`);
}

const ARCANE = ['Magic Missile', 'Sleep', 'Shield'];
const DIVINE = ['Cure Light Wounds', 'Bless'];

console.log('\nClassic Fantasy magic import');
test('CF mage + arcane_magic_spells -> Arcane Magic tradition with both skills and spells', () => {
    const d = clone(meg['5038']); d[0].arcane_magic_spells = ARCANE;
    const c = importInto(sheet, d);
    assertClean(c);
    checkTradition(c, 'arcane_magic', 'Arcane Magic', ['Arcane casting', 'Arcane knowledge'], ARCANE);
    checkSkillChars(c, 'Arcane casting', 'int', 'pow');
    checkSkillChars(c, 'Arcane knowledge', 'int', 'int');
    eq(tradition(c, 'divine_magic').length, 0, 'no divine tradition');
});
test('CF cleric + divine_magic_spells -> Divine Magic tradition with Channel and Piety', () => {
    const d = clone(meg['5040']); d[0].divine_magic_spells = DIVINE;
    const c = importInto(sheet, d);
    assertClean(c);
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], DIVINE);
    checkSkillChars(c, 'Channel', 'int', 'cha');
    checkSkillChars(c, 'Piety', 'cha', 'pow');
    assert(!c.rows('passion').some(p => /piety/i.test(p.name)), 'Piety must not be imported as a passion');
});
test('Both lists on one character, with cult_rank -> two traditions, tradition_rank set', () => {
    const d = clone(meg['5040']);
    d[0].skills.push({'Arcane Casting': 55}, {'Arcane Knowledge': 60});
    d[0].arcane_magic_spells = ARCANE; d[0].divine_magic_spells = DIVINE; d[0].cult_rank = 'Priest';
    const c = importInto(sheet, d);
    assertClean(c);
    eq(checkTradition(c, 'arcane_magic', 'Arcane Magic', ['Arcane Casting', 'Arcane Knowledge'], ARCANE).tradition_rank, 4, 'arcane tradition_rank');
    eq(checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], DIVINE).tradition_rank, 4, 'divine tradition_rank');
});
test('Lists present but casting skills missing -> traditions with empty skill slots, spells still linked', () => {
    const d = clone(meg['6206']); d[0].arcane_magic_spells = ['Light']; d[0].divine_magic_spells = ['Bless'];
    const c = importInto(sheet, d);
    assertClean(c);
    ['arcane_magic', 'divine_magic'].forEach(type => {
        const t = tradition(c, type);
        eq(t.length, 1, `${type} tradition count`);
        assert(!t[0].skill1_id && !t[0].skill2_id, `${type} should have no linked skills`);
        eq(spells(c, type)[0].tradition_id, t[0].id, `${type} spell linked`);
    });
});
test('Only Channel present (no Piety) -> divine tradition with skill1 only', () => {
    const d = clone(meg['5040']); d[0].skills = d[0].skills.filter(s => !('Piety' in s)); d[0].divine_magic_spells = DIVINE;
    const c = importInto(sheet, d);
    assertClean(c);
    const t = tradition(c, 'divine_magic')[0];
    eq(t.skill1_id, proSkill(c, 'Channel').id, 'skill1 is Channel');
    assert(!t.skill2_id, 'skill2 empty');
});
test('Empty lists and no CF skills -> no CF traditions or spells', () => {
    const d = clone(meg['6206']); d[0].arcane_magic_spells = []; d[0].divine_magic_spells = [];
    const c = importInto(sheet, d);
    assertClean(c);
    eq(tradition(c, 'arcane_magic').length + tradition(c, 'divine_magic').length, 0, 'CF traditions');
    eq(spells(c, 'arcane_magic').length + spells(c, 'divine_magic').length, 0, 'CF spells');
});
test('Malformed lists (string, null, object) are ignored without errors', () => {
    [['Sleep', null], [null, {a: 1}], [{}, 'Bless']].forEach(([a, dv]) => {
        const d = clone(meg['6206']); d[0].arcane_magic_spells = a; d[0].divine_magic_spells = dv;
        const c = importInto(sheet, d);
        assertClean(c);
        eq(tradition(c, 'arcane_magic').length + tradition(c, 'divine_magic').length, 0, `CF traditions for ${JSON.stringify([a, dv])}`);
    });
});
test('Works under the default (non-CF) setting too', () => {
    const d = clone(meg['5040']); d[0].divine_magic_spells = DIVINE;
    const c = importInto(sheet, d, {setting: 'default'});
    assertClean(c);
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], DIVINE);
});
test('Multi-character import picks the requested character', () => {
    const a = clone(meg['5038'])[0]; a.arcane_magic_spells = ARCANE;
    const b = clone(meg['5040'])[0]; b.divine_magic_spells = DIVINE;
    const c = importInto(sheet, [a, b], {which: 2});
    assertClean(c);
    eq(c.get('character_name'), b.name, 'character_name');
    eq(tradition(c, 'arcane_magic').length, 0, 'no arcane tradition from character 1');
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], DIVINE);
});
test('Sheet keeps working after import: player edits INT/CHA/POW and a spell row', () => {
    const d = clone(meg['5040']); d[0].divine_magic_spells = DIVINE;
    const c = importInto(sheet, d);
    assertClean(c);
    c.playerSet({int_base: 18, cha_base: 16, pow_base: 15});
    const sp = spells(c, 'divine_magic')[0];
    c.playerSet({[`repeating_ability_${sp._rowid}_type`]: 'mysticism'});
    c.playerSet({[`repeating_ability_${sp._rowid}_type`]: 'divine_magic', [`repeating_ability_${sp._rowid}_rank`]: '2'});
    assert(c.errors.length === 0, 'errors after edits:\n' + c.errors.map(e => `[${e.where}] ${e.error}`).join('\n'));
    eq(c.get(`repeating_ability_${sp._rowid}_advanced_traits`), '^{intensity}: @{dynamic_intensity}', 'advanced traits set by type handler');
});

console.log('\nHow MEG Classic Fantasy templates record magic');
test('Channel + Piety with no spell list -> Divine Magic tradition with no spells', () => {
    const c = importInto(sheet, clone(meg['5040']));
    assertClean(c);
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], []);
});
test('Arcane Casting + Arcane Knowledge with no spell list -> Arcane Magic tradition with no spells', () => {
    const c = importInto(sheet, clone(meg['5038']));
    assertClean(c);
    checkTradition(c, 'arcane_magic', 'Arcane Magic', ['Arcane casting', 'Arcane knowledge'], []);
});
test('Only one of the pair (Channel without Piety) and no list -> no Divine Magic tradition', () => {
    const d = clone(meg['5040']); d[0].skills = d[0].skills.filter(s => !('Piety' in s));
    const c = importInto(sheet, d);
    assertClean(c);
    eq(tradition(c, 'divine_magic').length, 0, 'divine tradition count');
});
test('Arcane skills, spells in sorcery_spells (MEG 8728) -> spells moved to Arcane Magic', () => {
    const d = clone(meg['8728']);
    const c = importInto(sheet, d);
    assertClean(c);
    checkTradition(c, 'arcane_magic', 'Arcane Magic', ['Arcane Casting', 'Arcane Knowledge'], d[0].sorcery_spells);
    eq(spells(c, 'sorcery').length, 0, 'sorcery abilities');
    eq(traditionsNamed(c, 'Sorcery').length, 0, 'Sorcery tradition');
});
test('Channel + "Piety (deity)", spells in folk_spells (MEG 9388) -> Piety skill, spells moved to Divine Magic', () => {
    const d = clone(meg['9388']);
    const c = importInto(sheet, d);
    assertClean(c);
    checkSkillChars(c, 'Piety (Axe God)', 'cha', 'pow');
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety (Axe God)'], d[0].folk_spells);
    eq(spells(c, 'folk_magic').length, 0, 'folk magic abilities');
    assert(!c.rows('passion').some(p => /^piety/i.test(p.name)), 'Piety must not be a passion');
});
test('"Piety (Spider Goddess)" with no spells (MEG 4660) -> professional skill and Divine Magic tradition', () => {
    const c = importInto(sheet, clone(meg['4660']));
    assertClean(c);
    checkSkillChars(c, 'Piety (Spider Goddess)', 'cha', 'pow');
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety (Spider Goddess)'], []);
});
test('"Piety: Plague God" is Piety; an unrecognised "channeling" skill stays a passion (MEG 10599)', () => {
    const c = importInto(sheet, clone(meg['10599']));
    assertClean(c);
    checkSkillChars(c, 'Piety: Plague God', 'cha', 'pow');
    assert(c.rows('passion').some(p => p.name === 'channeling'), '"channeling" is not a known skill name');
    eq(tradition(c, 'divine_magic').length, 0, 'no Divine Magic tradition without Channel');
});
test('A name that merely starts with "Piety" ("Pietyism") is not Piety', () => {
    const d = clone(meg['6206']); d[0].skills.push({'Pietyism': 40});
    const c = importInto(sheet, d);
    assertClean(c);
    assert(!proSkill(c, 'Pietyism'), '"Pietyism" must not become Piety');
});
test('folk_spells stay Folk Magic when the character also has the Folk Magic skill', () => {
    const d = clone(meg['5040']); d[0].skills.push({'Folk Magic': 60}); d[0].folk_spells = ['Light', 'Mend'];
    const c = importInto(sheet, d);
    assertClean(c);
    eq(spells(c, 'folk_magic').map(s => s.tradition_id).filter(id => id === traditionsNamed(c, 'Folk Magic')[0].id).length, 2, 'folk spells linked to Folk Magic');
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety'], []);
});
test('sorcery_spells stay Sorcery when the character also has Invocation and Shaping', () => {
    const d = clone(meg['8728']); d[0].skills.push({'Invocation': 60}, {'Shaping': 55});
    const c = importInto(sheet, d);
    assertClean(c);
    eq(spells(c, 'sorcery').length, d[0].sorcery_spells.length, 'sorcery abilities');
    eq(traditionsNamed(c, 'Sorcery').length, 1, 'Sorcery tradition');
    checkTradition(c, 'arcane_magic', 'Arcane Magic', ['Arcane Casting', 'Arcane Knowledge'], []);
});
test('An explicit list and moved MEG spells are merged without duplicates', () => {
    const d = clone(meg['9388']); d[0].divine_magic_spells = ['Bless (R)', 'Hold Person'];
    const c = importInto(sheet, d);
    assertClean(c);
    checkTradition(c, 'divine_magic', 'Divine Magic', ['Channel', 'Piety (Axe God)'], [...d[0].folk_spells, 'Hold Person']);
});

console.log('\nMissing cult_rank (used to be a TypeError for these traditions)');
[
    ['folk_magic', 'Folk Magic', [{'Folk Magic': 50}]],
    ['animism', 'Animism', [{'Binding': 50}, {'Trance': 50}]],
    ['mysticism', 'Mysticism', [{'Meditation': 50}, {'Path': 50}]],
    ['sorcery', 'Sorcery', [{'Invocation': 50}, {'Shaping': 50}]],
    ['theism', 'Theism', [{'Devotion': 50}, {'Exhort': 50}]],
    ['arcane_magic', 'Arcane Magic', [{'Arcane Casting': 50}, {'Arcane Knowledge': 50}], {arcane_magic_spells: ['Sleep']}],
    ['divine_magic', 'Divine Magic', [{'Channel': 50}, {'Piety': 50}], {divine_magic_spells: ['Bless']}],
].forEach(([type, label, skills, extra = {}]) => {
    test(`${label} skills with no cult_rank import cleanly with default tradition rank`, () => {
        const d = clone(meg['6206']); delete d[0].cult_rank;
        d[0].skills.push(...skills); Object.assign(d[0], extra);
        const c = importInto(sheet, d);
        assertClean(c);
        const t = c.rows('tradition').filter(r => r.type === type || r.name === label);
        eq(t.length, 1, `${label} tradition count`);
        eq(c.get(`repeating_tradition_${t[0]._rowid}_tradition_rank`), 1, `${label} tradition_rank default`);
    });
});
test('Known cult_rank still sets tradition_rank (Initiate -> 2) for Theism', () => {
    const d = clone(meg['6206']); d[0].cult_rank = 'Initiate'; d[0].skills.push({'Devotion': 50}, {'Exhort': 50});
    const c = importInto(sheet, d);
    assertClean(c);
    eq(c.get('rank'), 2, 'character rank');
    eq(c.rows('tradition').find(r => r.type === 'theism').tradition_rank, 2, 'theism tradition_rank');
});

console.log('\nMEG fixtures (fixtures/meg: real MEG exports with notes, features and names removed)');
/* Which traditions the import should create from the skills present */
const traditionSkills = {
    'Folk Magic': ['folk magic'], 'Animism': ['binding', 'trance'], 'Mysticism': ['meditation', 'path'],
    'Sorcery': ['invocation', 'shaping'], 'Theism': ['devotion', 'exhort'],
    'Arcane Magic': ['arcane casting', 'arcane knowledge'], 'Divine Magic': ['channel', 'piety'],
};
Object.entries(meg).sort().forEach(([id, data]) => {
    test(`MEG ${id} "${data[0].name}" imports cleanly with the expected skills and traditions`, () => {
        const c = importInto(sheet, data);
        assertClean(c);
        const skillNames = data[0].skills.map(s => Object.keys(s)[0]);
        // "Piety (deity)" counts as Piety
        const skills = skillNames.map(n => n.toLowerCase().replace(/^piety[^a-z].*$/, 'piety'));
        Object.entries(traditionSkills).forEach(([name, needed]) => {
            eq(traditionsNamed(c, name).length, needed.every(s => skills.includes(s)) ? 1 : 0, `${name} tradition count`);
        });
        if (skills.includes('channel')) checkSkillChars(c, 'Channel', 'int', 'cha');
        skillNames.filter((n, i) => skills[i] === 'piety').forEach(n => checkSkillChars(c, n, 'cha', 'pow'));
        assert(!c.rows('passion').some(p => /^(channel|piety)\b/i.test(p.name)), 'Channel/Piety must not be passions');
        // Every Classic Fantasy spell belongs to its tradition
        ['arcane_magic', 'divine_magic'].forEach(type => {
            const t = tradition(c, type);
            spells(c, type).forEach(sp => eq(sp.tradition_id, t.length ? t[0].id : '(none)', `${type} spell ${sp.name} tradition`));
        });
        eq(c.get('character_name'), data[0].name, 'character_name');
    });
});

const baselineRef = process.env.MYTHRAS_BASELINE_REF;
if (baselineRef) {
    console.log(`\nMEG fixtures compared with the sheet at ${baselineRef}`);
    const baselinePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mythras-baseline-')), 'Mythras.min.html');
    fs.writeFileSync(baselinePath, execFileSync('git', ['show', `${baselineRef}:Mythras/Mythras.min.html`], {cwd: SHEET_DIR, maxBuffer: 64 * 1024 * 1024}));
    const baseline = h.load(baselinePath, TRANSLATIONS);

    /* Normalise a character for comparison: drop row ids, turn rows into sorted content strings. */
    const snapshot = c => {
        const flat = {}, rows = {};
        Object.entries(c.store).forEach(([k, v]) => {
            const m = k.match(/^repeating_([a-z]+)_(-t\d{18})_(.+)$/);
            if (!m) { flat[k] = String(v); return; }
            rows[m[1]] = rows[m[1]] || {};
            (rows[m[1]][m[2]] = rows[m[1]][m[2]] || {})[m[3]] = String(v).replace(/-t\d{18}/gi, '<ID>');
        });
        const rowStrings = {};
        Object.entries(rows).forEach(([sec, byId]) => {
            rowStrings[sec] = Object.values(byId).map(r => JSON.stringify(Object.keys(r).sort().map(k => [k, r[k]]))).sort();
        });
        return {flat, rowStrings};
    };
    const summ = r => { const o = Object.fromEntries(JSON.parse(r)); return ['name', 'char1', 'char2', 'type'].filter(k => k in o).map(k => `${k}=${o[k]}`).join(' '); };
    const diffSnapshots = (a, b) => {
        const out = [];
        new Set([...Object.keys(a.flat), ...Object.keys(b.flat)]).forEach(k => {
            if (a.flat[k] !== b.flat[k]) out.push(`attr ${k}: ${a.flat[k]} -> ${b.flat[k]}`);
        });
        new Set([...Object.keys(a.rowStrings), ...Object.keys(b.rowStrings)]).forEach(sec => {
            const ra = a.rowStrings[sec] || [], rb = b.rowStrings[sec] || [];
            ra.filter(r => !rb.includes(r)).forEach(r => out.push(`- ${sec} ${summ(r)}`));
            rb.filter(r => !ra.includes(r)).forEach(r => out.push(`+ ${sec} ${summ(r)}`));
        });
        return out;
    };
    Object.entries(meg).sort().forEach(([id, data]) => {
        test(`MEG ${id} differs from ${baselineRef} only in Classic Fantasy magic`, () => {
            const diffs = diffSnapshots(snapshot(importInto(baseline, data)), snapshot(importInto(sheet, data)));
            // Expected: Channel/Piety skills, Arcane/Divine Magic traditions and spells, and spells moved out of Sorcery/Folk Magic
            const unexpected = diffs.filter(d => !/Piety|Channel|Arcane Magic|Divine Magic|type=(arcane|divine)_magic/i.test(d)
                && !/^- ability .*type=(sorcery|folk_magic)$/.test(d));
            assert(unexpected.length === 0, 'unexpected differences:\n' + unexpected.slice(0, 15).join('\n'));
            if (diffs.length) return 'differences: ' + diffs.join('\n                    ');
        });
    });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failed: ' + failures.join('; ')); process.exit(1); }
