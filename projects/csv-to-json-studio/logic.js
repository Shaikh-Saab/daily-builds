(function (root) {
  'use strict';

  function detectDelimiter(text) {
    var first = String(text || '').split(/\r?\n/).find(function (l) { return l.trim() !== ''; }) || '';
    var best = ',', bestN = 0;
    [',', ';', '\t', '|'].forEach(function (d) {
      var n = first.split(d).length - 1;
      if (n > bestN) { best = d; bestN = n; }
    });
    return best;
  }

  // Returns { rows, error }. Handles quotes, escaped quotes, CRLF, newlines inside quotes.
  function parseCSV(text, delimiter) {
    text = String(text == null ? '' : text).replace(/^﻿/, '');
    var d = delimiter || detectDelimiter(text);
    var rows = [], row = [], cell = '', inQ = false, i = 0, line = 1, quoteLine = 0;
    for (; i < text.length; i++) {
      var c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else { if (c === '\n') line++; cell += c; }
      } else if (c === '"' && cell === '') { inQ = true; quoteLine = line; }
      else if (c === d) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = ''; line++;
      } else cell += c;
    }
    if (inQ) return { rows: [], error: 'A quote opened on line ' + quoteLine + ' is never closed.' };
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    rows = rows.filter(function (r) { return !(r.length === 1 && r[0].trim() === ''); });
    return { rows: rows, error: null, delimiter: d };
  }

  // Checks a parsed table (first row = headers). Returns a list of {level, message}.
  function validateTable(rows) {
    var issues = [];
    if (!rows || rows.length === 0) return [{ level: 'error', message: 'No data found.' }];
    var head = rows[0].map(function (h) { return h.trim(); });
    var seen = {};
    head.forEach(function (h, i) {
      if (h === '') issues.push({ level: 'error', message: 'Column ' + (i + 1) + ' has no header.' });
      else if (seen[h.toLowerCase()]) issues.push({ level: 'error', message: 'Header "' + h + '" appears more than once.' });
      seen[h.toLowerCase()] = true;
    });
    if (rows.length === 1) issues.push({ level: 'warn', message: 'Only a header row, no data rows.' });
    var ragged = [], blanks = 0, dupes = 0, keys = {};
    for (var r = 1; r < rows.length; r++) {
      if (rows[r].length !== head.length) ragged.push(r + 1);
      rows[r].forEach(function (v) { if (v.trim() === '') blanks++; });
      var k = JSON.stringify(rows[r]);
      if (keys[k]) dupes++;
      keys[k] = true;
    }
    if (ragged.length) issues.push({ level: 'error', message: 'Row' + (ragged.length > 1 ? 's' : '') + ' ' + ragged.slice(0, 8).join(', ') + (ragged.length > 8 ? ' and ' + (ragged.length - 8) + ' more' : '') + ' ' + (ragged.length > 1 ? 'have' : 'has') + ' a different number of columns than the header (' + head.length + ').' });
    if (dupes) issues.push({ level: 'warn', message: dupes + ' duplicate row' + (dupes > 1 ? 's' : '') + ' found.' });
    if (blanks) issues.push({ level: 'warn', message: blanks + ' empty cell' + (blanks > 1 ? 's' : '') + '.' });
    return issues;
  }

  // Turns a text cell into a number, boolean or null when it clearly is one.
  // Keeps leading zeros (phone numbers, CNIC, codes) as text.
  function inferValue(s) {
    var t = String(s).trim();
    if (t === '') return null;
    if (/^(true|false)$/i.test(t)) return t.toLowerCase() === 'true';
    if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(t)) return Number(t);
    return s;
  }

  function csvToObjects(rows, infer) {
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, i) {
        var v = r[i] === undefined ? '' : r[i];
        o[h] = infer ? inferValue(v) : v;
      });
      return o;
    });
  }

  // Returns { data, error }: always an array of objects.
  function parseJSONInput(text) {
    var v;
    if (String(text || '').trim() === '') return { data: [], error: 'Paste some JSON first.' };
    try { v = JSON.parse(text); } catch (e) { return { data: [], error: 'This is not valid JSON: ' + e.message }; }
    if (!Array.isArray(v)) {
      if (v && typeof v === 'object') v = [v];
      else return { data: [], error: 'Expected a list of records or one record.' };
    }
    for (var i = 0; i < v.length; i++) {
      if (v[i] === null || typeof v[i] !== 'object' || Array.isArray(v[i])) return { data: [], error: 'Item ' + (i + 1) + ' is not a record (an object with named fields).' };
    }
    return { data: v, error: null };
  }

  function csvCell(v, d) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') v = JSON.stringify(v);
    var s = String(v);
    if (s.indexOf(d) >= 0 || /["\r\n]/.test(s) || /^\s|\s$/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function objectsToCSV(data, delimiter) {
    var d = delimiter || ',';
    var cols = [];
    data.forEach(function (o) { Object.keys(o).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    var lines = [cols.map(function (c) { return csvCell(c, d); }).join(d)];
    data.forEach(function (o) { lines.push(cols.map(function (c) { return csvCell(o[c], d); }).join(d)); });
    return cols.length ? lines.join('\n') : '';
  }

  // Summary per column: type counts and empties.
  function profile(data) {
    var cols = [];
    data.forEach(function (o) { Object.keys(o).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    return cols.map(function (c) {
      var p = { name: c, filled: 0, empty: 0, numbers: 0, text: 0, sum: 0 };
      data.forEach(function (o) {
        var v = o[c];
        if (v === null || v === undefined || v === '') p.empty++;
        else { p.filled++; if (typeof v === 'number') { p.numbers++; p.sum += v; } else p.text++; }
      });
      return p;
    });
  }

  var api = { detectDelimiter: detectDelimiter, parseCSV: parseCSV, validateTable: validateTable, inferValue: inferValue, csvToObjects: csvToObjects, parseJSONInput: parseJSONInput, objectsToCSV: objectsToCSV, profile: profile };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.StudioLogic = api;
})(typeof self !== 'undefined' ? self : this);
