// Minimal Roll20 sheetworker emulator used by the Mythras tests (no dependencies, plain Node).
// Loads the sheet worker from a built HTML file, stubs the Roll20 API, takes attribute defaults from
// the sheet HTML, and passes setAttrs changes on to the sheet's change:* handlers as Roll20 does.
'use strict';
const fs = require('fs');
const vm = require('vm');

function parseDefaults(html) {
    // Collect attr defaults; inside <fieldset class="repeating_x"> they go to the section's row defaults.
    const globals = {};
    const sections = {};
    const tagRe = /<fieldset\s+class="(repeating_[a-z0-9_]+)"|<\/fieldset>|<(input)\b([^>]*)>|<(select|textarea)\b([^>]*)>([\s\S]*?)<\/\4>/gi;
    let current = null;
    let m;
    while ((m = tagRe.exec(html)) !== null) {
        if (m[1]) { current = m[1].toLowerCase(); sections[current] = sections[current] || {}; continue; }
        if (m[0].toLowerCase() === '</fieldset>') { current = null; continue; }
        const tag = (m[2] || m[4]).toLowerCase();
        const attrs = m[3] || m[5];
        m[4] = m[6];
        const nameM = attrs.match(/name="attr_([^"]+)"/i);
        if (!nameM) continue;
        const name = nameM[1].toLowerCase();
        let value;
        if (tag === 'input') {
            const type = (attrs.match(/type="([^"]+)"/i) || [, 'text'])[1].toLowerCase();
            const val = (attrs.match(/value="([^"]*)"/i) || [, ''])[1];
            if (type === 'checkbox' || type === 'radio') {
                if (/\schecked\b/i.test(attrs)) value = val; else if (type === 'checkbox') value = '0'; else continue;
            } else {
                value = val;
            }
        } else if (tag === 'select') {
            const body = m[4] || '';
            const sel = body.match(/<option[^>]*value="([^"]*)"[^>]*\sselected\b/i) || body.match(/<option[^>]*value="([^"]*)"/i);
            value = sel ? sel[1] : '';
        } else {
            value = m[4] || '';
        }
        const target = current ? sections[current] : globals;
        if (!(name in target)) target[name] = value;
    }
    return {globals, sections};
}

function load(htmlPath, translationPath) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const workerM = html.match(/<script type="text\/worker">([\s\S]*?)<\/script>/);
    if (!workerM) throw new Error('No sheet worker found in ' + htmlPath);
    const workerSrc = workerM[1];
    const defaults = parseDefaults(html.slice(0, workerM.index));
    const translations = JSON.parse(fs.readFileSync(translationPath, 'utf8'));
    return {
        newCharacter(initial = {}) { return makeCharacter(workerSrc, defaults, translations, initial); }
    };
}

