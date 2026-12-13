var assert = require('assert');
var L = require('./logic.js');

// parseCSV
var p = L.parseCSV('Date,Item,Amount\n2026-01-05,"Lawn, cotton",1500\n2026-01-06,"He said ""hi""",200\n');
assert.deepStrictEqual(p.headers, ['Date', 'Item', 'Amount']);
assert.strictEqual(p.rows.length, 2);
assert.strictEqual(p.rows[0][1], 'Lawn, cotton');
assert.strictEqual(p.rows[1][1], 'He said "hi"');
assert.strictEqual(L.parseCSV('a;b\r\n1;2\r\n').rows[0][1], '2');
assert.deepStrictEqual(L.parseCSV(''), { headers: [], rows: [] });
assert.deepStrictEqual(L.parseCSV(null), { headers: [], rows: [] });
assert.strictEqual(L.parseCSV('a,b\n\n\n1,2').rows.length, 1);

// parseNumber
assert.strictEqual(L.parseNumber('Rs 12,500'), 12500);
assert.strictEqual(L.parseNumber('1,250.50'), 1250.5);
assert.strictEqual(L.parseNumber('(300)'), -300);
assert.strictEqual(L.parseNumber('-45'), -45);
assert.strictEqual(L.parseNumber('0'), 0);
assert.strictEqual(L.parseNumber(''), null);
assert.strictEqual(L.parseNumber('abc'), null);
assert.strictEqual(L.parseNumber(undefined), null);

// parseDate
assert.strictEqual(L.parseDate('2026-03-09'), '2026-03-09');
assert.strictEqual(L.parseDate('09/03/2026'), '2026-03-09');
assert.strictEqual(L.parseDate('9-Mar-2026'), '2026-03-09');
assert.strictEqual(L.parseDate('31/02/2026'), null);
assert.strictEqual(L.parseDate('hello'), null);
assert.strictEqual(L.parseDate(''), null);

// detectColumns
var csv = L.parseCSV('Order No,Date,Product,Amount\n1,01/01/2026,Tea,500\n2,02/01/2026,Sugar,300\n3,03/02/2026,Tea,700');
var cols = L.detectColumns(csv.headers, csv.rows);
assert.strictEqual(cols.date, 1);
assert.strictEqual(cols.value, 3);
assert.strictEqual(cols.category, 2);
assert.deepStrictEqual(L.detectColumns([], []), { date: -1, value: -1, category: -1 });

// summarise
var s = L.summarise(csv.rows, cols);
assert.strictEqual(s.total, 1500);
assert.strictEqual(s.rows, 3);
assert.strictEqual(s.average, 500);
assert.deepStrictEqual(s.months.map(function (m) { return m.total; }), [800, 700]);
assert.strictEqual(s.lastMonthChange, -12.5);
assert.strictEqual(s.categories[0].key, 'Tea');
assert.strictEqual(s.categories[0].total, 1200);
assert.strictEqual(s.topShare, 80);
assert.strictEqual(s.bestMonth.key, '2026-01');
var bad = L.summarise([['x', 'abc'], ['y', '10']], { date: -1, value: 1, category: 0 });
assert.strictEqual(bad.skipped, 1);
assert.strictEqual(bad.total, 10);
var empty = L.summarise([], { date: 0, value: 1, category: 2 });
assert.strictEqual(empty.total, 0);
assert.strictEqual(empty.average, 0);
assert.strictEqual(empty.bestMonth, null);
assert.strictEqual(empty.lastMonthChange, null);
var zero = L.summarise([['2026-01-01', '0']], { date: 0, value: 1, category: -1 });
assert.strictEqual(zero.topShare, 0);

// fmtRs / monthLabel / esc
assert.strictEqual(L.fmtRs(1234567), 'Rs 12,34,567');
assert.strictEqual(L.fmtRs(950), 'Rs 950');
assert.strictEqual(L.fmtRs(-1500), '-Rs 1,500');
assert.strictEqual(L.fmtRs(0), 'Rs 0');
assert.strictEqual(L.fmtRs(NaN), 'Rs 0');
assert.strictEqual(L.monthLabel('2026-03'), 'Mar 26');
assert.strictEqual(L.esc('<img onerror="x">&'), '&lt;img onerror=&quot;x&quot;&gt;&amp;');
assert.strictEqual(L.esc(null), '');

console.log('csv-dashboard: all tests passed');
