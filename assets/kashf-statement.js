/* ============================================================
   كشف / Kashf — statement layout detection, normalisation,
   reconciliation and export. Runs entirely in the browser.
   ============================================================ */
(function (global) {
  'use strict';
  var P = global.KashfParse;
  var clean = P.clean, squash = P.squash, parseAmount = P.parseAmount, parseDate = P.parseDate,
    isNumericCell = P.isNumericCell, classifyHeader = P.classifyHeader, hasArabic = P.hasArabic, round2 = P.round2;

  var AMOUNT_FIELDS = ['debit', 'credit', 'balance', 'amount'];
  var DIR_RE = /^(CR|DR|C|D|Cr|Dr|دائن|مدين|إيداع|ايداع|سحب)$/;

  /* ---------- layout detection from PDF lines ---------- */

  function fieldCells(line) {
    var out = [];
    (line.cells || []).forEach(function (c) {
      var f = classifyHeader(c.text);
      if (f) out.push({ field: f, x0: c.x0, x1: c.x1, label: c.text });
    });
    return out;
  }

  function detectLayout(lines) {
    var candidates = [];
    var limit = Math.min(lines.length, 40);
    for (var i = 0; i < limit; i++) {
      var L = lines[i];
      var fc = fieldCells(L);
      var fields = {};
      fc.forEach(function (c) { if (!fields[c.field]) fields[c.field] = c; });
      var count = Object.keys(fields).length;
      if (count < 2) continue;
      // a header row is text: data rows carry amounts and dates and must not win
      var numeric = (L.cells || []).filter(function (c) { return isNumericCell(c.text); }).length;
      var hasDateCell = (L.cells || []).some(function (c) { return !!parseDate(c.text, true); });
      if (numeric >= 2 || hasDateCell) continue;
      var score = count * 10 + Object.keys(fields).filter(function (f) { return AMOUNT_FIELDS.indexOf(f) !== -1 || f === 'date'; }).length;
      candidates.push({ i: i, line: L, fields: fields, count: count, score: score });
    }
    if (!candidates.length) return null;
    candidates.sort(function (a, b) { return (b.score - a.score) || (a.i - b.i); });
    var best = candidates[0];
    if (best.count < 3) return null;
    var cols = Object.assign({}, best.fields);
    // bilingual headers sit on two lines: pull missing fields from lines right above/below
    lines.forEach(function (L) {
      if (Math.abs(L.y - best.line.y) > 26 || L === best.line) return;
      var numeric = (L.cells || []).filter(function (c) { return isNumericCell(c.text); }).length;
      var hasDateCell = (L.cells || []).some(function (c) { return !!parseDate(c.text, true); });
      if (numeric || hasDateCell) return; // never merge a data row into the header
      fieldCells(L).forEach(function (c) { if (!cols[c.field]) cols[c.field] = c; });
    });
    var list = Object.keys(cols).map(function (f) {
      return { field: f, x0: cols[f].x0, x1: cols[f].x1, label: cols[f].label };
    });
    list = dedupeColumns(list);
    list.sort(function (a, b) { return a.x0 - b.x0; });
    return { columns: list, headerY: best.line.y, headerIndex: best.i, source: 'header' };
  }

  function dedupeColumns(list) {
    // one column per field: amounts prefer the rightmost (numbers sit right), text the leftmost
    var byField = {};
    list.forEach(function (c) {
      var cur = byField[c.field];
      if (!cur) { byField[c.field] = c; return; }
      if (AMOUNT_FIELDS.indexOf(c.field) !== -1) { if (c.x0 > cur.x0) byField[c.field] = c; }
      else if (c.x0 < cur.x0) byField[c.field] = c;
    });
    return Object.keys(byField).map(function (f) { return byField[f]; });
  }

  function boundsFor(columns) {
    var sorted = columns.slice().sort(function (a, b) { return a.x0 - b.x0; });
    sorted.forEach(function (c, i) {
      var prev = sorted[i - 1], next = sorted[i + 1];
      c.left = prev ? (prev.x0 + c.x0) / 2 : -Infinity;
      c.right = next ? (c.x0 + next.x0) / 2 : Infinity;
      c.width = Math.max(20, c.x1 - c.x0);
    });
    return sorted;
  }

  function columnAt(columns, x) {
    for (var i = 0; i < columns.length; i++) {
      if (x >= columns[i].left && x < columns[i].right) return columns[i];
    }
    return null;
  }

  /* ---------- fallback: cluster numeric columns by x ---------- */

  function detectByClustering(lines) {
    var xs = [], dateXs = [];
    lines.forEach(function (L) {
      (L.cells || []).forEach(function (c) {
        if (isNumericCell(c.text)) xs.push((c.x0 + c.x1) / 2);
        else if (parseDate(c.text, true)) dateXs.push((c.x0 + c.x1) / 2);
      });
    });
    if (xs.length < 6) return null;
    xs.sort(function (a, b) { return a - b; });
    var groups = [[xs[0]]];
    for (var i = 1; i < xs.length; i++) {
      var g = groups[groups.length - 1];
      var mean = g.reduce(function (a, b) { return a + b; }, 0) / g.length;
      if (xs[i] - mean <= 16) g.push(xs[i]); else groups.push([xs[i]]);
    }
    groups = groups.filter(function (g) { return g.length >= 3; });
    if (!groups.length) return null;
    var centers = groups.map(function (g) { return g.reduce(function (a, b) { return a + b; }, 0) / g.length; });
    var cols = [];
    if (dateXs.length) {
      var dc = dateXs.sort(function (a, b) { return a - b; })[0];
      cols.push({ field: 'date', x0: dc - 10, x1: dc + 10, label: '' });
    }
    var names = centers.length >= 3 ? ['debit', 'credit', 'balance'] : centers.length === 2 ? ['amount', 'balance'] : ['balance'];
    var tail = centers.slice(centers.length - names.length);
    tail.forEach(function (c, idx) {
      cols.push({ field: names[idx], x0: c - 8, x1: c + 8, label: '' });
    });
    if (cols.length < 2) return null;
    var dateCol = cols.find(function (c) { return c.field === 'date'; });
    var firstAmt = Math.min.apply(null, cols.filter(function (c) { return AMOUNT_FIELDS.indexOf(c.field) !== -1; }).map(function (c) { return c.x0; }));
    var dx0 = dateCol ? dateCol.x1 + 4 : 0;
    cols.push({ field: 'description', x0: dx0, x1: firstAmt - 4, label: '' });
    cols.sort(function (a, b) { return a.x0 - b.x0; });
    return { columns: cols, source: 'cluster' };
  }

  /* Calibrate amount columns from the data itself.
     Statements right-align numbers, so a column's real position is where its
     numbers end (x1), not where its header word starts. The header still tells
     us the field ORDER (debit, credit, balance). */
  function calibrateAmounts(lines, columns) {
    var amtFields = columns.filter(function (c) { return AMOUNT_FIELDS.indexOf(c.field) !== -1; })
      .sort(function (a, b) { return a.x0 - b.x0; });
    if (!amtFields.length) return columns;
    var cells = [];
    lines.forEach(function (L) {
      (L.cells || []).forEach(function (c) {
        if (isNumericCell(c.text) && !parseDate(c.text, true)) cells.push(c);
      });
    });
    function tryAnchor(key) {
      var pts = cells.map(function (c) {
        return key === 'x1' ? c.x1 : key === 'x0' ? c.x0 : (c.x0 + c.x1) / 2;
      }).sort(function (a, b) { return a - b; });
      if (pts.length < amtFields.length * 3) return null;
      var groups = [[pts[0]]];
      for (var i = 1; i < pts.length; i++) {
        var g = groups[groups.length - 1];
        if (pts[i] - g[g.length - 1] <= 14) g.push(pts[i]);
        else groups.push([pts[i]]);
      }
      // stray numbers inside descriptions make extra clusters: keep the biggest ones
      var big = groups.filter(function (g) { return g.length >= 3; });
      if (big.length < amtFields.length) return null;
      big = big.slice().sort(function (x, y) { return y.length - x.length; }).slice(0, amtFields.length);
      big.sort(function (x, y) { return x[0] - y[0]; });
      return big.map(function (g) { return g.reduce(function (a, b) { return a + b; }, 0) / g.length; });
    }
    var centers = tryAnchor('x1') || tryAnchor('mid') || tryAnchor('x0');
    if (!centers) return columns;
    amtFields.forEach(function (c, i) {
      c.calibrated = centers[i];
      c.left = i === 0 ? centers[0] - 40 : (centers[i - 1] + centers[i]) / 2;
      c.right = i === amtFields.length - 1 ? centers[i] + 45 : (centers[i] + centers[i + 1]) / 2;
    });
    return columns;
  }

  /* ---------- rows from cells ---------- */

  function pickField(cells, columns, opts) {
    var out = { date: null, dateRaw: null, desc: [], debit: null, credit: null, balance: null, amount: null, dir: null, others: [] };
    var sorted = cells.slice().sort(function (a, b) { return a.x0 - b.x0; });
    sorted.forEach(function (cell) {
      var text = cell.text;
      if (!text) return;
      var col = columnAt(columns, (cell.x0 + cell.x1) / 2);
      var field = col ? col.field : null;

      // direction markers (CR/DR) live in a text column
      if (DIR_RE.test(squash(text))) {
        var dirCol = columns.find(function (c) { return c.field === 'direction'; });
        if (!dirCol || field === 'direction') {
          out.dir = /^(CR|C|دائن|إيداع|ايداع)$/.test(squash(text)) ? 'credit' : 'debit';
          return;
        }
      }
      var d = parseDate(text, opts.dayFirst, opts.defaultYear);
      if (d && !out.date && (field === 'date' || field === null || field === 'description')) {
        if (field !== 'description' || !out.date) { out.date = d; out.dateRaw = text; return; }
      }
      if (AMOUNT_FIELDS.indexOf(field) !== -1 && isNumericCell(text)) {
        var a = parseAmount(text);
        if (a) {
          if (field === 'amount') { out.amount = a; if (a.dir) out.dir = a.dir; return; }
          if (out[field] == null) out[field] = a.value;
          return;
        }
      }
      var un = parseAmount(text);
      if (un && un.value !== 0) out.others.push(Math.abs(un.value));
      out.desc.push(text);
    });
    if (!out.date) {
      var inText = P.findDateInText(out.desc.join(' '), opts.dayFirst);
      if (inText) { out.date = inText.d; out.dateRaw = inText.raw; }
    }
    return out;
  }

  function rowFromPicked(p, opts) {
    var debit = p.debit, credit = p.credit;
    if (p.amount != null) {
      if (p.dir === 'debit') debit = Math.abs(p.amount.value);
      else if (p.dir === 'credit') credit = Math.abs(p.amount.value);
      else if (p.amount.dir === 'debit') debit = Math.abs(p.amount.value);
      else if (p.amount.dir === 'credit') credit = Math.abs(p.amount.value);
      else if (p.amount.value < 0) debit = Math.abs(p.amount.value);
      else credit = p.amount.value;
    }
    return {
      date: p.date ? p.date.iso : null,
      dateObj: p.date,
      dateRaw: p.dateRaw,
      desc: squash(p.desc.join(' ')).replace(/\s+/g, ' ').trim(),
      // the sign is kept: a reversal printed as "-1,100.00" under debit must net
      // against the debit total instead of being counted again
      debit: debit == null ? null : round2(debit),
      credit: credit == null ? null : round2(credit),
      balance: p.balance == null ? null : round2(p.balance),
      candidates: (p.others || []).slice(0, 6)
    };
  }

  var BAL_OPEN_RE = /(opening balance|balance b\/?f|brought forward|beginning balance|الرصيد الافتتاحي|رصيد افتتاحي|رصيد سابق|الرصيد السابق|منقول|رصيد بدايه المده|بدايه المده|رصيد اول المده|اول المده)/i;
  var BAL_CLOSE_RE = /(closing balance|carry forward|closing|الرصيد الختامي|الرصيد المستحق|رصيد ختامي|رصيد نهائي|رصيد نهايه المده|نهايه المده)/i;
  function isOpenLabel(t) { return BAL_OPEN_RE.test(P.normKey(t || '')); }
  function isCloseLabel(t) { return BAL_CLOSE_RE.test(P.normKey(t || '')); }
  var TOTAL_RE = /^(total|totals|grand total|الاجمالي|الإجمالي|اجمالي|إجمالي|مجموع|المجموع)\b/i;
  var PAGE_RE = /(page\s*(?:number|no\.?)?\s*\d+\s*(?:of|\/)\s*\d+|صفحة\s*\d+|رقم\s*الصفحة|statement of account|كشف حساب|www\.|https?:)/i;

  /* ---------- build statement from PDF ---------- */

  async function fromPdf(arrayBuffer, fileName, opts, onProgress) {
    opts = opts || {};
    var ext;
    try {
      ext = await P.pdfToLines(arrayBuffer, onProgress, opts.password);
    } catch (e) {
      if (e && (e.name === 'PasswordException' || /password/i.test(String(e.message || '')))) {
        return {
          ok: false, kind: 'pdf', fileName: fileName, needsPassword: true, bank: null,
          columns: [], rows: [], skipped: [], warnings: [{ code: opts.password ? 'password_wrong' : 'password_required' }],
          opening: null, closing: null, totals: { debit: 0, credit: 0 }, checks: {}, meta: {}
        };
      }
      throw e;
    }
    var res = {
      ok: false, kind: 'pdf', fileName: fileName, bank: null,
      columns: [], rows: [], skipped: [], warnings: [],
      opening: null, closing: null, totals: { debit: 0, credit: 0 },
      checks: {}, meta: { pages: ext.numPages, chars: ext.chars, source: 'header' }
    };
    if (ext.chars < 40) {
      res.warnings.push({ code: 'scanned_pdf' });
      return res;
    }
    res._lines = ext.lines;
    res.bank = detectBank(ext.lines.map(function (l) { return l.text; }).join(' '));
    var period = detectPeriod(ext.lines);
    if (period && (period.year || period.periodMonth)) {
      opts = Object.assign({}, opts, { defaultYear: period });
      res.meta.period = period;
    }
    var layout = detectLayout(ext.lines);
    if (!layout) layout = detectByClustering(ext.lines);
    if (!layout) { res.warnings.push({ code: 'no_header' }); return res; }
    res.meta.source = layout.source;
    res.meta.headerY = layout.headerY;
    res.meta.headerPage = ext.lines[layout.headerIndex] ? ext.lines[layout.headerIndex].page : 1;
    res.columns = layout.columns;
    var score = function (r) {
      if (!r) return -1e6;
      var ok = r.checks && r.checks.balanceCheck && r.checks.balanceCheck.ok ? 1000 : 0;
      var badRows = r.checks && r.checks.continuity ? r.checks.continuity.bad : 99;
      var rows = (r.rows || []).length ? 0 : -50;
      return ok - badRows + rows;
    };
    var attempt = function (optsX, arOn) {
      var r2 = {
        ok: false, kind: 'pdf', fileName: fileName, bank: res.bank,
        columns: res.columns, rows: [], skipped: [], warnings: [],
        opening: null, closing: null, totals: { debit: 0, credit: 0 },
        checks: {}, meta: res.meta, _lines: res._lines
      };
      try {
        if (arOn) P.setArReversed(true);
        return finishBuild(r2, ext.lines, optsX);
      } catch (e) {
        return null;
      } finally {
        if (arOn) P.setArReversed(false);
      }
    };
    var out = attempt(opts, false);
    // Arabic-Indic numbers can arrive in visual (group-reversed) order. When the first
    // pass does not reconcile, retry the whole build with that interpretation and keep
    // whichever result reconciles better.
    var arDigits = /[\u0660-\u0669]/.test(ext.lines.map(function (l) { return l.text || ''; }).join(' '));
    var bad = function (r) {
      if (!r) return true;
      var b = r.checks && r.checks.balanceCheck && r.checks.balanceCheck.ok === false;
      var c = r.checks && r.checks.continuity && r.checks.continuity.bad > 0;
      return !!(b || c);
    };
    if (bad(out) && arDigits && P.setArReversed) {
      var alt = attempt(opts, true);
      if (alt && score(alt) > score(out)) out = alt;
    }
    // A day/month date printed without a year ("08/03") can be read either way round.
    // When the reading we picked breaks the running balance, try the other one.
    var yearless = function (r) {
      return !!(r && (r.rows || []).some(function (x) { return /^\d{1,2}[\/.\-]\d{1,2}$/.test(String(x.dateRaw || '').trim()); }));
    };
    if (period && period.year && yearless(out) && bad(out)) {
      var flipped = Object.assign({}, opts, { dayFirst: opts.dayFirst === false ? true : false });
      var alt2 = attempt(flipped, false);
      if (alt2 && score(alt2) > score(out)) out = alt2;
    }
    return out;
  }

  var EN_MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };

  // The year (and the month, when named) the statement covers, read from the top of the
  // document. Used only to complete dates printed without a year.
  function detectPeriod(lines) {
    var head = (lines || []).slice(0, 40).map(function (l) { return l.text || ''; }).join(' ');
    var y = null, m = null;
    var ym = head.match(/\b(20\d{2}|19\d{2})\b/);
    if (ym) y = +ym[1];
    if (!y) {
      var all = (lines || []).slice(0, 200).map(function (l) { return l.text || ''; }).join(' ');
      var ym2 = all.match(/\b(20\d{2}|19\d{2})\b/);
      if (ym2) y = +ym2[1];
    }
    var mm = head.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i);
    if (mm) m = EN_MONTHS[mm[1].toLowerCase()];
    return { year: y, periodMonth: m };
  }

  // A description that wraps over several lines must keep the order it is printed in:
  // a line sitting above the transaction line starts the text, a line below continues it.
  function mergeDesc(cur, text, y) {
    var t = squash(text || '').replace(/\s+/g, ' ').trim();
    if (!t || !cur) return;
    if (cur.y != null && y != null && y > cur.y + 1) cur.desc = squash(t + ' ' + cur.desc);
    else cur.desc = squash(cur.desc + ' ' + t);
  }

  function finishBuild(res, lines, opts) {
    var columns = boundsFor(res.columns.map(function (c) { return Object.assign({}, c); }));
    columns = calibrateAmounts(lines, columns);
    res.columns = columns.map(function (c) { return { field: c.field, x0: c.x0, x1: c.x1, label: c.label, left: c.left, right: c.right }; });
    var rows = [], skipped = [], current = null, totalCandidates = [];

    var hPage = res.meta && res.meta.headerPage;
    var hY = res.meta && res.meta.headerY;
    lines.forEach(function (L) {
      var cells = L.cells || [];
      if (!cells.length) return;
      var text = L.text || '';
      if (hPage && hY != null && L.page === hPage && L.y > hY + 3) {
        // summary tables sit above the header; an opening/closing balance line up there
        // is still the statement's own figure, so read it before skipping
        if (isOpenLabel(text) && res.opening == null) setBal(res, 'opening', cells);
        else if (isCloseLabel(text) && res.closing == null) setBal(res, 'closing', cells);
        return;
      }
      var numCells = cells.filter(function (c) { return isNumericCell(c.text); }).length;
      var hasDate = cells.some(function (c) { return !!parseDate(c.text, opts.dayFirst, opts.defaultYear); });

      if (PAGE_RE.test(text)) return; // page footers / headers, never a transaction
      // a header row repeated at the top of each page is not a description line
      if (!hasDate && numCells === 0) {
        var hdrCells = cells.filter(function (c) { return P.classifyHeader(c.text); }).length;
        if (hdrCells >= 3) return;
      }
      var bothBalLabels = isOpenLabel(text) && isCloseLabel(text);
      if (bothBalLabels) { // footer/summary line carrying both figures, never a row
        if (res.opening == null) setBal(res, 'opening', cells);
        if (res.closing == null) setBal(res, 'closing', cells);
        return;
      }
      if (isOpenLabel(text) && !hasDate) { if (res.opening == null) setBal(res, 'opening', cells); return; }
      if (isCloseLabel(text) && !hasDate) { if (res.closing == null) setBal(res, 'closing', cells); return; }
      if (TOTAL_RE.test(squash(text)) || TOTAL_RE.test(P.normKey(text))) { noteTotals(res, cells, columns); return; }
      // dateless rows holding two or three figures may be the statement's totals line:
      // remember them, and only the last one after the transactions is used
      if (!hasDate && numCells >= 2 && numCells <= 3 && !tooFewAmountCells(cells, columns)) {
        totalCandidates.push({ cells: cells, y: L.y, page: L.page, text: squash(text) });
      }

      var picked = pickField(cells, columns, opts);
      var row = rowFromPicked(picked, opts);
      // a date outside any plausible statement year means the cell was misread:
      // never keep it as a confident wrong date
      if (row.dateObj && (row.dateObj.y < 1990 || row.dateObj.y > 2100)) { row.date = null; row.dateObj = null; row.dateRaw = null; }

      if (!row.date) {
        if (isOpenLabel(text)) { if (res.opening == null) setBal(res, 'opening', cells); return; }
        if (isCloseLabel(text)) { if (res.closing == null) setBal(res, 'closing', cells); return; }
        var anyAmount = row.debit != null || row.credit != null;
        if (anyAmount) {
          // amount without a date: keep it visible as a problem row
          skipped.push({ text: squash(text).slice(0, 160), page: L.page, reason: 'no_date' });
        } else if (row.desc && current && (numCells === 0) && row.desc.length > 1) {
          mergeDesc(current, row.desc, L.y); // wrapped description
        } else if (hasDate && row.desc) {
          skipped.push({ text: squash(text).slice(0, 160), page: L.page, reason: 'no_amount' });
        }
        return;
      }
      if (row.debit == null && row.credit == null && row.balance == null) {
        if (current && row.desc) { mergeDesc(current, row.desc, L.y); return; }
        skipped.push({ text: squash(text).slice(0, 160), page: L.page, reason: 'no_amount' });
        return;
      }
      if (isOpenLabel(row.desc)) { if (res.opening == null && row.balance != null) res.opening = row.balance; return; }
      if (isCloseLabel(row.desc)) { if (res.closing == null && row.balance != null) res.closing = row.balance; return; }
      row.page = L.page;
      row.y = L.y;
      row.sourceText = squash(text).slice(0, 300);
      rows.push(row);
      current = row;
    });

    res.rows = rows;
    res.skipped = skipped.slice(0, 50);
    if (res.closing == null) {
      for (var ri = rows.length - 1; ri >= 0; ri--) {
        if (rows[ri].balance != null) { res.closing = round2(rows[ri].balance); break; }
      }
    }
    if (!res.declared && totalCandidates.length) {
      var lastRow = rows[rows.length - 1];
      var after = totalCandidates.filter(function (c) {
        if (!lastRow) return true;
        if (c.page !== lastRow.page) return c.page > lastRow.page;
        return lastRow.y == null ? true : c.y < lastRow.y - 1;
      });
      var pick = after.length ? after[after.length - 1] : null;
      if (pick) {
        noteTotals(res, pick.cells, columns);
        if (res.declared) {
          var ptxt = pick.text || '';
          skipped = skipped.filter(function (sk) { return !ptxt || sk.text.indexOf(ptxt.slice(0, 40)) === -1; });
          res.skipped = skipped.slice(0, 50);
        }
      }
    }
    return validate(res, opts);
  }

  function tooFewAmountCells(cells, columns) {
    var n = 0;
    (cells || []).forEach(function (c) {
      if (!isNumericCell(c.text)) return;
      var col = columnAt(columns, (c.x0 + c.x1) / 2);
      var f = col ? col.field : null;
      if (f === 'debit' || f === 'credit' || f === 'amount' || f === 'balance') n++;
    });
    return n < 2;
  }

  // amounts sitting in the debit / credit columns of a dateless totals line
  function totalsFromCells(cells, columns) {
    var out = { debit: null, credit: null };
    (cells || []).forEach(function (c) {
      if (!isNumericCell(c.text)) return;
      var a = parseAmount(c.text);
      if (!a) return;
      var col = columnAt(columns, (c.x0 + c.x1) / 2);
      var f = col ? col.field : null;
      if (f === 'debit' && out.debit == null) out.debit = a.value;
      else if (f === 'credit' && out.credit == null) out.credit = a.value;
      else if (f === 'amount' && out.debit == null && out.credit == null) out.debit = a.value;
    });
    return out;
  }

  var DEP_TXT_RE = /(total deposits|deposits|total credits?|اجمالي الايداعات|ايداعات|اجمالي الدائن|الدائن)/;
  var WIT_TXT_RE = /(total withdrawals|withdrawals|total debits?|اجمالي السحوبات|سحوبات|اجمالي المدين|المدين)/;

  function noteTotals(res, cells, columns) {
    var t = totalsFromCells(cells, columns);
    if (t.debit == null && t.credit == null) return;
    res.declared = res.declared || { debit: null, credit: null };
    var one = (t.debit != null) !== (t.credit != null);
    if (one) {
      // a single figure on the line belongs to whatever the line says it is
      // ("Total Deposits 2,880,221.10"), wherever the number happens to sit
      var v = t.debit != null ? t.debit : t.credit;
      var txt = P.normKey((cells || []).map(function (c) { return c.text || ''; }).join(' '));
      var dep = DEP_TXT_RE.test(txt), wit = WIT_TXT_RE.test(txt);
      if (dep && !wit) { if (res.declared.credit == null) res.declared.credit = round2(v); return; }
      if (wit && !dep) { if (res.declared.debit == null) res.declared.debit = round2(v); return; }
    }
    if (t.debit != null && res.declared.debit == null) res.declared.debit = round2(t.debit);
    if (t.credit != null && res.declared.credit == null) res.declared.credit = round2(t.credit);
  }

  function setBal(res, which, cells) {
    var v = null;
    // prefer the value sitting in the balance column
    var balCol = (res.columns || []).find(function (c) { return c.field === 'balance'; });
    if (balCol) {
      cells.forEach(function (c) {
        if (v != null) return;
        var mid = (c.x0 + c.x1) / 2;
        if (mid >= balCol.left && mid < balCol.right && isNumericCell(c.text)) {
          var a = parseAmount(c.text); if (a) v = a.value;
        }
      });
    }
    if (v == null) {
      var best = null;
      cells.forEach(function (c) { if (isNumericCell(c.text)) { var a = parseAmount(c.text); if (a && (best == null || Math.abs(a.value) > Math.abs(best))) best = a.value; } });
      v = best;
    }
    if (v == null) {
      // some statements print the label and its figure in one text run
      // ("Opening balance: $4,210.55"), so there is no separate numeric cell.
      // A run can carry both labels; then each figure belongs to the label before it.
      var txt = (cells || []).map(function (c) { return c.text || ''; }).join(' ');
      var numRe = /[-+]?[$£€]?\s?\d{1,3}(?:[,\u066C]\d{3})+(?:\.\d{1,2})?|[-+]?[$£€]?\s?\d+\.\d{1,2}/g;
      var hits = [], h;
      while ((h = numRe.exec(txt))) hits.push({ t: h[0], i: h.index });
      if (hits.length) {
        var wantRe = which === 'opening' ? BAL_OPEN_RE : BAL_CLOSE_RE;
        var otherRe = which === 'opening' ? BAL_CLOSE_RE : BAL_OPEN_RE;
        var labIdx = txt.search(wantRe), otherIdx = txt.search(otherRe);
        var chosen = null;
        if (labIdx >= 0) {
          for (var k = 0; k < hits.length; k++) {
            if (hits[k].i <= labIdx) continue;
            if (otherIdx > labIdx && hits[k].i > otherIdx) break;
            chosen = hits[k].t;
            break;
          }
          if (chosen == null) chosen = hits[hits.length - 1].t;
        } else {
          chosen = hits[hits.length - 1].t;
        }
        var a2 = parseAmount(chosen);
        if (a2) v = Math.abs(a2.value);
      }
    }
    if (v != null) res[which] = round2(v);
  }

  /* ---------- build statement from Excel / CSV ---------- */

  function cellText(v) {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'number') return String(v);
    return String(v);
  }

  function detectDelim(text) {
    var line = text.split(/\r?\n/).slice(0, 5).join('\n');
    var counts = { ',': 0, ';': 0, '\t': 0, '|': 0 };
    for (var ch in counts) {
      var m = line.split(ch).length - 1;
      counts[ch] = m;
    }
    var best = ',';
    Object.keys(counts).forEach(function (k) { if (counts[k] > counts[best]) best = k; });
    return best;
  }

  function parseCsv(text) {
    text = String(text).replace(/^\ufeff/, '');
    var delim = detectDelim(text);
    var rows = [], row = [], field = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQ = false;
        } else field += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === delim) { row.push(field); field = ''; }
      else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (ch === '\r') { /* skip */ }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function findHeader(rows) {
    var best = null;
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var fields = {}, count = 0;
      (rows[i] || []).forEach(function (cell, idx) {
        var f = classifyHeader(cellText(cell));
        if (f && fields[f] === undefined) { fields[f] = idx; count++; }
      });
      if (count >= 3 && (!best || count > best.count)) best = { idx: i, fields: fields, count: count };
    }
    if (!best) return null;
    return {
      idx: best.idx,
      columns: Object.keys(best.fields).map(function (f) {
        return { field: f, idx: best.fields[f], label: cellText(rows[best.idx][best.fields[f]]) };
      })
    };
  }

  function dataRowsOf(rows, headerIdx) {
    var out = [];
    for (var r = headerIdx + 1; r < rows.length; r++) {
      var cells = (rows[r] || []).map(function (v, idx) { return { text: cellText(v), idx: idx }; })
        .filter(function (c) { return squash(c.text) !== ''; });
      if (cells.length) out.push({ cells: cells, srcRow: r + 1, joined: cells.map(function (c) { return c.text; }).join(' ') });
    }
    return out;
  }

  function sheetMatrix(arrayBuffer, textMode) {
    if (typeof textMode === 'string') return parseCsv(textMode);
    var wb = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array', cellDates: true });
    var sheet = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, blankrows: false, defval: '' });
  }

  function fromSheet(arrayBuffer, fileName, opts, textMode) {
    opts = opts || {};
    var rows = sheetMatrix(arrayBuffer, textMode);
    var res = {
      ok: false, kind: 'sheet', fileName: fileName, bank: null,
      columns: [], rows: [], skipped: [], warnings: [],
      opening: null, closing: null, totals: { debit: 0, credit: 0 }, checks: {},
      meta: { rows: rows.length, source: 'header' }
    };
    if (!rows.length) { res.warnings.push({ code: 'empty_sheet' }); return res; }
    var header = findHeader(rows);
    if (!header) { res.warnings.push({ code: 'no_header' }); return res; }
    var columns = header.columns;
    res.columns = columns;
    res.bank = detectBank(rows.slice(0, 6).map(function (r) { return (r || []).map(cellText).join(' '); }).join(' '));

    var outRows = [], skipped = [];
    dataRowsOf(rows, header.idx).forEach(function (dr) {
      var cells = dr.cells, joined = dr.joined;
      var picked = { date: null, dateRaw: null, desc: [], debit: null, credit: null, balance: null, amount: null, dir: null };
      cells.forEach(function (cell) {
        var col = columns.find(function (c) { return c.idx === cell.idx; });
        var field = col ? col.field : null;
        if (field === 'date') { var d = parseDate(cell.text, opts.dayFirst); if (d) { picked.date = d; picked.dateRaw = cell.text; } return; }
        if (field === 'description') { picked.desc.push(cell.text); return; }
        if (field === 'direction') {
          var t = squash(cell.text);
          picked.dir = DIR_RE.test(t) ? (/^(CR|C|دائن|إيداع|ايداع)$/.test(t) ? 'credit' : 'debit') : null;
          return;
        }
        if (AMOUNT_FIELDS.indexOf(field) !== -1) {
          var a = parseAmount(cell.text);
          if (a) { if (field === 'amount') { picked.amount = a; if (a.dir) picked.dir = a.dir; } else picked[field] = a.value; }
          return;
        }
        picked.desc.push(cell.text);
      });
      var row = rowFromPicked(picked, opts);
      if (!row.date) {
        if (isOpenLabel(joined)) { setBalSheet(res, 'opening', cells, columns); return; }
        if (isCloseLabel(joined)) { setBalSheet(res, 'closing', cells, columns); return; }
        if (row.debit != null || row.credit != null || row.balance != null) {
          skipped.push({ text: squash(joined).slice(0, 160), page: dr.srcRow, reason: 'no_date' });
        }
        return;
      }
      if (isOpenLabel(row.desc)) { res.opening = row.balance; return; }
      if (isCloseLabel(row.desc)) { res.closing = row.balance; return; }
      if (TOTAL_RE.test(row.desc)) {
        res.declared = res.declared || { debit: null, credit: null };
        if (row.debit != null && res.declared.debit == null) res.declared.debit = round2(row.debit);
        if (row.credit != null && res.declared.credit == null) res.declared.credit = round2(row.credit);
        return;
      }
      if (row.debit == null && row.credit == null && row.balance == null) {
        skipped.push({ text: squash(joined).slice(0, 160), page: dr.srcRow, reason: 'no_amount' });
        return;
      }
      row.page = dr.srcRow;
      row.sourceText = squash(joined).slice(0, 300);
      outRows.push(row);
    });
    res.rows = outRows;
    res.skipped = skipped.slice(0, 50);
    // a sheet without a closing-balance row still closes on the last row's balance
    if (res.closing == null) {
      for (var ri2 = outRows.length - 1; ri2 >= 0; ri2--) {
        if (outRows[ri2].balance != null) { res.closing = round2(outRows[ri2].balance); break; }
      }
    }
    return validate(res, opts);
  }

  function setBalSheet(res, which, cells, columns) {
    var v = null;
    cells.forEach(function (c) {
      if (v != null) return;
      var col = columns.find(function (x) { return x.idx === c.idx; });
      if (col && col.field === 'balance') { var a = parseAmount(c.text); if (a) v = a.value; }
    });
    if (v == null) cells.forEach(function (c) { if (v == null && isNumericCell(c.text)) { var a = parseAmount(c.text); if (a) v = a.value; } });
    if (v != null) res[which] = round2(v);
  }

  /* ---------- validation ---------- */

  function validate(res, opts) {
    var rows = res.rows;
    // Some statements print a single signed amount column (negative = money out)
    // instead of separate debit and credit columns. Split those by sign.
    if (rows.length) {
      var allCredit = rows.every(function (r) { return r.debit == null; });
      var allDebit = rows.every(function (r) { return r.credit == null; });
      var anyNeg = rows.some(function (r) {
        return (r.credit != null && r.credit < 0) || (r.debit != null && r.debit < 0);
      });
      if (anyNeg && (allCredit || allDebit)) {
        rows.forEach(function (r) {
          if (allCredit && r.credit != null && r.credit < 0) { r.debit = round2(-r.credit); r.credit = null; }
          else if (allDebit && r.debit != null && r.debit < 0) { r.credit = round2(-r.debit); r.debit = null; }
        });
      }
    }
    // dates printed in the Hijri calendar are converted, and the user is told so
    var hijriRows = rows.filter(function (r) { return r.dateObj && r.dateObj.hijri; }).length;
    if (hijriRows) {
      res.meta = res.meta || {};
      res.meta.hijriRows = hijriRows;
      res.warnings.push({ code: 'hijri_converted', params: { n: hijriRows } });
    }
    var debit = 0, credit = 0;
    rows.forEach(function (r) { debit += r.debit || 0; credit += r.credit || 0; });
    res.totals = { debit: round2(debit), credit: round2(credit) };

    // derive debit/credit from balance movement when columns are missing
    var noAmounts = rows.every(function (r) { return r.debit == null && r.credit == null; });
    var hasBalance = rows.filter(function (r) { return r.balance != null; }).length >= Math.max(3, rows.length * 0.6);
    if (noAmounts && hasBalance) {
      var prev = null;
      rows.forEach(function (r) {
        if (r.balance == null) return;
        if (prev == null) { prev = r.balance; return; }
        var delta = round2(r.balance - prev);
        r.debit = delta < 0 ? round2(-delta) : null;
        r.credit = delta > 0 ? delta : null;
        prev = r.balance;
      });
      res.warnings.push({ code: 'amounts_from_balance' });
      debit = 0; credit = 0;
      rows.forEach(function (r) { debit += r.debit || 0; credit += r.credit || 0; });
      res.totals = { debit: round2(debit), credit: round2(credit) };
    }

    // rows with a balance but no amount: accept an unassigned number only when the
    // balance movement proves it is the amount for that row
    var recovered = 0;
    var prevBal0 = res.opening;
    rows.forEach(function (r) {
      if (r.balance == null) { return; }
      if (prevBal0 != null && r.debit == null && r.credit == null && r.candidates && r.candidates.length) {
        var delta = round2(r.balance - prevBal0);
        for (var i = 0; i < r.candidates.length; i++) {
          if (Math.abs(Math.abs(delta) - r.candidates[i]) <= 0.02) {
            if (delta < 0) r.debit = round2(-delta); else r.credit = delta;
            r.recovered = true;
            recovered++;
            break;
          }
        }
      }
      prevBal0 = r.balance;
    });
    if (recovered) {
      debit = 0; credit = 0;
      rows.forEach(function (r) { debit += r.debit || 0; credit += r.credit || 0; });
      res.totals = { debit: round2(debit), credit: round2(credit) };
      res.warnings.push({ code: 'amounts_recovered', params: { n: recovered } });
    }

    // per-row continuity against the balance column
    var bad = 0, checked = 0, examples = [];
    var prevBal = res.opening;
    rows.forEach(function (r) {
      if (r.balance == null) return;
      if (prevBal != null) {
        // debit may arrive signed (some banks print withdrawals as -300.00).
        // A negative debit already carries its direction, so add it as-is;
        // a positive debit is a withdrawal and is subtracted.
        var d = r.debit || 0;
        var expected = round2(prevBal + (r.credit || 0) + (d < 0 ? d : -d));
        checked++;
        if (Math.abs(expected - r.balance) > 0.02) {
          bad++;
          if (examples.length < 3) examples.push({ row: r, expected: expected });
        }
      }
      prevBal = r.balance;
    });
    res.checks.continuity = { checked: checked, bad: bad, examples: examples };

    if (res.opening != null && res.closing != null) {
      var computed = round2(res.opening + credit + (debit < 0 ? debit : -debit));
      res.checks.balanceCheck = { ok: Math.abs(computed - res.closing) <= 0.02, computed: computed, stated: res.closing };
      if (!res.checks.balanceCheck.ok) res.warnings.push({ code: 'balance_mismatch', params: { computed: computed, stated: res.closing } });
    } else {
      res.checks.balanceCheck = { ok: null, computed: null, stated: res.closing };
    }
    if (checked >= 3 && bad > 0) {
      res.warnings.push({ code: 'continuity', params: { bad: bad, checked: checked } });
    }
    if (res.declared && (res.declared.debit != null || res.declared.credit != null)) {
      var dD = res.declared.debit == null ? null : round2(res.totals.debit - res.declared.debit);
      var dC = res.declared.credit == null ? null : round2(res.totals.credit - res.declared.credit);
      var off = (dD != null && Math.abs(dD) > 0.02) || (dC != null && Math.abs(dC) > 0.02);
      res.checks.totals = { ok: !off, computed: res.totals, declared: res.declared, diff: { debit: dD, credit: dC } };
      if (off) res.warnings.push({ code: 'totals_mismatch', params: { dd: dD, dc: dC } });
    }
    if (!rows.length) res.warnings.push({ code: 'no_rows' });
    if (res.meta.source === 'cluster') res.warnings.push({ code: 'cluster_layout' });
    if (res.skipped.length) res.warnings.push({ code: 'skipped', params: { n: res.skipped.length } });
    var missingDate = rows.filter(function (r) { return !r.date; }).length;
    res.ok = rows.length > 0;
    res.rows.forEach(function (r, i) { r.n = i + 1; });
    return res;
  }

  /* ---------- bank detection ---------- */

  function detectBank(text) {
    var t = P.normKey(text);
    var banks = [
      { id: 'alrajhi', re: /(الراجحي|al rajhi|alrajhi)/, ar: 'مصرف الراجحي', en: 'Al Rajhi Bank' },
      { id: 'snb', re: /(الاهلي السعودي|البنك الاهلي|saudi national bank|\bsnb\b|alahli|ncbc)/, ar: 'البنك الأهلي السعودي', en: 'Saudi National Bank' },
      { id: 'enbd', re: /(emirates nbd|الامارات دبي الوطني|دبي الوطني|\benbd\b)/, ar: 'بنك الإمارات دبي الوطني', en: 'Emirates NBD' },
      { id: 'riyad', re: /(بنك الرياض|riyad bank)/, ar: 'بنك الرياض', en: 'Riyad Bank' },
      { id: 'sab', re: /(البنك السعودي الاول|saudi awwal|\bsab\b)/, ar: 'البنك السعودي الأول', en: 'SAB' },
      { id: 'fab', re: /(first abu dhabi|\bfab\b|بنك ابوظبي الاول)/, ar: 'بنك أبوظبي الأول', en: 'First Abu Dhabi Bank' },
      { id: 'mashreq', re: /(mashreq|المشرق)/, ar: 'بنك المشرق', en: 'Mashreq' },
      { id: 'adcb', re: /(\badcb\b|ابوظبي التجاري)/, ar: 'بنك أبوظبي التجاري', en: 'ADCB' },
      { id: 'qnb', re: /(qnb|قطر الوطني)/, ar: 'بنك قطر الوطني', en: 'QNB' },
      { id: 'hsbc', re: /(hsbc)/, ar: 'HSBC', en: 'HSBC' },
      { id: 'cib', re: /(البنك التجاري الدولي|\bcib\b)/, ar: 'البنك التجاري الدولي', en: 'CIB Egypt' },
      { id: 'nbe', re: /(الاهلي المصري|national bank of egypt|\bnbe\b)/, ar: 'البنك الأهلي المصري', en: 'National Bank of Egypt' }
    ];
    for (var i = 0; i < banks.length; i++) if (banks[i].re.test(t)) return banks[i];
    return null;
  }

  /* ---------- reconciliation ---------- */

  function tokens(s) {
    return P.normKey(s).replace(/[^\u0600-\u06FFa-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1; });
  }
  function similarity(a, b) {
    var A = tokens(a), B = tokens(b);
    if (!A.length || !B.length) return 0;
    var setB = {}; B.forEach(function (w) { setB[w] = 1; });
    var hit = 0; A.forEach(function (w) { if (setB[w]) hit++; });
    return hit / Math.max(A.length, B.length);
  }
  function dayDiff(a, b) {
    if (!a || !b) return Infinity;
    return Math.abs((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
  }

  function buildLedger(dr, columns, opts) {
    var rows = [];
    dr.forEach(function (r) {
      var picked = { date: null, desc: [], debit: null, credit: null, balance: null, amount: null, dir: null };
      r.cells.forEach(function (cell) {
        var col = columns.find(function (c) { return c.idx === cell.idx; });
        var field = col ? col.field : null;
        if (field === 'date') { var d = parseDate(cell.text, opts.dayFirst); if (d) picked.date = d; return; }
        if (field === 'description') { picked.desc.push(cell.text); return; }
        if (AMOUNT_FIELDS.indexOf(field) !== -1) {
          var a = parseAmount(cell.text);
          if (a) {
            if (field === 'amount') { picked.amount = a; if (a.dir) picked.dir = a.dir; }
            else picked[field] = a.value;
          }
          return;
        }
        picked.desc.push(cell.text);
      });
      var row = rowFromPicked(picked, opts);
      if (row.debit == null && row.credit == null && (picked.amount == null)) return;
      row.signed = round2((row.credit || 0) - (row.debit || 0));
      if (row.signed === 0) row.signed = picked.amount ? picked.amount.value : 0;
      row.srcRow = r.srcRow;
      row.n = rows.length + 1;
      rows.push(row);
    });
    return rows;
  }

  function reconcile(statement, ledgerRows, opts) {
    opts = opts || {};
    var tol = opts.tolerance == null ? 0.01 : opts.tolerance;
    var win = opts.windowDays == null ? 3 : opts.windowDays;
    var used = {};
    var results = [];
    // pass 1: same date + same amount
    // pass 2: same amount inside the date window
    // pass 3 (optional): amount only
    var passes = [
      function (l, s) { return dayDiff(l.date, s.date) === 0 && Math.abs(l.signed - signedOf(s)) <= tol; },
      function (l, s) { return dayDiff(l.date, s.date) <= win && Math.abs(l.signed - signedOf(s)) <= tol; },
      function (l, s) { return opts.amountOnly && Math.abs(l.signed - signedOf(s)) <= tol; }
    ];
    ledgerRows.forEach(function (l) {
      var match = null, how = null;
      for (var p = 0; p < passes.length && !match; p++) {
        var best = null, bestScore = -1;
        statement.rows.forEach(function (s) {
          if (used[s.n]) return;
          if (!passes[p](l, s)) return;
          var score = (p === 2 ? 0 : 10 - dayDiff(l.date, s.date)) + similarity(l.desc, s.desc) * 2;
          if (score > bestScore) { bestScore = score; best = s; }
        });
        if (best) { match = best; how = ['exact', 'window', 'amount_only'][p]; }
      }
      if (match) used[match.n] = 1;
      results.push({ ledger: l, statement: match, how: how, dateDiff: match ? dayDiff(l.date, match.date) : null, similarity: match ? round2(similarity(l.desc, match.desc)) : 0 });
    });
    var unmatchedStatement = statement.rows.filter(function (s) { return !used[s.n]; });
    var unmatchedLedger = results.filter(function (r) { return !r.statement; }).map(function (r) { return r.ledger; });
    return {
      results: results,
      matched: results.filter(function (r) { return !!r.statement; }),
      unmatchedLedger: unmatchedLedger,
      unmatchedStatement: unmatchedStatement,
      summary: {
        ledgerCount: ledgerRows.length,
        statementCount: statement.rows.length,
        matched: results.filter(function (r) { return !!r.statement; }).length,
        unmatchedLedger: unmatchedLedger.length,
        unmatchedStatement: unmatchedStatement.length,
        ledgerTotal: round2(ledgerRows.reduce(function (a, r) { return a + r.signed; }, 0)),
        matchedTotal: round2(results.reduce(function (a, r) { return a + (r.statement ? r.ledger.signed : 0); }, 0))
      }
    };
  }
  function signedOf(s) { return round2((s.credit || 0) - (s.debit || 0)); }

  /* ---------- exports ---------- */

  var L = {
    ar: {
      date: 'التاريخ', desc: 'البيان', debit: 'مدين', credit: 'دائن', balance: 'الرصيد', page: 'الصفحة', n: '#',
      sheetRows: 'كشف موحد', sheetSummary: 'الملخص', sheetMatch: 'المطابقة', sheetUnStmt: 'غير مطابق - الكشف',
      sheetUnLed: 'غير مطابق - الدفتر', rows: 'عدد الحركات', totalDebit: 'إجمالي المدين', totalCredit: 'إجمالي الدائن',
      opening: 'الرصيد الافتتاحي', closing: 'الرصيد الختامي', bank: 'البنك', file: 'الملف', generated: 'تم الإنشاء',
      ledDate: 'تاريخ الدفتر', ledDesc: 'بيان الدفتر', ledAmount: 'مبلغ الدفتر', stDate: 'تاريخ الكشف',
      stDesc: 'بيان الكشف', stAmount: 'مبلغ الكشف', method: 'طريقة المطابقة', dayDiff: 'فرق الأيام', sim: 'تشابه الوصف'
    },
    en: {
      date: 'Date', desc: 'Description', debit: 'Debit', credit: 'Credit', balance: 'Balance', page: 'Page', n: '#',
      sheetRows: 'Statement', sheetSummary: 'Summary', sheetMatch: 'Reconciliation', sheetUnStmt: 'Unmatched - statement',
      sheetUnLed: 'Unmatched - ledger', rows: 'Transactions', totalDebit: 'Total debit', totalCredit: 'Total credit',
      opening: 'Opening balance', closing: 'Closing balance', bank: 'Bank', file: 'File', generated: 'Generated',
      ledDate: 'Ledger date', ledDesc: 'Ledger description', ledAmount: 'Ledger amount', stDate: 'Statement date',
      stDesc: 'Statement description', stAmount: 'Statement amount', method: 'Match type', dayDiff: 'Days apart', sim: 'Description similarity'
    }
  };

  function fmtNum(v) { return v == null ? '' : v.toFixed(2); }

  function toCsv(result, lang) {
    var t = L[lang] || L.ar;
    var out = [[t.date, t.desc, t.debit, t.credit, t.balance, t.page]];
    result.rows.forEach(function (r) {
      out.push([r.date || '', r.desc || '', fmtNum(r.debit), fmtNum(r.credit), fmtNum(r.balance), r.page || '']);
    });
    var esc = function (v) {
      v = String(v == null ? '' : v);
      return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    return '\ufeff' + out.map(function (row) { return row.map(esc).join(','); }).join('\r\n');
  }

  function toWorkbook(result, recon, lang) {
    var t = L[lang] || L.ar;
    var wb = XLSX.utils.book_new();
    var aoa = [[t.date, t.desc, t.debit, t.credit, t.balance, t.page]];
    result.rows.forEach(function (r) {
      aoa.push([r.date || '', r.desc || '', r.debit == null ? '' : r.debit, r.credit == null ? '' : r.credit, r.balance == null ? '' : r.balance, r.page || '']);
    });
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 12 }, { wch: 52 }, { wch: 13 }, { wch: 13 }, { wch: 15 }, { wch: 8 }];
    XLSX.utils.book_append_sheet(wb, ws, t.sheetRows);

    var sum = [[t.sheetSummary, ''], [t.file, result.fileName || ''], [t.bank, result.bank ? result.bank[lang] : ''],
      [t.rows, result.rows.length], [t.totalDebit, result.totals.debit], [t.totalCredit, result.totals.credit],
      [t.opening, result.opening == null ? '' : result.opening], [t.closing, result.closing == null ? '' : result.closing],
      [t.generated, new Date().toISOString().slice(0, 16).replace('T', ' ')]];
    var ws2 = XLSX.utils.aoa_to_sheet(sum);
    ws2['!cols'] = [{ wch: 24 }, { wch: 40 }];
    XLSX.utils.book_append_sheet(wb, ws2, t.sheetSummary);

    if (recon) {
      var m = [[t.method, t.dayDiff, t.ledDate, t.ledDesc, t.ledAmount, t.stDate, t.stDesc, t.stAmount, t.sim]];
      recon.matched.forEach(function (r) {
        m.push([r.how, r.dateDiff, r.ledger.date || '', r.ledger.desc || '', r.ledger.signed,
          r.statement.date || '', r.statement.desc || '', signedOf(r.statement), r.similarity]);
      });
      var ws3 = XLSX.utils.aoa_to_sheet(m);
      ws3['!cols'] = [{ wch: 12 }, { wch: 9 }, { wch: 12 }, { wch: 34 }, { wch: 13 }, { wch: 12 }, { wch: 34 }, { wch: 13 }, { wch: 9 }];
      XLSX.utils.book_append_sheet(wb, ws3, t.sheetMatch);

      var us = [[t.date, t.desc, t.debit, t.credit, t.balance]];
      recon.unmatchedStatement.forEach(function (r) { us.push([r.date || '', r.desc || '', r.debit == null ? '' : r.debit, r.credit == null ? '' : r.credit, r.balance == null ? '' : r.balance]); });
      var ws4 = XLSX.utils.aoa_to_sheet(us);
      ws4['!cols'] = [{ wch: 12 }, { wch: 52 }, { wch: 13 }, { wch: 13 }, { wch: 15 }];
      XLSX.utils.book_append_sheet(wb, ws4, t.sheetUnStmt);

      var ul = [[t.ledDate, t.ledDesc, t.ledAmount]];
      recon.unmatchedLedger.forEach(function (r) { ul.push([r.date || '', r.desc || '', r.signed]); });
      var ws5 = XLSX.utils.aoa_to_sheet(ul);
      ws5['!cols'] = [{ wch: 12 }, { wch: 52 }, { wch: 13 }];
      XLSX.utils.book_append_sheet(wb, ws5, t.sheetUnLed);
    }
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }

  global.KashfStatement = {
    fromPdf: fromPdf, fromSheet: fromSheet, finishBuild: finishBuild, validate: validate,
    detectLayout: detectLayout, detectByClustering: detectByClustering, boundsFor: boundsFor, calibrateAmounts: calibrateAmounts,
    pickField: pickField, rowFromPicked: rowFromPicked, buildLedger: buildLedger, reconcile: reconcile,
    toCsv: toCsv, toWorkbook: toWorkbook, detectBank: detectBank, cellText: cellText,
    parseCsv: parseCsv, findHeader: findHeader, dataRowsOf: dataRowsOf, sheetMatrix: sheetMatrix, signedOf: signedOf,
    L: L, parseAmount: parseAmount, parseDate: parseDate, isNumericCell: isNumericCell,
    BAL_OPEN_RE: BAL_OPEN_RE, BAL_CLOSE_RE: BAL_CLOSE_RE, PAGE_RE: PAGE_RE, TOTAL_RE: TOTAL_RE
  };
})(typeof window !== 'undefined' ? window : globalThis);