function makeCharacter(workerSrc, defaults, translations, initial) {
    const store = {};
    Object.entries(initial).forEach(([k, v]) => { store[k.toLowerCase()] = v; });
    const handlers = [];
    const queue = [];
    const errors = [];
    const missingTranslations = new Set();
    const logs = [];
    let rowCounter = 0;
    let eventsProcessed = 0;

    function splitRepeating(key) {
        // repeating_<section>_<rowid>_<field>; row ids from generateRowID start with '-'
        const m = key.match(/^(repeating_[a-z0-9]+(?:_[a-z0-9]+)*?)_(-[a-z0-9_-]{19,20}|[a-z0-9-]{20})_(.+)$/i);
        return m ? {section: m[1].toLowerCase(), rowId: m[2], field: m[3].toLowerCase()} : null;
    }
    function getValue(key) {
        const k = key.toLowerCase();
        if (k in store) return store[k];
        const rep = splitRepeating(k);
        if (rep) {
            const d = defaults.sections[rep.section];
            return d && rep.field in d ? d[rep.field] : undefined;
        }
        return k in defaults.globals ? defaults.globals[k] : undefined;
    }
    function rowIds(section) {
        const sec = section.startsWith('repeating_') ? section.toLowerCase() : 'repeating_' + section.toLowerCase();
        const ids = new Set();
        Object.keys(store).forEach(k => {
            const rep = splitRepeating(k);
            if (rep && rep.section === sec) ids.add(rep.rowId);
        });
        return [...ids];
    }
    function enqueueChanges(changed, sourceType) {
        changed.forEach(({key, newValue, previousValue}) => {
            const rep = splitRepeating(key);
            const base = {sourceAttribute: key, sourceType, newValue, previousValue, triggerName: key};
            if (rep) {
                queue.push({name: `change:${rep.section}:${rep.field}`, event: base});
                queue.push({name: `change:${rep.section}`, event: base});
            } else {
                queue.push({name: `change:${key}`, event: base});
            }
        });
    }
    function applyAttrs(obj, sourceType, silent) {
        const changed = [];
        Object.entries(obj).forEach(([key, value]) => {
            if (value === undefined) { errors.push({where: 'setAttrs', error: `undefined value for ${key}`}); return; }
            if (typeof value === 'number' && Number.isNaN(value)) { errors.push({where: 'setAttrs', error: `NaN value for ${key}`}); }
            if (value !== null && typeof value === 'object') { errors.push({where: 'setAttrs', error: `object value for ${key}: ${value}`}); }
            const k = key.toLowerCase();
            const prev = getValue(k);
            store[k] = value;
            if (String(prev) !== String(value)) changed.push({key: k, newValue: value, previousValue: prev});
        });
        if (!silent) enqueueChanges(changed, sourceType);
    }

    const sandbox = {
        console: {
            log: (...a) => logs.push(a.map(String).join(' ')),
            info: (...a) => logs.push(a.map(String).join(' ')),
            debug: () => {},
            warn: (...a) => errors.push({where: 'console.warn', error: a.map(String).join(' ')}),
            error: (...a) => errors.push({where: 'console.error', error: a.map(String).join(' ')}),
        },
        on(events, fn) {
            events.toLowerCase().split(/\s+/).filter(Boolean).forEach(name => handlers.push({name, fn}));
        },
        getAttrs(keys, cb) {
            const out = {};
            keys.forEach(k => { const v = getValue(k); out[k] = v === undefined ? undefined : v; });
            cb(out);
        },
        setAttrs(obj, opts, cb) {
            if (typeof opts === 'function') { cb = opts; opts = {}; }
            applyAttrs(obj, 'sheetworker', opts && opts.silent);
            if (cb) cb();
        },
        getSectionIDs(section, cb) { cb(rowIds(section)); },
        generateRowID() {
            rowCounter++;
            return ('-T' + String(rowCounter).padStart(18, '0'));
        },
        removeRepeatingRow(rowPrefix) {
            const p = rowPrefix.toLowerCase() + '_';
            Object.keys(store).forEach(k => { if (k.startsWith(p)) delete store[k]; });
        },
        getTranslationByKey(key) {
            if (Object.prototype.hasOwnProperty.call(translations, key)) return translations[key];
            missingTranslations.add(key);
            return false;
        },
        getTranslationLanguage() { return 'en'; },
        startRoll(roll, cb) { if (cb) cb({rollId: 'r', results: {}}); },
        finishRoll() {},
        setTimeout, clearTimeout,
    };
    vm.createContext(sandbox);
    vm.runInContext(workerSrc, sandbox, {filename: 'sheetworker.js'});

    function fire(name, event = {}) {
        queue.push({name: name.toLowerCase(), event});
        drain();
    }
    function drain() {
        while (queue.length) {
            if (++eventsProcessed > 50000) { errors.push({where: 'drain', error: 'event loop did not settle (possible infinite change cascade)'}); queue.length = 0; return; }
            const {name, event} = queue.shift();
            handlers.filter(h => h.name === name).forEach(h => {
                try { h.fn(event); } catch (e) { errors.push({where: name, error: (e && e.stack) || String(e)}); }
            });
        }
    }
    return {
        store, errors, logs, missingTranslations,
        fire,
        // Simulate a player typing a value: change event with sourceType 'player'
        playerSet(obj) { applyAttrs(obj, 'player', false); drain(); },
        get: getValue,
        rows(section) {
            return rowIds(section).map(id => {
                const prefix = `repeating_${section}_${id}_`.toLowerCase();
                const row = {_rowid: id};
                Object.keys(store).forEach(k => { if (k.startsWith(prefix)) row[k.slice(prefix.length)] = store[k]; });
                return row;
            });
        },
        handlerCount: () => handlers.length,
    };
}

module.exports = {load, parseDefaults};
