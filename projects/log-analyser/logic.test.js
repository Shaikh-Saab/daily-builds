var assert = require('assert');
var L = require('./logic.js');

var a = '203.0.113.5 - - [05/Dec/2026:10:15:32 +0500] "GET /shop/cart?id=4 HTTP/1.1" 200 5120 "-" "Mozilla/5.0" 0.231';
var p = L.parseLine(a);
assert.strictEqual(p.ip, '203.0.113.5');
assert.strictEqual(p.path, '/shop/cart');
assert.strictEqual(p.status, 200);
assert.strictEqual(p.hour, 10);
assert.strictEqual(p.day, '2026-12-05');
assert.strictEqual(p.seconds, 0.231);
// no time field: the agent string must not be read as a time
var b = L.parseLine('203.0.113.6 - - [05/Dec/2026:10:15:32 +0500] "POST /pay HTTP/1.1" 500 - "-" "Agent"');
assert.strictEqual(b.seconds, null);
assert.strictEqual(b.bytes, 0);
// common format with no referer or agent
assert.strictEqual(L.parseLine('1.2.3.4 - - [01/Jan/2026:00:00:01 +0000] "GET / HTTP/1.0" 404 12').status, 404);
// invalid
assert.strictEqual(L.parseLine('garbage'), null);
assert.strictEqual(L.parseLine(''), null);
assert.strictEqual(L.parseLine(null), null);
assert.strictEqual(L.parseLine('1.2.3.4 - - [01/Foo/2026:00:00:01 +0000] "GET / HTTP/1.0" 404 12'), null);

var log = [
  a,
  '203.0.113.5 - - [05/Dec/2026:10:20:00 +0500] "GET /shop/cart HTTP/1.1" 200 100 "-" "UA" 2.5',
  '203.0.113.7 - - [05/Dec/2026:10:50:00 +0500] "GET /missing HTTP/1.1" 404 100 "-" "UA" 0.01',
  '203.0.113.7 - - [05/Dec/2026:11:00:00 +0500] "POST /pay HTTP/1.1" 502 100 "-" "UA" 3.0',
  'not a log line'
].join('\r\n');
var r = L.analyse(log, { slowSeconds: 1 });
assert.strictEqual(r.requests, 4);
assert.strictEqual(r.skipped, 1);
assert.strictEqual(r.totalLines, 5);
assert.strictEqual(r.classes['2xx'], 2);
assert.strictEqual(r.classes['4xx'], 1);
assert.strictEqual(r.classes['5xx'], 1);
assert.strictEqual(r.errorRate, 50);
assert.strictEqual(r.serverErrorRate, 25);
assert.strictEqual(r.peak.hour, '2026-12-05 10:00');
assert.strictEqual(r.peak.count, 3);
assert.strictEqual(r.hasTimes, true);
assert.strictEqual(r.slowRequests.length, 2);
assert.strictEqual(r.slowest.path, '/pay');
assert.strictEqual(r.topIps[0].key, '203.0.113.5');
assert.strictEqual(r.errorPaths[0].count, 1);
assert.strictEqual(r.bytes, 5420);
assert.ok(/4 requests, 50%/.test(L.plainSummary(r)));

// slow threshold default and invalid
assert.strictEqual(L.analyse(log, { slowSeconds: -3 }).slowSeconds, 1);
assert.strictEqual(L.analyse(log, { slowSeconds: 5 }).slowRequests.length, 0);
// empty and zero
var e = L.analyse('');
assert.strictEqual(e.requests, 0);
assert.strictEqual(e.errorRate, 0);
assert.strictEqual(e.peak, null);
assert.strictEqual(L.analyse(null).requests, 0);
assert.strictEqual(L.analyse('junk\nmore junk').requests, 0);
assert.ok(/No readable/.test(L.plainSummary(e)));
assert.ok(/No readable/.test(L.plainSummary(null)));
// no times at all
assert.strictEqual(L.analyse(b ? '203.0.113.6 - - [05/Dec/2026:10:15:32 +0500] "POST /pay HTTP/1.1" 500 - "-" "Agent"' : '').hasTimes, false);
// escaping
assert.strictEqual(L.esc('<img src=x onerror="1">&'), '&lt;img src=x onerror=&quot;1&quot;&gt;&amp;');
assert.strictEqual(L.esc(null), '');
console.log('all tests passed');
