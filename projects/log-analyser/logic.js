(function (root) {
  'use strict';

  var MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  // ip - user [dd/Mon/yyyy:hh:mm:ss +zzzz] "METHOD path PROTO" status bytes ["referer" "agent"] [seconds]
  var LINE = /^(\S+) \S+ \S+ \[(\d{1,2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-]\d{4})\] "([A-Z]+) (\S+)(?: [^"]*)?" (\d{3}) (\d+|-)(.*)$/;

  function parseLine(line) {
    var m = LINE.exec(String(line == null ? '' : line).trim());
    if (!m || MONTHS[m[3]] === undefined) return null;
    var rest = m[13] || '';
    var secs = null;
    var t = /(?:^|\s)(\d+(?:\.\d+)?)\s*$/.exec(rest);
    if (t && !/"\s*$/.test(rest.slice(0, t.index + 1))) secs = parseFloat(t[1]);
    else if (t && /"\s+\d+(?:\.\d+)?\s*$/.test(rest)) secs = parseFloat(t[1]);
    var path = m[10].split('?')[0] || '/';
    return {
      ip: m[1], day: m[4] + '-' + pad(MONTHS[m[3]] + 1) + '-' + pad(+m[2]), hour: +m[5],
      method: m[9], path: path, status: +m[11], bytes: m[12] === '-' ? 0 : +m[12], seconds: secs
    };
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function topN(map, n) {
    return Object.keys(map).map(function (k) { return { key: k, count: map[k] }; })
      .sort(function (a, b) { return b.count - a.count || (a.key < b.key ? -1 : 1); }).slice(0, n);
  }

  function pct(a, b) { return b > 0 ? Math.round((a / b) * 1000) / 10 : 0; }

  function analyse(text, opts) {
    opts = opts || {};
    var slow = typeof opts.slowSeconds === 'number' && opts.slowSeconds > 0 ? opts.slowSeconds : 1;
    var lines = String(text == null ? '' : text).split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
    var r = {
      totalLines: lines.length, parsed: 0, skipped: 0, requests: 0, bytes: 0,
      classes: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0, other: 0 },
      errorRate: 0, serverErrorRate: 0, hasTimes: false, slowSeconds: slow,
      slowRequests: [], slowest: null, avgSeconds: 0,
      hours: [], peak: null, topPaths: [], errorPaths: [], topIps: [], firstDay: '', lastDay: ''
    };
    var hours = {}, paths = {}, errPaths = {}, ips = {}, slowMap = {}, timeSum = 0, timeCount = 0, bad = [];
    lines.forEach(function (line, i) {
      var e = parseLine(line);
      if (!e) { r.skipped++; if (bad.length < 3) bad.push({ line: i + 1, text: line.slice(0, 120) }); return; }
      r.parsed++; r.requests++; r.bytes += e.bytes;
      var c = e.status >= 200 && e.status < 300 ? '2xx' : e.status >= 300 && e.status < 400 ? '3xx' : e.status >= 400 && e.status < 500 ? '4xx' : e.status >= 500 && e.status < 600 ? '5xx' : 'other';
      r.classes[c]++;
      var hk = e.day + ' ' + pad(e.hour) + ':00';
      hours[hk] = (hours[hk] || 0) + 1;
      paths[e.path] = (paths[e.path] || 0) + 1;
      ips[e.ip] = (ips[e.ip] || 0) + 1;
      if (e.status >= 400) { var k = e.status + ' ' + e.path; errPaths[k] = (errPaths[k] || 0) + 1; }
      if (!r.firstDay || e.day < r.firstDay) r.firstDay = e.day;
      if (!r.lastDay || e.day > r.lastDay) r.lastDay = e.day;
      if (e.seconds !== null) {
        r.hasTimes = true; timeSum += e.seconds; timeCount++;
        if (e.seconds >= slow) {
          var s = slowMap[e.path] || (slowMap[e.path] = { path: e.path, count: 0, total: 0, max: 0 });
          s.count++; s.total += e.seconds; if (e.seconds > s.max) s.max = e.seconds;
        }
        if (!r.slowest || e.seconds > r.slowest.seconds) r.slowest = { path: e.path, seconds: e.seconds };
      }
    });
    r.badSamples = bad;
    r.errorRate = pct(r.classes['4xx'] + r.classes['5xx'], r.requests);
    r.serverErrorRate = pct(r.classes['5xx'], r.requests);
    r.avgSeconds = timeCount ? Math.round((timeSum / timeCount) * 1000) / 1000 : 0;
    r.hours = Object.keys(hours).sort().map(function (k) { return { hour: k, count: hours[k] }; });
    r.peak = r.hours.length ? r.hours.reduce(function (a, b) { return b.count > a.count ? b : a; }) : null;
    r.topPaths = topN(paths, 5);
    r.errorPaths = topN(errPaths, 5);
    r.topIps = topN(ips, 5);
    r.slowRequests = Object.keys(slowMap).map(function (k) {
      var s = slowMap[k]; return { path: s.path, count: s.count, avg: Math.round((s.total / s.count) * 100) / 100, max: s.max };
    }).sort(function (a, b) { return b.count - a.count || b.max - a.max; }).slice(0, 5);
    return r;
  }

  function plainSummary(r) {
    if (!r || !r.requests) return 'No readable requests were found.';
    var out = [];
    out.push(r.requests + ' requests, ' + r.errorRate + '% failed (' + r.classes['4xx'] + ' client errors, ' + r.classes['5xx'] + ' server errors).');
    if (r.peak) out.push('Busiest hour: ' + r.peak.hour + ' with ' + r.peak.count + ' requests.');
    if (r.hasTimes) out.push('Average response ' + r.avgSeconds + 's; ' + r.slowRequests.reduce(function (a, s) { return a + s.count; }, 0) + ' requests took ' + r.slowSeconds + 's or more.');
    return out.join(' ');
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  var api = { parseLine: parseLine, analyse: analyse, plainSummary: plainSummary, esc: esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LogLogic = api;
})(typeof self !== 'undefined' ? self : this);
