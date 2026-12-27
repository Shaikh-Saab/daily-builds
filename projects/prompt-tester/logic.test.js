var assert = require('assert');
var L = require('./logic.js');

// extractVars
assert.deepStrictEqual(L.extractVars('Hi {{name}}, order {{ order_id }} and {{name}}'), ['name', 'order_id']);
assert.deepStrictEqual(L.extractVars(''), []);
assert.deepStrictEqual(L.extractVars(null), []);
assert.deepStrictEqual(L.extractVars('{{1bad}} {single}'), []);

// fillTemplate
var f = L.fillTemplate('Hello {{name}}, total Rs {{amount}}', { name: 'Ayesha', amount: '4,500' });
assert.strictEqual(f.text, 'Hello Ayesha, total Rs 4,500');
assert.deepStrictEqual(f.missing, []);
f = L.fillTemplate('Hello {{name}} {{city}}', { name: '  ' });
assert.strictEqual(f.text, 'Hello {{name}} {{city}}');
assert.deepStrictEqual(f.missing, ['name', 'city']);
assert.strictEqual(L.fillTemplate('', {}).text, '');
assert.strictEqual(L.fillTemplate('x {{a}}', null).missing[0], 'a');
assert.strictEqual(L.fillTemplate('{{toString}}', {}).missing[0], 'toString');

// parseCases
var pc = L.parseCases('case: Late parcel\nname: Bilal\nitem: Kurta\n\nname: Sana\nitem: Dupatta');
assert.strictEqual(pc.cases.length, 2);
assert.strictEqual(pc.cases[0].label, 'Late parcel');
assert.strictEqual(pc.cases[1].label, 'Case 2');
assert.strictEqual(pc.cases[0].values.item, 'Kurta');
assert.strictEqual(pc.errors.length, 0);
pc = L.parseCases('no colon here\nname: Ali');
assert.strictEqual(pc.errors.length, 1);
assert.strictEqual(pc.cases.length, 1);
assert.strictEqual(L.parseCases('').cases.length, 0);
assert.strictEqual(L.parseCases('   \n\n  ').cases.length, 0);
assert.strictEqual(L.parseCases('case: only label').cases.length, 0);

// tokens
assert.strictEqual(L.estimateTokens(''), 0);
assert.strictEqual(L.estimateTokens('abcd'), 1);
assert.strictEqual(L.estimateTokens('abcde'), 2);

// scorePrompt
var empty = L.scorePrompt('');
assert.strictEqual(empty.percent, 0);
assert.strictEqual(empty.grade, 'Empty');
var weak = L.scorePrompt('hello');
assert.ok(weak.percent < 40, 'weak ' + weak.percent);
var good = L.scorePrompt('You are a polite support agent for a Lahore clothing shop. Write a reply to a customer whose parcel is late. Use a friendly tone, under 80 words, as a short email. Do not promise refunds. Example: "Dear Ali, sorry for the wait."');
assert.strictEqual(good.percent, 100, JSON.stringify(good.items.filter(function (i) { return !i.pass; })));
assert.strictEqual(good.grade, 'Strong');
var unfilled = L.scorePrompt('You are a bot. Write for {{name}}.');
assert.strictEqual(unfilled.items.filter(function (i) { return i.id === 'filled'; })[0].pass, false);
var custom = L.scorePrompt('You are a bot. Write a list. Mention Rs.', { required: 'Rs, JazzCash', banned: ['guarantee'] });
assert.strictEqual(custom.items.filter(function (i) { return i.id === 'req:Rs'; })[0].pass, true);
assert.strictEqual(custom.items.filter(function (i) { return i.id === 'req:JazzCash'; })[0].pass, false);
assert.strictEqual(custom.items.filter(function (i) { return i.id === 'ban:guarantee'; })[0].pass, true);
var long = L.scorePrompt(new Array(400).join('word '), { maxTokens: 50 });
assert.strictEqual(long.items.filter(function (i) { return i.id === 'short'; })[0].pass, false);

// runCases
var rc = L.runCases('You are an agent. Write a reply to {{name}}.', [{ label: 'a', values: { name: 'Ali' } }, { label: 'b', values: {} }]);
assert.strictEqual(rc.rows.length, 2);
assert.deepStrictEqual(rc.rows[1].missing, ['name']);
assert.ok(rc.rows[0].score.percent > rc.rows[1].score.percent);
assert.strictEqual(L.runCases('x', []).average, 0);
assert.strictEqual(L.runCases('x', null).rows.length, 0);

// compareVersions
assert.deepStrictEqual(L.compareVersions(50, 70), { winner: 'B', diff: 20 });
assert.deepStrictEqual(L.compareVersions(80, 70), { winner: 'A', diff: 10 });
assert.deepStrictEqual(L.compareVersions(60, 60), { winner: 'tie', diff: 0 });
assert.deepStrictEqual(L.compareVersions('x', undefined), { winner: 'tie', diff: 0 });

console.log('prompt-tester: all tests passed');
