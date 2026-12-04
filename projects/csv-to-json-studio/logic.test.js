var assert = require('assert');
var L = require('./logic.js');

// delimiter
assert.strictEqual(L.detectDelimiter('a;b;c'), ';');
assert.strictEqual(L.detectDelimiter('a\tb'), '\t');
assert.strictEqual(L.detectDelimiter(''), ',');

// parse: normal, quotes, CRLF, BOM, newline in quotes
var p = L.parseCSV('﻿name,city\r\nAli,"Lahore, PK"\r\n"Sana ""S""",Karachi\r\n');
assert.deepStrictEqual(p.rows, [['name', 'city'], ['Ali', 'Lahore, PK'], ['Sana "S"', 'Karachi']]);
assert.deepStrictEqual(L.parseCSV('a,b\n"x\ny",z').rows[1], ['x\ny', 'z']);
// empty and invalid
assert.deepStrictEqual(L.parseCSV('').rows, []);
assert.deepStrictEqual(L.parseCSV('   \n\n').rows, []);
assert.ok(/never closed/.test(L.parseCSV('a,b\n"oops,1').error));
assert.deepStrictEqual(L.parseCSV(null).rows, []);

// validate
assert.strictEqual(L.validateTable([])[0].level, 'error');
assert.deepStrictEqual(L.validateTable([['a', 'b'], ['1', '2']]), []);
var v = L.validateTable([['a', 'A', ''], ['1', '2'], ['1', '2'], ['1', '2']]);
var msgs = v.map(function (x) { return x.message; }).join('|');
assert.ok(/more than once/.test(msgs) && /no header/.test(msgs) && /Rows 2, 3, 4/.test(msgs));
assert.ok(/duplicate row/.test(L.validateTable([['a'], ['1'], ['1']]).map(function (x) { return x.message; }).join()));
assert.ok(/empty cell/.test(L.validateTable([['a', 'b'], ['1', '']])[0].message));
assert.ok(/Only a header/.test(L.validateTable([['a']])[0].message));

// infer
assert.strictEqual(L.inferValue('1200'), 1200);
assert.strictEqual(L.inferValue('-3.5'), -3.5);
assert.strictEqual(L.inferValue('0300123'), '0300123');
assert.strictEqual(L.inferValue('42101-1234567-1'), '42101-1234567-1');
assert.strictEqual(L.inferValue('TRUE'), true);
assert.strictEqual(L.inferValue(''), null);
assert.strictEqual(L.inferValue('12345678901234567890'), '12345678901234567890');

// csv -> objects
var rows = [['item', 'qty'], ['Rice', '5'], ['Oil']];
assert.deepStrictEqual(L.csvToObjects(rows, true), [{ item: 'Rice', qty: 5 }, { item: 'Oil', qty: null }]);
assert.deepStrictEqual(L.csvToObjects(rows, false)[1], { item: 'Oil', qty: '' });
assert.deepStrictEqual(L.csvToObjects([], true), []);

// json parse
assert.strictEqual(L.parseJSONInput('').error, 'Paste some JSON first.');
assert.ok(/not valid JSON/.test(L.parseJSONInput('{a:1}').error));
assert.deepStrictEqual(L.parseJSONInput('{"a":1}').data, [{ a: 1 }]);
assert.ok(/Item 2/.test(L.parseJSONInput('[{"a":1}, 5]').error));
assert.ok(L.parseJSONInput('7').error);
assert.deepStrictEqual(L.parseJSONInput('[]').data, []);

// objects -> csv
assert.strictEqual(L.objectsToCSV([{ a: 1, b: 'x,y' }, { a: 2, c: 'q"t' }]), 'a,b,c\n1,"x,y",\n2,,"q""t"');
assert.strictEqual(L.objectsToCSV([{ a: { n: 1 }, b: null }]), 'a,b\n"{""n"":1}",');
assert.strictEqual(L.objectsToCSV([]), '');
assert.strictEqual(L.objectsToCSV([{ a: 1, b: 2 }], ';'), 'a;b\n1;2');
// round trip
var rt = L.parseCSV(L.objectsToCSV([{ n: 'A "q", b', m: 'x\ny' }])).rows;
assert.deepStrictEqual(rt[1], ['A "q", b', 'x\ny']);

// profile
var pr = L.profile([{ a: 10, b: 'x' }, { a: 5, b: '' }, { a: null }]);
assert.deepStrictEqual(pr[0], { name: 'a', filled: 2, empty: 1, numbers: 2, text: 0, sum: 15 });
assert.strictEqual(pr[1].empty, 2);
assert.deepStrictEqual(L.profile([]), []);
console.log('All tests passed');
