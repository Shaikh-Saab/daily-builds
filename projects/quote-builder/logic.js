(function (root) {
  'use strict';

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  // Returns a finite number >= 0, or NaN when the text is not a plain non-negative number.
  function parseAmount(v) {
    if (typeof v === 'number') return isFinite(v) && v >= 0 ? v : NaN;
    var s = String(v == null ? '' : v).replace(/[,\s]/g, '');
    if (s === '') return NaN;
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }

  // 1234567.5 -> "12,34,567.50" (lakh grouping used in Pakistan)
  function groupLakh(n) {
    var fixed = round2(Math.abs(Number(n) || 0)).toFixed(2).split('.');
    var d = fixed[0], last3 = d.slice(-3), rest = d.slice(0, -3);
    if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
    return last3 + '.' + fixed[1];
  }

  function formatRs(n) {
    var v = Number(n) || 0;
    return (v < 0 && round2(v) !== 0 ? '-' : '') + 'Rs ' + groupLakh(v);
  }

  var ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
    'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function below100(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); }
  function below1000(n) {
    var h = Math.floor(n / 100), r = n % 100, out = [];
    if (h) out.push(ONES[h] + ' hundred');
    if (r) out.push(below100(r));
    return out.join(' ');
  }

  // Whole rupees in words using crore, lakh, thousand. Paisa are added as "and NN paisa".
  function rupeesInWords(amount) {
    var a = round2(Number(amount));
    if (!isFinite(a) || a < 0) return '';
    var rupees = Math.floor(a), paisa = Math.round((a - rupees) * 100);
    var parts = [];
    var crore = Math.floor(rupees / 10000000); rupees %= 10000000;
    var lakh = Math.floor(rupees / 100000); rupees %= 100000;
    var thou = Math.floor(rupees / 1000); rupees %= 1000;
    if (crore) parts.push(below1000(crore) + ' crore');
    if (lakh) parts.push(below100(lakh) + ' lakh');
    if (thou) parts.push(below100(thou) + ' thousand');
    if (rupees) parts.push(below1000(rupees));
    var text = (parts.length ? parts.join(' ') : 'zero') + ' rupees';
    if (paisa) text += ' and ' + below100(paisa) + ' paisa';
    return text.charAt(0).toUpperCase() + text.slice(1) + ' only';
  }

  // item: {description, qty, rate}. Returns {errors:[], total}
  function lineTotal(item) {
    var q = parseAmount(item && item.qty), r = parseAmount(item && item.rate);
    if (isNaN(q) || isNaN(r)) return NaN;
    return round2(q * r);
  }

  // opts: {items, discountPct, taxPct, advancePct}
  // Discount applies before tax. Tax is charged on the discounted subtotal.
  function computeQuote(opts) {
    opts = opts || {};
    var errors = [], subtotal = 0, used = 0, lines = [];
    (opts.items || []).forEach(function (it, i) {
      var blank = !String(it && it.description || '').trim() && String(it && it.qty || '').trim() === '' && String(it && it.rate || '').trim() === '';
      if (blank) return;
      used++;
      var t = lineTotal(it);
      if (!String(it.description || '').trim()) errors.push('Line ' + (i + 1) + ': add a description.');
      if (isNaN(t)) { errors.push('Line ' + (i + 1) + ': quantity and rate must be numbers, 0 or more.'); return; }
      subtotal += t;
      lines.push({ index: i, description: String(it.description || '').trim(), qty: parseAmount(it.qty), rate: parseAmount(it.rate), total: t });
    });
    if (!used) errors.push('Add at least one line item.');
    function pctField(v, label) {
      if (v === '' || v == null) return 0;
      var p = parseAmount(v);
      if (isNaN(p) || p > 100) { errors.push(label + ' must be a number from 0 to 100.'); return 0; }
      return p;
    }
    var disc = pctField(opts.discountPct, 'Discount'), tax = pctField(opts.taxPct, 'Tax'), adv = pctField(opts.advancePct, 'Advance');
    subtotal = round2(subtotal);
    var discount = round2(subtotal * disc / 100);
    var taxable = round2(subtotal - discount);
    var taxAmt = round2(taxable * tax / 100);
    var total = round2(taxable + taxAmt);
    var advance = round2(total * adv / 100);
    return {
      ok: errors.length === 0, errors: errors, lines: lines, subtotal: subtotal, discount: discount,
      taxable: taxable, tax: taxAmt, total: total, advance: advance, balance: round2(total - advance)
    };
  }

  // 'YYYY-MM-DD' + days -> 'YYYY-MM-DD'; '' when invalid
  function addDays(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    var n = parseAmount(days);
    if (!m || isNaN(n)) return '';
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return '';
    d.setUTCDate(d.getUTCDate() + Math.floor(n));
    return d.toISOString().slice(0, 10);
  }

  function formatDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return '';
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return +m[3] + ' ' + names[+m[2] - 1] + ' ' + m[1];
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var api = { round2: round2, parseAmount: parseAmount, groupLakh: groupLakh, formatRs: formatRs, rupeesInWords: rupeesInWords,
    lineTotal: lineTotal, computeQuote: computeQuote, addDays: addDays, formatDate: formatDate, escapeHtml: escapeHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QuoteLogic = api;
})(typeof self !== 'undefined' ? self : this);
