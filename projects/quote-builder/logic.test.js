var assert = require('assert');
var L = require('./logic.js');

// parseAmount
assert.strictEqual(L.parseAmount('1,500.50'), 1500.5);
assert.strictEqual(L.parseAmount('0'), 0);
assert.ok(isNaN(L.parseAmount('')));
assert.ok(isNaN(L.parseAmount('abc')));
assert.ok(isNaN(L.parseAmount('-5')));
assert.ok(isNaN(L.parseAmount(null)));
assert.ok(isNaN(L.parseAmount(Infinity)));

// formatting with lakh grouping
assert.strictEqual(L.formatRs(1234567.5), 'Rs 12,34,567.50');
assert.strictEqual(L.formatRs(0), 'Rs 0.00');
assert.strictEqual(L.formatRs(999), 'Rs 999.00');
assert.strictEqual(L.formatRs(100000), 'Rs 1,00,000.00');
assert.strictEqual(L.formatRs(undefined), 'Rs 0.00');

// words
assert.strictEqual(L.rupeesInWords(0), 'Zero rupees only');
assert.strictEqual(L.rupeesInWords(125000), 'One lakh twenty-five thousand rupees only');
assert.strictEqual(L.rupeesInWords(12345678), 'One crore twenty-three lakh forty-five thousand six hundred seventy-eight rupees only');
assert.strictEqual(L.rupeesInWords(10.5), 'Ten rupees and fifty paisa only');
assert.strictEqual(L.rupeesInWords(-1), '');
assert.strictEqual(L.rupeesInWords('x'), '');

// line total
assert.strictEqual(L.lineTotal({ qty: '3', rate: '2,500' }), 7500);
assert.strictEqual(L.lineTotal({ qty: '0', rate: '100' }), 0);
assert.ok(isNaN(L.lineTotal({ qty: 'x', rate: '1' })));
assert.ok(isNaN(L.lineTotal(null)));

// quote: discount before tax
var q = L.computeQuote({
  items: [{ description: 'Logo design', qty: '1', rate: '40000' }, { description: 'Revisions', qty: '4', rate: '2500' }, { description: '', qty: '', rate: '' }],
  discountPct: '10', taxPct: '16', advancePct: '50'
});
assert.ok(q.ok);
assert.strictEqual(q.subtotal, 50000);
assert.strictEqual(q.discount, 5000);
assert.strictEqual(q.taxable, 45000);
assert.strictEqual(q.tax, 7200);
assert.strictEqual(q.total, 52200);
assert.strictEqual(q.advance, 26100);
assert.strictEqual(q.balance, 26100);
assert.strictEqual(q.lines.length, 2);

// zero values
var z = L.computeQuote({ items: [{ description: 'Free audit', qty: '1', rate: '0' }] });
assert.ok(z.ok); assert.strictEqual(z.total, 0);

// empty
var e = L.computeQuote({ items: [{ description: '', qty: '', rate: '' }] });
assert.ok(!e.ok); assert.ok(/at least one/.test(e.errors[0]));
assert.ok(!L.computeQuote().ok);

// invalid
var bad = L.computeQuote({ items: [{ description: 'x', qty: 'two', rate: '10' }, { description: '', qty: '1', rate: '5' }], discountPct: '150', taxPct: 'abc' });
assert.ok(!bad.ok);
assert.ok(bad.errors.length >= 4);

// rounding
assert.strictEqual(L.computeQuote({ items: [{ description: 'a', qty: '3', rate: '33.33' }], taxPct: '17' }).total, 116.99);

// dates
assert.strictEqual(L.addDays('2026-12-07', 15), '2026-12-22');
assert.strictEqual(L.addDays('2026-12-20', 15), '2027-01-04');
assert.strictEqual(L.addDays('2026-02-30', 1), '');
assert.strictEqual(L.addDays('', 1), '');
assert.strictEqual(L.addDays('2026-12-07', 'x'), '');
assert.strictEqual(L.formatDate('2026-12-07'), '7 Dec 2026');
assert.strictEqual(L.formatDate('bad'), '');

// escaping
assert.strictEqual(L.escapeHtml('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
assert.strictEqual(L.escapeHtml(null), '');
console.log('quote-builder: all tests passed');
