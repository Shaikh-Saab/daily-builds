(function (root) {
  'use strict';

  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function detectDelimiter(text) {
    var first = String(text).split(/\r?\n/)[0] || '';
    var best = ',', bestN = 0;
    [',', ';', '\t', '|'].forEach(function (d) {
      var n = first.split(d).length - 1;
      if (n > bestN) { best = d; bestN = n; }
    });
    return best;
  }

  // Returns {headers, rows} where rows are arrays of strings. Handles quotes, escaped quotes and newlines in quotes.
  function parseCSV(text) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    if (!text.trim()) return { headers: [], rows: [] };
    var d = detectDelimiter(text), out = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === d) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.some(function (x) { return x.trim() !== ''; })) out.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.some(function (x) { return x.trim() !== ''; })) out.push(row);
    if (!out.length) return { headers: [], rows: [] };
    var headers = out[0].map(function (h, k) { return h.trim() || 'Column ' + (k + 1); });
    return { headers: headers, rows: out.slice(1) };
  }

  // "Rs 12,500", "12,500.50", "(300)", "-45" -> number, otherwise null
  function parseNumber(s) {
    if (typeof s === 'number') return isFinite(s) ? s : null;
    var t = String(s == null ? '' : s).trim();
    if (!t) return null;
    var neg = /^\(.*\)$/.test(t);
    t = t.replace(/^(rs\.?|pkr)\s*/i, '').replace(/[()\s]/g, '').replace(/,/g, '');
    if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
    var n = parseFloat(t);
    return neg ? -n : n;
  }

  // Returns "YYYY-MM-DD" or null. Day first for dd/mm/yyyy (Pakistani convention).
  function parseDate(s) {
    var t = String(s == null ? '' : s).trim(), m, y, mo, d;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(t))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
    else if ((m = /^(\d{1,2})[\s\-]([A-Za-z]{3})[A-Za-z]*[\s\-,]+(\d{4})/.exec(t))) { d = +m[1]; mo = MON[m[2].toLowerCase()]; y = +m[3]; }
    else return null;
    if (!mo || mo > 12 || d < 1 || y < 1900 || y > 2100) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
  }

  // Guess which columns hold dates, amounts and categories.
  function detectColumns(headers, rows) {
    var sample = rows.slice(0, 200), res = { date: -1, value: -1, category: -1 }, best = { value: 0 };
    headers.forEach(function (h, i) {
      var vals = sample.map(function (r) { return (r[i] || '').trim(); }).filter(Boolean);
      if (!vals.length) return;
      var dates = vals.filter(function (v) { return parseDate(v); }).length / vals.length;
      var nums = vals.filter(function (v) { return parseNumber(v) !== null; }).length / vals.length;
      var uniq = new Set(vals).size;
      if (dates >= 0.8 && res.date < 0) res.date = i;
      else if (nums >= 0.8) {
        var score = nums + (/amount|total|sales?|revenue|price|rs|pkr|value/i.test(h) ? 1 : 0) + (/id|no\.?$|qty|quantity/i.test(h) ? -1 : 0);
        if (!best.score || score > best.score) { best.score = score; res.value = i; }
      } else if (uniq <= Math.max(12, vals.length / 2) && res.category < 0) res.category = i;
    });
    return res;
  }

  function monthKey(day) { return day.slice(0, 7); }

  // opts: {date, value, category} column indexes (-1 = none)
  function summarise(rows, opts) {
    var used = 0, skipped = 0, total = 0, min = null, max = null, byMonth = {}, byCat = {};
    rows.forEach(function (r) {
      var v = parseNumber(r[opts.value]);
      if (v === null) { skipped++; return; }
      used++; total += v;
      if (min === null || v < min) min = v;
      if (max === null || v > max) max = v;
      if (opts.date >= 0) {
        var day = parseDate(r[opts.date]);
        if (day) byMonth[monthKey(day)] = (byMonth[monthKey(day)] || 0) + v;
      }
      if (opts.category >= 0) {
        var k = (r[opts.category] || '').trim() || '(blank)';
        byCat[k] = (byCat[k] || 0) + v;
      }
    });
    var months = Object.keys(byMonth).sort().map(function (k) { return { key: k, total: round(byMonth[k]) }; });
    var cats = Object.keys(byCat).map(function (k) { return { key: k, total: round(byCat[k]) }; })
      .sort(function (a, b) { return b.total - a.total || (a.key < b.key ? -1 : 1); });
    var change = null;
    if (months.length >= 2) {
      var a = months[months.length - 2].total, b = months[months.length - 1].total;
      change = a > 0 ? Math.round(((b - a) / a) * 1000) / 10 : null;
    }
    return {
      rows: used, skipped: skipped, total: round(total), average: used ? round(total / used) : 0,
      min: min, max: max, months: months, categories: cats, lastMonthChange: change,
      bestMonth: months.length ? months.reduce(function (p, c) { return c.total > p.total ? c : p; }) : null,
      topShare: cats.length && total > 0 ? Math.round((cats[0].total / total) * 1000) / 10 : 0
    };
  }

  function round(n) { return Math.round(n * 100) / 100; }

  function fmtRs(n) {
    if (n == null || !isFinite(n)) return 'Rs 0';
    var neg = n < 0, a = Math.abs(Math.round(n)), s = String(a), last = s.slice(-3), rest = s.slice(0, -3);
    if (rest) last = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last;
    return (neg ? '-' : '') + 'Rs ' + last;
  }

  function monthLabel(key) {
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var p = key.split('-');
    return names[+p[1] - 1] + ' ' + p[0].slice(2);
  }

  var api = { esc: esc, parseCSV: parseCSV, parseNumber: parseNumber, parseDate: parseDate, detectColumns: detectColumns, summarise: summarise, fmtRs: fmtRs, monthLabel: monthLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CsvLogic = api;
})(typeof self !== 'undefined' ? self : this);
