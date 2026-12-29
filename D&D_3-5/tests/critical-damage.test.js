const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sheet = fs.readFileSync(path.join(__dirname, '..', 'charsheet_3-5.html'), 'utf8');
const start = sheet.indexOf('on("change:weapon1critmult ');
const end = sheet.indexOf('on("sheet:opened"', start);
assert.ok(start >= 0 && end > start, 'critical damage workers must be present');

const handlers = new Map();
const attrs = {};
vm.runInNewContext(sheet.slice(start, end), {
    on(events, handler) {
        for (const event of events.split(/\s+/)) handlers.set(event, handler);
    },
    getAttrs(names, callback) {
        callback(Object.fromEntries(names.map(name => [name, attrs[name]])));
    },
    setAttrs(update) {
        Object.assign(attrs, update);
    }
});

function changeMultiplier(field, value, triggerName = field + 'mult') {
    const sourceAttribute = field + 'mult';
    const oldValue = attrs[sourceAttribute];
    attrs[sourceAttribute] = value;
    handlers.get('change:' + triggerName)({triggerName, sourceAttribute, oldValue, newValue: value});
}

for (const [field, trigger] of [
    ['weapon1crit'],
    ['weapon10crit'],
    ['repeating_weapons_rowA_weaponcrit', 'repeating_weapons:weaponcritmult'],
    ['npcattack1crit'],
    ['repeating_attacks_rowB_npcattackcrit', 'repeating_attacks:npcattackcritmult'],
    ['repeating_summons_rowC_summonsattack1crit', 'repeating_summons:summonsattack1critmult']
]) {
    const name = field.split('_').at(-1);
    const source = sheet.match(new RegExp(`name="attr_${name}"[^>]*>([^<]+)</textarea>`));
    assert.ok(source, `missing default macro for ${name}`);
    const base = source[1];
    attrs[field] = base;
    changeMultiplier(field, '3', trigger);
    assert.equal(attrs[field], base + ' + ' + base);
    changeMultiplier(field, '1', trigger);
    assert.equal(attrs[field], '0', `${field} must have no extra damage at ×1`);
    changeMultiplier(field, '1', trigger);
    changeMultiplier(field, '2', trigger);
    assert.equal(attrs[field], base, `${field} must recover its original formula at ×2`);
}

const custom = '(1d8 + (2 * 3) + 1)';
attrs.weapon1crit = custom;
changeMultiplier('weapon1crit', '3');
assert.equal(attrs.weapon1crit, custom + ' + ' + custom);
changeMultiplier('weapon1crit', '1');
assert.equal(attrs.weapon1crit, '0');
changeMultiplier('weapon1crit', '3');
assert.equal(attrs.weapon1crit, custom + ' + ' + custom);
changeMultiplier('weapon1crit', '2');
assert.equal(attrs.weapon1crit, custom);

changeMultiplier('weapon1crit', '1');
attrs.weapon1crit = '(1d6 + 4)';
changeMultiplier('weapon1crit', '2');
assert.equal(attrs.weapon1crit, '(1d6 + 4)', 'a newer manual edit must take precedence over the saved formula');

for (const value of ['', '0', 'invalid']) {
    changeMultiplier('weapon1crit', value);
    assert.equal(attrs.weapon1crit, '(1d6 + 4)', 'invalid multipliers must not erase the formula');
}

console.log('D&D 3.5 critical damage tests passed.');
