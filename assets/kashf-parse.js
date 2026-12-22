/* ============================================================
   كشف / Kashf — bank statement parsing engine (browser only)
   No network calls. Everything runs on the user's device.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------------- text utilities ---------------- */

  var AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var BIDI_RE = /[\u200B-\u200F\u061C\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g;

  function nfkc(s) { try { return s.normalize('NFKC'); } catch (e) { return s; } }
  // Arabic-Indic separators behave like their ASCII twins: ٫ decimal, ٬ thousands, ، comma
  var AR_SEP_RE = /[\u066B\uFE52\uFF0E]/g, AR_THOU_RE = /[\u066C\uFE50\uFF0C\u060C]/g;
  function clean(s) {
    return nfkc(String(s == null ? '' : s))
      .replace(BIDI_RE, '')
      .replace(AR_SEP_RE, '.')
      .replace(AR_THOU_RE, ',')
      .replace(/\u00A0/g, ' ');
  }
  function hasArabic(s) { return AR_RE.test(s); }
  function squash(s) { return clean(s).replace(/\s+/g, ' ').trim(); }

  var AR_DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function normAr(s) {
    return clean(s)
      .replace(AR_DIAC, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u06CC/g, '\u064A')
      .replace(/\u06A9/g, '\u0643')
      .replace(/\u0629/g, '\u0647');
  }
  function normKey(s) {
    return normAr(s).toLowerCase().replace(/[\s]+/g, ' ').replace(/^[\s.:*\-]+|[\s.:*\-]+$/g, '').trim();
  }

  function toLatinDigits(s) {
    return String(s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  /* ---------------- field aliases ---------------- */

  var ALIASES = {
    date: ['transaction date', 'transactions date', 'value date', 'posting date', 'post date', 'txn date',
      'date of transaction', 'process date', 'date',
      'تاريخ العمليه', 'تاريخ المعامله', 'تاريخ القيد', 'تاريخ الحركه', 'تاريخ التحويل', 'التاريخ', 'تاريخ'],
    description: ['transaction description', 'transaction details', 'transaction detail', 'description of transaction',
      'description', 'descriptions', 'details', 'detail', 'particulars', 'narrative', 'narration', 'remarks',
      'transaction', 'statement details',
      'البيان/التفاصيل', 'بيان العمليه', 'وصف العمليه', 'تفاصيل العمليه', 'البيان', 'التفاصيل', 'الوصف', 'بيان', 'شرح'],
    debit: ['debit amount', 'withdrawal amount', 'debit (dr)', 'debits', 'debit', 'withdrawals', 'withdrawal',
      'paid out', 'money out', 'amount debited', 'payments', 'payment',
      'مدين (سحب)', 'المبالغ المدينه', 'مدين', 'مدينه', 'سحوبات', 'مسحوبات', 'السحوبات', 'خصم', 'مدفوعات', 'صادر'],
    credit: ['credit amount', 'deposit amount', 'credit (cr)', 'credits', 'credit', 'deposits', 'deposit',
      'paid in', 'money in', 'amount credited', 'receipts',
      'دائن (ايداع)', 'المبالغ الدائنه', 'دائن', 'دائنه', 'ايداعات', 'الايداعات', 'ايداع', 'اضافه', 'مقبوضات', 'وارد'],
    balance: ['running balance', 'closing balance', 'available balance', 'balance (aed)', 'balance (sar)',
      'balance', 'الرصيد المتوفر', 'الرصيد المستحق', 'الرصيد', 'رصيد'],
    direction: ['dr/cr', 'd/c', 'debit/credit', 'cr/dr', 'transaction type', 'type',
      'نوع العمليه', 'نوع الحركه', 'مدين/دائن', 'نوع'],
    amount: ['transaction amount', 'amount (aed)', 'amount (sar)', 'amount', 'المبلغ', 'قيمه العمليه', 'القيمه'],
    reference: ['cheque no', 'check no', 'reference no', 'reference', 'ref no', 'ref', 'المرجع', 'رقم العمليه', 'رقم الشيك']
  };

  var ALIAS_INDEX = [];
  (function buildAliasIndex() {
    Object.keys(ALIASES).forEach(function (f) {
      ALIASES[f].forEach(function (a) { ALIAS_INDEX.push({ a: normKey(a), f: f }); });
    });
    ALIAS_INDEX.sort(function (x, y) { return y.a.length - x.a.length; });
  })();

  function classifyHeader(text) {
    var k = normKey(text);
    if (!k || k.length > 40) return null;
    for (var i = 0; i < ALIAS_INDEX.length; i++) {
      var e = ALIAS_INDEX[i];
      if (k === e.a) return e.f;
      if (k.indexOf(e.a) !== -1) return e.f;          // cell contains the alias
      if (e.a.indexOf(k) !== -1 && k.length >= 0.7 * e.a.length && k.length >= 4) return e.f; // alias contains the cell
    }
    return null;
  }

  /* ---------------- amounts & dates ---------------- */

  var CUR_RE = /(SAR|AED|USD|EGP|KWD|QAR|BHD|OMR|JOD|ريال|درهم|دينار|جنيه|ر\.س|ج\.م|ر\.ق|د\.إ|\$|£|€)/gi;

  // Some PDF writers emit Arabic-Indic numbers in visual order, which reverses the
  // digit groups: "١٨٬٤٥٠٫٠٠" arrives as "٠٠٫٤٥٠٬١٨". Rebuild the logical order.
  var AR_REVERSED = false;
  function setArReversed(v) { AR_REVERSED = !!v; }

  function unReverseArAmount(raw) {
    var s0 = String(raw == null ? '' : raw);
    if (!/[\u0660-\u0669]/.test(s0)) return s0;
    var t0 = s0.replace(/\s|\u00A0/g, '');
    var firstDot = t0.indexOf('.'), firstComma = t0.indexOf(',');
    if (AR_REVERSED) {
      if (!/^[\u0660-\u0669]+(?:[.,][\u0660-\u0669]+)+$/.test(t0)) return s0;
      var ps = t0.split(/[.,]/).reverse();
      var dc = ps.pop();
      return ps.join(',') + '.' + dc;
    }
    if (firstDot === -1 || firstComma === -1) return s0;
    if (firstDot > firstComma) return s0;               // already 1,234.56
    if (!/^[\u0660-\u0669]+(?:[.,][\u0660-\u0669]+)+$/.test(t0)) return s0;
    var parts = t0.split(/[.,]/).reverse();
    var dec = parts.pop();
    return parts.join(',') + '.' + dec;
  }

  function parseAmount(raw) {
    if (raw == null) return null;
    raw = unReverseArAmount(raw);
    var t = toLatinDigits(clean(raw)).replace(/[\s\u00A0]/g, '');
    if (!t) return null;
    var neg = false, dir = null;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    var mDir = t.match(/(CR|DR)$/i);
    if (mDir) { dir = mDir[1].toUpperCase() === 'CR' ? 'credit' : 'debit'; t = t.slice(0, -2); }
    t = t.replace(CUR_RE, '');
    if (/-$/.test(t)) { neg = true; t = t.slice(0, -1); }
    if (t.charAt(0) === '-') { neg = true; t = t.slice(1); }
    if (t.charAt(0) === '+') t = t.slice(1);
    var hasC = t.indexOf(',') !== -1, hasD = t.indexOf('.') !== -1;
    if (hasC && hasD) {
      if (t.lastIndexOf(',') > t.lastIndexOf('.')) t = t.replace(/\./g, '').replace(/,/g, '.');
      else t = t.replace(/,/g, '');
    } else if (hasC) {
      var parts = t.split(',');
      if (parts.length === 2 && parts[1].length === 2 && parts[0].length <= 4) t = parts[0] + '.' + parts[1];
      else t = t.replace(/,/g, '');
    }
    // amounts printed without the leading zero (".74", ",50") are still numbers
    if (/^[.,]\d+$/.test(t)) t = '0' + t.replace(',', '.');
    if (/^\d+[.,]$/.test(t)) t = t.slice(0, -1);
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    var v = parseFloat(t);
    if (!isFinite(v)) return null;
    return { value: Math.round((neg ? -v : v) * 100) / 100, dir: dir };
  }

  function isNumericCell(text) {
    var t = toLatinDigits(clean(text)).replace(/[\s\u00A0]/g, '');
    if (!t || !/\d/.test(t)) return false;
    return /^([$£€])?[-(]?[\d.,]+\)?((CR|DR)|(SAR|AED|USD|EGP|KWD|QAR|BHD|OMR|JOD)|(ريال|درهم|دينار|جنيه|ر\.س|ج\.م))?([$£€])?$/i.test(t);
  }

  var MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
    january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
  };
  var AR_MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 5, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };

  function mkDate(y, m, d) {
    if (y < 100) y += y < 70 ? 2000 : 1900;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return null;
    return { y: y, m: m, d: d, iso: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0') };
  }

  // dayFirst: true => DD/MM/YYYY (Gulf default), false => MM/DD/YYYY
  /* ---------------- Hijri (Umm al-Qura) -> Gregorian ----------------
     Saudi statements print dates in the Hijri calendar, sometimes alone. The month
     lengths below are the Umm al-Qura calendar (the one Saudi banks print), 1400-1500 AH,
     '1' = 30 days and '0' = 29, with the day number of 1 Muharram 1400 as an offset from
     1970-01-01. A Hijri date is turned into the Gregorian date it names; nothing is guessed
     when the date falls outside the table. */
  var HIJRI_LO = 1400, HIJRI_BASE = 3610;
  var HIJRI_LEN = '110100101011010101001010111010100101011101010010011011101001001101101010101010101101010101010101101010100101101101010010101110101001010110110100100110111010010011011011001001011101010100101101101010100101101011010100101011101010010101101101010010111101001000111101100100011101101010010101101101001010101101011010010101101101001010110110100100111011010010011011011001010101011010101001011101010100101101101010010101101100101010101101010101010101101100101001101110010010101110101001010111010100101011011010010101011010101010101011010110010101011101001001011101100100101110101010010110110101001010110110101001010110110100101010111010010101011100101010011101010101001101011010100101011101010010011011101001001101110100100110110101010011010110101010101010101101010010110110101001010111010100100111101010010101101101001010101101010101001101101100100110101110010010110110101010010110101101001010110110100101010111010010010111011001001011011100100101101101010010101101011001010101011011010010101101101001001101110100100110110110010011010111001010101011010101001011011010100101011101010010101101101001010101101011001010101101100101001101110010010101110101001010111010100101011011001010101011010101010101010110110010010111';
  var HIJRI_MAX = HIJRI_LO + Math.floor(HIJRI_LEN.length / 12) - 1;

  function hijriToDate(y, m, d) {
    if (!(y >= HIJRI_LO && y <= HIJRI_MAX) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 30)) return null;
    var idx = (y - HIJRI_LO) * 12 + (m - 1);
    if (idx < 0 || idx >= HIJRI_LEN.length) return null;
    var maxD = HIJRI_LEN.charAt(idx) === '1' ? 30 : 29;
    if (d > maxD) return null;
    var ord = HIJRI_BASE;
    for (var i = 0; i < idx; i++) ord += HIJRI_LEN.charAt(i) === '1' ? 30 : 29;
    var t = new Date(Date.UTC(1970, 0, 1) + (ord + d - 1) * 86400000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), iso: t.toISOString().slice(0, 10) };
  }

  // Hijri month names, matched after normAr() so hamza and taa marbuta variants agree
  var HIJRI_MONTHS = {
    'محرم': 1, 'صفر': 2, 'ربيع اول': 3, 'ربيع الاول': 3, 'ربيع اخر': 4, 'ربيع الثاني': 4, 'ربيع ثاني': 4,
    'جمادي الاولي': 5, 'جمادي الاول': 5, 'جمادي الاخره': 6, 'جمادي الاخر': 6, 'جمادي الثاني': 6,
    'رجب': 7, 'شعبان': 8, 'رمضان': 9, 'شوال': 10, 'ذو القعده': 11, 'ذي القعده': 11, 'ذوالقعده': 11,
    'ذو الحجه': 12, 'ذي الحجه': 12, 'ذوالحجه': 12
  };

  // true when a year reads as Hijri rather than Gregorian
  function isHijriYear(y) { return y >= HIJRI_LO && y <= HIJRI_MAX; }

  function mkHijri(y, m, d) {
    var g = hijriToDate(y, m, d);
    if (!g) return null;
    var out = mkDate(g.y, g.m, g.d);
    if (out) { out.hijri = true; out.hijriRaw = y + '/' + m + '/' + d; }
    return out;
  }

  function parseDate(raw, dayFirst, ctx) {
    if (raw == null) return null;
    if (raw instanceof Date && !isNaN(raw)) {
      return { y: raw.getUTCFullYear(), m: raw.getUTCMonth() + 1, d: raw.getUTCDate(), iso: raw.toISOString().slice(0, 10) };
    }
    var s = toLatinDigits(clean(raw)).replace(/[\u060C]/g, ',').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    var m;
    // a Hijri date is recognised by its year (1400-1500 AH) or by a Hijri month name,
    // and converted to the Gregorian date it names
    var hijriHint = /(^|\s)(هـ|ه|هجري|AH)(\s|$)/.test(s) || /هـ/.test(s);
    var hs = s.replace(/\s*(هـ|هجري|AH)\s*$/i, '').replace(/\s+/g, ' ').trim();
    if ((m = hs.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/)) && isHijriYear(+m[1])) return mkHijri(+m[1], +m[2], +m[3]);
    if ((m = hs.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{3,4})$/)) && isHijriYear(+m[3])) return mkHijri(+m[3], +m[2], +m[1]);
    if ((m = hs.match(/^(\d{1,2})[ -]([\u0600-\u06FF][\u0600-\u06FF\s]{2,20}?)[ -](\d{3,4})$/))) {
      var hm = HIJRI_MONTHS[normAr(m[2]).replace(/\s+/g, ' ').trim()];
      if (hm && isHijriYear(+m[3])) return mkHijri(+m[3], hm, +m[1]);
    }
    if (hijriHint && (m = hs.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{3,4})$/))) {
      if (isHijriYear(+m[3])) return mkHijri(+m[3], +m[2], +m[1]);
    }
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) {
      if (isHijriYear(+m[1])) return mkHijri(+m[1], +m[2], +m[3]);
      return mkDate(+m[1], +m[2], +m[3]);
    }
    if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) {
      var a = +m[1], b = +m[2], c = +m[3];
      // some statements print YY/MM/DD (e.g. 26/07/09 for 9 July 2026).
      // When the first part reads as a plausible 20xx year and the last as a day,
      // that interpretation wins over day-first.
      if (isHijriYear(c)) return mkHijri(c, b, a);
      if (m[1].length === 2 && m[3].length === 2 && a >= 24 && a <= 60 && b >= 1 && b <= 12 && c >= 1 && c <= 31) {
        return mkDate(2000 + a, b, c);
      }
      if (a > 12 && b <= 12) return mkDate(c, b, a);
      if (b > 12 && a <= 12) return mkDate(c, a, b);
      return dayFirst === false ? mkDate(c, a, b) : mkDate(c, b, a);
    }
    // day/month without a year: common on US/UK statements that print the period once
    // in the header ("August 1-31, 2026"). The year, and when known the period month,
    // come from that header; without a year we refuse to invent one.
    if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})$/))) {
      var dy = null, pm = null;
      if (ctx && typeof ctx === 'object') { dy = ctx.year || null; pm = ctx.periodMonth || null; }
      else if (typeof ctx === 'number') { dy = ctx; }
      if (!dy) return null;
      var da = +m[1], db = +m[2];
      if (da < 1 || da > 31 || db < 1 || db > 31) return null;
      if (pm) {
        if (da === pm && db <= 31) return mkDate(dy, da, db);
        if (db === pm && da <= 31) return mkDate(dy, db, da);
      }
      return dayFirst === false ? mkDate(dy, da, db) : mkDate(dy, db, da);
    }
    if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3,9})[ -,]+(\d{2,4})/))) {
      var mo = MONTHS[m[2].toLowerCase()];
      if (mo) return mkDate(+m[3], mo, +m[1]);
    }
    if ((m = s.match(/^([A-Za-z]{3,9})[ ]+(\d{1,2}),?[ ]+(\d{2,4})/))) {
      var mo2 = MONTHS[m[1].toLowerCase()];
      if (mo2) return mkDate(+m[3], mo2, +m[2]);
    }
    if ((m = s.match(/^(\d{1,2})[ -]([\u0600-\u06FF]{3,10})[ -](\d{2,4})/))) {
      var mo3 = AR_MONTHS[normAr(m[2])];
      if (mo3) return mkDate(+m[3], mo3, +m[1]);
    }
    return null;
  }

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* ---------------- PDF: items -> lines -> cells ---------------- */

  function clusterItems(items) {
    // items already sorted by x; merge glyphs that belong to one word
    var clusters = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var last = clusters[clusters.length - 1];
      var gap = last ? it.x - last.xEnd : Infinity;
      var tol = Math.max(1.1, (it.h || 8) * 0.16);
      var prevItem = last && last.items[last.items.length - 1];
      if (prevItem && Math.abs(prevItem.x - it.x) < 0.3 && prevItem.s === it.s) continue; // same glyph drawn twice
      if (last && gap <= tol) {
        last.items.push(it);
        last.xEnd = Math.max(last.xEnd, it.x + it.w);
        last.h = Math.max(last.h, it.h || 0);
      } else {
        clusters.push({ items: [it], x: it.x, xEnd: it.x + it.w, h: it.h || 8 });
      }
    }
    clusters.forEach(function (c) {
      var txt = c.items.map(function (i) { return i.s; }).join('');
      var rtl = hasArabic(txt);
      if (rtl) {
        // glyphs arrive in visual order inside an RTL cluster: reverse to logical order
        txt = c.items.slice().reverse().map(function (i) { return clean(i.s); }).join('');
      } else {
        txt = clean(txt);
      }
      c.text = squash(txt);
      c.rtl = rtl;
    });
    return clusters.filter(function (c) { return c.text; });
  }

  // Rebuild one line's logical text from its clusters (visual order in, logical out).
  function lineText(clusters) {
    var ar = 0, ltr = 0;
    clusters.forEach(function (c) {
      if (c.rtl) ar++;
      else if (/[A-Za-z0-9]/.test(c.text)) ltr++;
    });
    var base = ar > ltr ? 'rtl' : 'ltr';
    // group into runs by script
    var runs = [];
    clusters.forEach(function (c) {
      var kind = c.rtl ? 'rtl' : (/[A-Za-z0-9]/.test(c.text) ? 'ltr' : 'neutral');
      var last = runs[runs.length - 1];
      if (last && last.kind === kind) last.items.push(c);
      else runs.push({ kind: kind, items: [c] });
    });
    if (base === 'rtl') {
      runs.reverse();
      runs.forEach(function (r) { if (r.kind === 'rtl') r.items.reverse(); });
    } else {
      runs.forEach(function (r) { if (r.kind === 'rtl') r.items.reverse(); });
    }
    return runs.map(function (r) { return r.items.map(function (c) { return c.text; }).join(' '); }).join(' ');
  }

  function isTextCluster(text) {
    var t = clean(text);
    if (!t) return false;
    if (parseDate(t, true)) return false;
    var a = parseAmount(t);
    if (a && !/[A-Za-z\u0600-\u06FF]/.test(t)) return false;
    return true;
  }

  // a date written inside a description ("... 18/11/26")
  function findDateInText(text, dayFirst) {
    var m = String(text || '').match(/(\d{1,4}[\-\/.]\d{1,2}[\-\/.]\d{1,4})/);
    if (!m) return null;
    var d = parseDate(m[1], dayFirst);
    return d ? { d: d, raw: m[1] } : null;
  }

  function buildLines(items) {
    var sorted = items.slice().sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
    var lines = [];
    for (var i = 0; i < sorted.length; i++) {
      var it = sorted[i];
      var last = lines[lines.length - 1];
      var tol = Math.max(5.5, (it.h || 8) * 0.72);
      if (last && Math.abs(last.y - it.y) <= tol) { last.items.push(it); }
      else lines.push({ y: it.y, items: [it] });
    }
    lines.forEach(function (L) {
      L.items.sort(function (a, b) { return a.x - b.x; });
      L.clusters = clusterItems(L.items);
      L.cells = [];
      var cur = null;
      L.clusters.forEach(function (c) {
        var gap = cur ? c.x - cur.x1 : Infinity;
        // a date or an amount never merges into a neighbouring cell, or it gets
        // swallowed by a long description (common in RTL layouts)
        var mergeable = cur && isTextCluster(cur.text) && isTextCluster(c.text);
        if (cur && mergeable && gap <= Math.max(12, (c.h || 8) * 1.6)) {
          cur.x1 = Math.max(cur.x1, c.xEnd);
          cur.clusters.push(c);
          cur.text += ' ' + c.text;
        } else {
          cur = { x0: c.x, x1: c.xEnd, clusters: [c], text: c.text };
          L.cells.push(cur);
        }
      });
      L.cells.forEach(function (cell) { cell.text = squash(lineText(cell.clusters)); });
      // a date split into pieces ("04" "Nov" "2026") must be put back together
      for (var pass = 0; pass < 3; pass++) {
        var mergedAny = false;
        for (var ci = 0; ci < L.cells.length - 1; ci++) {
          var a = L.cells[ci];
          if (parseDate(a.text, true)) continue;
          for (var k = 1; k <= 2 && ci + k < L.cells.length; k++) {
            var parts = [a.text], x1 = a.x1, ok = true, clusters = a.clusters;
            for (var j = 1; j <= k; j++) {
              var nxt = L.cells[ci + j];
              if (nxt.x0 - x1 > 16) { ok = false; break; }
              parts.push(nxt.text); x1 = nxt.x1;
              clusters = clusters.concat(nxt.clusters);
            }
            if (!ok) continue;
            var joined = parts.join(' ').trim();
            if (!parseDate(joined, true)) continue;
            a.text = joined; a.x1 = x1; a.clusters = clusters;
            L.cells.splice(ci + 1, k);
            mergedAny = true;
            ci--;
            break;
          }
        }
        if (!mergedAny) break;
      }
      L.text = lineText(L.clusters);
    });
    return lines.filter(function (L) { return L.cells.length; });
  }

  async function pdfToLines(arrayBuffer, onProgress, password) {
    // pdf.js takes ownership of the bytes and detaches the buffer, so hand it a copy
    // (the caller keeps the original to retry with a password).
    var opts = { data: new Uint8Array(arrayBuffer.slice(0)), isEvalSupported: false };
    if (password) opts.password = password;
    var pdf = await pdfjsLib.getDocument(opts).promise;
    var pages = [], all = [], totalChars = 0;
    for (var p = 1; p <= pdf.numPages; p++) {
      var page = await pdf.getPage(p);
      var tc = await page.getTextContent();
      var items = [];
      tc.items.forEach(function (it) {
        if (!it.str || !it.str.trim()) return;
        items.push({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0, h: it.height || Math.abs(it.transform[3]) || 8, page: p });
        totalChars += it.str.trim().length;
      });
      var lines = buildLines(items);
      lines.forEach(function (L) { L.page = p; });
      pages.push({ page: p, lines: lines, itemCount: items.length });
      all = all.concat(lines);
      if (onProgress) onProgress(p, pdf.numPages);
    }
    return { lines: all, pages: pages, numPages: pdf.numPages, chars: totalChars };
  }

  global.KashfParse = {
    clean: clean, squash: squash, normKey: normKey, hasArabic: hasArabic, toLatinDigits: toLatinDigits,
    parseAmount: parseAmount, isNumericCell: isNumericCell, parseDate: parseDate, classifyHeader: classifyHeader,
    hijriToDate: hijriToDate, isHijriYear: isHijriYear,
    setArReversed: setArReversed,
    isTextCluster: isTextCluster, findDateInText: findDateInText,
    buildLines: buildLines, pdfToLines: pdfToLines, round2: round2, nfkc: nfkc
  };
})(typeof window !== 'undefined' ? window : globalThis);
