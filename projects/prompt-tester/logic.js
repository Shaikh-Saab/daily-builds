(function (root) {
  'use strict';

  var VAR_RE = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

  function extractVars(template) {
    var seen = [], m;
    var re = new RegExp(VAR_RE.source, 'g');
    var t = String(template == null ? '' : template);
    while ((m = re.exec(t)) !== null) if (seen.indexOf(m[1]) < 0) seen.push(m[1]);
    return seen;
  }

  // Returns { text, missing: [names with no or empty value] }
  function fillTemplate(template, values) {
    values = values || {};
    var missing = [];
    var text = String(template == null ? '' : template).replace(new RegExp(VAR_RE.source, 'g'), function (all, name) {
      var v = Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]).trim() : '';
      if (v === '') { if (missing.indexOf(name) < 0) missing.push(name); return all; }
      return v;
    });
    return { text: text, missing: missing };
  }

  // Test cases: blocks separated by a blank line, each line "name: value".
  // The optional line "case: Label" names the case. Returns { cases, errors }.
  function parseCases(text) {
    var cases = [], errors = [];
    var blocks = String(text == null ? '' : text).replace(/\r/g, '').split(/\n\s*\n/);
    blocks.forEach(function (block) {
      if (block.trim() === '') return;
      var values = {}, label = '', n = 0;
      block.split('\n').forEach(function (line) {
        if (line.trim() === '') return;
        var i = line.indexOf(':');
        if (i < 1) { errors.push('Line "' + line.trim().slice(0, 40) + '" needs the form name: value'); return; }
        var k = line.slice(0, i).trim(), v = line.slice(i + 1).trim();
        if (k.toLowerCase() === 'case') label = v; else { values[k] = v; n++; }
      });
      if (n > 0) cases.push({ label: label || 'Case ' + (cases.length + 1), values: values });
    });
    return { cases: cases, errors: errors };
  }

  function estimateTokens(text) {
    var t = String(text == null ? '' : text).trim();
    return t === '' ? 0 : Math.ceil(t.length / 4);
  }

  var CHECKS = [
    { id: 'role', label: 'Says who the AI is', hint: 'Start with "You are a polite support agent for a Lahore clothing shop."', re: /\b(you are|act as|your role|you're)\b/i },
    { id: 'task', label: 'States a clear task', hint: 'Use a plain action word such as write, summarise, reply, classify or list.', re: /\b(write|summari[sz]e|reply|respond|draft|translate|classify|extract|list|explain|create|rewrite|answer|compare|suggest|check|calculate)\b/i },
    { id: 'audience', label: 'Names the audience or situation', hint: 'Say who reads the answer, for example "a customer who received a damaged parcel".', re: /\b(customer|client|audience|reader|buyer|supplier|staff|team|student|patient|for an? |for the )/i },
    { id: 'format', label: 'Describes the output format', hint: 'Ask for bullets, a table, JSON, a numbered list or a short email.', re: /\b(format|bullet|table|json|numbered|paragraph|sentence|subject line|email|list|heading)s?\b/i },
    { id: 'length', label: 'Sets a length limit', hint: 'Add "under 80 words" or "at most 5 bullets".', re: /\b(\d+\s*(words?|sentences?|bullets?|lines?|characters?|points?|paragraphs?)|under \d+|at most \d+|max(imum)? (of )?\d+|no more than \d+)\b/i },
    { id: 'tone', label: 'Sets the tone', hint: 'Say polite, formal, friendly or plain language.', re: /\b(tone|polite|formal|friendly|professional|simple|plain|warm|firm|respectful)\b/i },
    { id: 'rules', label: 'Gives at least one rule', hint: 'Add a limit such as "Do not promise refunds" or "Use only the facts given".', re: /\b(do not|don't|never|avoid|only|must not|must|always)\b/i },
    { id: 'example', label: 'Includes an example', hint: 'Paste one short sample answer so the AI copies the style.', re: /\b(example|for instance|e\.g\.|sample|such as)\b/i }
  ];

  // opts: { required: [phrases that must appear], banned: [phrases that must not appear], maxTokens }
  function scorePrompt(text, opts) {
    opts = opts || {};
    var t = String(text == null ? '' : text);
    var items = [];
    if (t.trim() === '') return { items: items, passed: 0, total: 0, percent: 0, grade: 'Empty', tokens: 0 };
    CHECKS.forEach(function (c) { items.push({ id: c.id, label: c.label, pass: c.re.test(t), hint: c.hint }); });
    var left = extractVars(t);
    items.push({ id: 'filled', label: 'No {{variable}} left empty', pass: left.length === 0, hint: left.length ? 'Still empty: ' + left.join(', ') : '' });
    var tokens = estimateTokens(t), cap = Number(opts.maxTokens) > 0 ? Number(opts.maxTokens) : 600;
    items.push({ id: 'short', label: 'Short enough (under ' + cap + ' tokens)', pass: tokens <= cap, hint: 'Trim background that the answer does not need.' });
    cleanList(opts.required).forEach(function (p) {
      items.push({ id: 'req:' + p, label: 'Contains "' + p + '"', pass: t.toLowerCase().indexOf(p.toLowerCase()) >= 0, hint: 'Your own must-have phrase.' });
    });
    cleanList(opts.banned).forEach(function (p) {
      items.push({ id: 'ban:' + p, label: 'Does not contain "' + p + '"', pass: t.toLowerCase().indexOf(p.toLowerCase()) < 0, hint: 'Your own banned phrase.' });
    });
    var passed = items.filter(function (i) { return i.pass; }).length;
    var percent = Math.round(passed / items.length * 100);
    return { items: items, passed: passed, total: items.length, percent: percent, grade: gradeFor(percent), tokens: tokens };
  }

  function cleanList(v) {
    if (typeof v === 'string') v = v.split(',');
    if (!Array.isArray(v)) return [];
    return v.map(function (x) { return String(x).trim(); }).filter(function (x) { return x !== ''; });
  }

  function gradeFor(p) {
    return p >= 85 ? 'Strong' : p >= 65 ? 'Decent' : p >= 40 ? 'Weak' : 'Poor';
  }

  // Scores a template over every case. Returns rows plus the average percent.
  function runCases(template, cases, opts) {
    var rows = (cases || []).map(function (c) {
      var f = fillTemplate(template, c.values);
      var s = scorePrompt(f.text, opts);
      return { label: c.label, text: f.text, missing: f.missing, score: s };
    });
    var avg = rows.length ? Math.round(rows.reduce(function (a, r) { return a + r.score.percent; }, 0) / rows.length) : 0;
    return { rows: rows, average: avg };
  }

  // Compares two averages. Returns { winner: 'A'|'B'|'tie', diff }.
  function compareVersions(a, b) {
    var d = Math.round((Number(b) || 0) - (Number(a) || 0));
    return { winner: d === 0 ? 'tie' : d > 0 ? 'B' : 'A', diff: Math.abs(d) };
  }

  var api = { extractVars: extractVars, fillTemplate: fillTemplate, parseCases: parseCases, estimateTokens: estimateTokens, scorePrompt: scorePrompt, runCases: runCases, compareVersions: compareVersions, CHECKS: CHECKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PromptLogic = api;
})(typeof self !== 'undefined' ? self : this);
