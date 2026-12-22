/* كشف — من نص فاتورة عربية إلى قيد محاسبي. كل الحساب جوه المتصفح. */
(function (root) {
  'use strict';

  var AR_MONTHS = {
    'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'مايو': 5, 'يونيو': 6,
    'يوليو': 7, 'اغسطس': 8, 'أغسطس': 8, 'سبتمبر': 9, 'اكتوبر': 10, 'أكتوبر': 10,
    'نوفمبر': 11, 'ديسمبر': 12
  };

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); })
      .replace(/[\u066B]/g, '.').replace(/[\u066C]/g, ',')
      .replace(/[\u066A\u06D6]/g, '%')
      .replace(/[\u060C]/g, ',')
      .replace(/\u00A0/g, ' ');
  }

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  function toNum(s) {
    var t = norm(s).replace(/[^0-9.,\-]/g, '');
    if (!t) return null;
    // 1.234,56 → 1234.56 ; 1,234.56 → 1234.56 ; 1,234 → 1234
    var lastComma = t.lastIndexOf(','), lastDot = t.lastIndexOf('.');
    if (lastComma > -1 && lastDot > -1) {
      if (lastComma > lastDot) t = t.replace(/\./g, '').replace(',', '.');
      else t = t.replace(/,/g, '');
    } else if (lastComma > -1) {
      var afterComma = t.length - lastComma - 1;
      t = (afterComma === 3 && t.indexOf(',') === t.length - 4) ? t.replace(/,/g, '') : t.replace(',', '.');
    }
    var v = parseFloat(t);
    return isFinite(v) ? v : null;
  }

  function numbersIn(line) {
    var out = [];
    var re = /-?\d[\d,]*(?:\.\d+)?/g, m;
    var s = norm(line);
    while ((m = re.exec(s))) {
      var after = s.slice(m.index + m[0].length).replace(/^\s+/, '');
      if (after.charAt(0) === '%') continue; // نسبة الضريبة مش مبلغ
      var v = toNum(m[0]);
      if (v == null) continue;
      out.push(v);
    }
    return out;
  }

  function lastNumber(line) {
    var n = numbersIn(line);
    return n.length ? n[n.length - 1] : null;
  }

  function findDate(text) {
    var t = norm(text);
    var m = t.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    m = t.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
    if (m) {
      var y = m[3].length === 2 ? '20' + m[3] : m[3];
      return y + '-' + pad(m[2]) + '-' + pad(m[1]);
    }
    var names = Object.keys(AR_MONTHS).join('|');
    m = t.match(new RegExp('(\\d{1,2})\\s+(' + names + ')\\s+(\\d{4})'));
    if (m) return m[3] + '-' + pad(AR_MONTHS[m[2]]) + '-' + pad(m[1]);
    return null;
  }

  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }

  function findInvoiceNo(text) {
    var t = norm(text);
    var m = t.match(/(?:فاتوره|فاتورة|invoice|inv)\s*(?:رقم|no\.?|number|#)?\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]{1,20})/i);
    if (m) return m[1];
    m = t.match(/(?:رقم)\s*[:#-]?\s*([A-Za-z0-9][A-Za-z0-9\-\/]{1,20})/);
    return m ? m[1] : null;
  }

  function findSupplier(text) {
    var lines = norm(text).split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      var m = l.match(/(?:المورد|البائع|الموردون|supplier|vendor|seller)\s*[:：-]?\s*(.+)$/i);
      if (m && m[1].trim()) return m[1].replace(/[.،,]\s*$/, '').trim();
    }
    for (var j = 0; j < lines.length; j++) {
      var s = lines[j].trim();
      if (!s) continue;
      if (/\d{3,}/.test(s)) continue;
      if (SUB_RE.test(s) || VAT_RE.test(s) || TOT_RE.test(s)) continue;
      if (/(فاتورة|invoice|تاريخ|date|إيصال|ايصال|الدفع|الساعة|رقم)/i.test(s)) continue;
      return s;
    }
    return null;
  }

  function findRate(text) {
    var t = norm(text);
    var m = t.match(/(\d{1,2}(?:\.\d+)?)\s*%/);
    return m ? parseFloat(m[1]) : null;
  }

  var SUB_RE = /(قبل\s*الضريب|غير\s*شامل|الخاضع|الصافي|sub\s*-?\s*total|before\s*(vat|tax)|excl)/i;
  var VAT_RE = /(ضريب|قيمة\s*مضاف|ض\.?\s*ق\.?\s*م|vat\b|tax\b)/i;
  var TOT_RE = /(الاجمالي|الإجمالي|اجمالي|إجمالي|المجموع|مجموع|شامل\s*الضريب|grand\s*total|total\b)/i;

  function parseInvoice(text) {
    var t = norm(text || '');
    var lines = t.split(/\r?\n/);
    var out = { date: findDate(t), number: findInvoiceNo(t), supplier: findSupplier(t), rate: findRate(t), subtotal: null, vat: null, total: null };
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (!l.trim()) continue;
      var v = lastNumber(l);
      if (v == null) continue;
      if (SUB_RE.test(l) && out.subtotal == null) { out.subtotal = v; continue; }
      if (VAT_RE.test(l) && !TOT_RE.test(l) && out.vat == null) { out.vat = v; continue; }
      if (TOT_RE.test(l) && out.total == null) { out.total = v; }
    }
    return out;
  }

  function compute(f) {
    var sub = numOrNull(f.subtotal), vat = numOrNull(f.vat), total = numOrNull(f.total);
    var rate = numOrNull(f.rate);
    var derived = null;
    if (sub != null && vat != null) { total = round2(sub + vat); }
    else if (sub != null && total != null) { vat = round2(total - sub); }
    else if (total != null && vat != null) { sub = round2(total - vat); }
    else if (sub != null && rate != null) { vat = round2(sub * rate / 100); total = round2(sub + vat); }
    else if (total != null && rate != null) { sub = round2(total / (1 + rate / 100)); vat = round2(total - sub); }
    else if (sub != null) { vat = 0; total = sub; derived = 'novat'; }
    if (sub != null && vat != null && total != null) {
      var diff = round2(total - (sub + vat));
      if (Math.abs(diff) > 0.02) derived = 'mismatch';
    }
    return {
      subtotal: sub, vat: vat, total: total, rate: rate,
      diff: (sub != null && vat != null && total != null) ? round2(total - (sub + vat)) : null,
      flag: derived
    };
  }

  function numOrNull(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : toNum(v);
    return n == null ? null : round2(n);
  }

  function entryRows(f, e) {
    var rows = [];
    rows.push({ account: f.expenseAccount || 'مشتريات / مصروف', debit: e.subtotal, credit: null });
    if (e.vat && Math.abs(e.vat) > 0.001) {
      rows.push({ account: f.vatAccount || 'ضريبة القيمة المضافة على المشتريات', debit: e.vat, credit: null });
    }
    rows.push({ account: f.payableAccount || 'الموردون / الدائنون', debit: null, credit: e.total });
    return rows;
  }

  var api = { norm: norm, parseInvoice: parseInvoice, compute: compute, entryRows: entryRows, toNum: toNum, round2: round2, findDate: findDate };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.KashfInvoice = api;

  /* ---------- DOM ---------- */
  if (typeof document === 'undefined') return;

  function $(id) { return document.getElementById(id); }
  function money(n, cur) {
    if (n == null || n === '') return '—';
    var s = Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return s + ' ' + (cur || '');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  var state = { parsed: null, entry: null };

  function readForm() {
    return {
      date: $('invDate').value,
      number: $('invNo').value,
      supplier: $('invSupplier').value,
      rate: $('invRate').value,
      subtotal: $('invSub').value,
      vat: $('invVat').value,
      total: $('invTotal').value,
      expenseAccount: $('accExpense').value,
      vatAccount: $('accVat').value,
      payableAccount: $('accPayable').value,
      currency: $('invCur').value
    };
  }

  function render() {
    var f = readForm();
    var e = compute(f);
    state.entry = e;
    var cur = f.currency;
    var body = $('entryBody');
    var rows = entryRows(f, e);
    var td = 0, tc = 0;
    body.innerHTML = rows.map(function (r) {
      td += r.debit || 0; tc += r.credit || 0;
      return '<tr><td class="desc">' + esc(r.account) + '</td>' +
        '<td class="num">' + (r.debit == null ? '—' : money(r.debit, cur)) + '</td>' +
        '<td class="num">' + (r.credit == null ? '—' : money(r.credit, cur)) + '</td></tr>';
    }).join('');
    td = round2(td); tc = round2(tc);
    $('entryFoot').innerHTML = '<tr><th>الإجمالي</th><th class="num">' + money(td, cur) + '</th><th class="num">' + money(tc, cur) + '</th></tr>';
    var bal = round2(td - tc);
    var box = $('entryCheck');
    if (Math.abs(bal) < 0.01) {
      box.className = 'notice ok';
      box.textContent = 'القيد متوازن: مجموع المدين = مجموع الدائن (' + money(td, cur) + ').';
    } else {
      box.className = 'notice bad';
      box.textContent = 'القيد مش متوازن: فرق ' + money(bal, cur) + '. راجع الأرقام — غالبًا الإجمالي والضريبة مش متسقين.';
    }
    var warn = $('entryWarn');
    if (e.flag === 'mismatch') {
      warn.hidden = false;
      warn.textContent = 'الإجمالي شامل الضريبة اللي في الفاتورة مش مساوي (قبل الضريبة + الضريبة): الفرق ' + money(e.diff, cur) + '. راجع الفاتورة قبل ما تسجّل.';
    } else if (e.flag === 'novat') {
      warn.hidden = false;
      warn.textContent = 'مفيش ضريبة في الأرقام اللي دخلتها، فالقيد طلع بدون سطر ضريبة. لو الفاتورة عليها ضريبة، اكتب نسبتها أو مبلغها.';
    } else {
      warn.hidden = true;
      warn.textContent = '';
    }
    $('entryMeta').textContent = [
      f.date ? 'التاريخ: ' + f.date : '',
      f.number ? 'فاتورة رقم: ' + f.number : '',
      f.supplier ? 'المورد: ' + f.supplier : ''
    ].filter(Boolean).join(' · ') || 'مفيش تاريخ ولا رقم فاتورة — تقدر تكتبهم فوق.';
  }

  function fill(parsed) {
    state.parsed = parsed;
    $('invDate').value = parsed.date || '';
    $('invNo').value = parsed.number || '';
    $('invSupplier').value = parsed.supplier || '';
    $('invRate').value = parsed.rate != null ? String(parsed.rate) : '';
    $('invSub').value = parsed.subtotal != null ? parsed.subtotal : '';
    $('invVat').value = parsed.vat != null ? parsed.vat : '';
    $('invTotal').value = parsed.total != null ? parsed.total : '';
    render();
  }

  function entryText() {
    var f = readForm(), e = state.entry || compute(f), cur = f.currency;
    var rows = entryRows(f, e);
    var lines = [];
    lines.push('قيد فاتورة' + (f.number ? ' رقم ' + f.number : '') + (f.date ? ' — تاريخ ' + f.date : ''));
    if (f.supplier) lines.push('المورد: ' + f.supplier);
    lines.push('');
    lines.push('الحساب\tمدين\tدائن');
    rows.forEach(function (r) {
      lines.push(r.account + '\t' + (r.debit == null ? '' : money(r.debit, cur)) + '\t' + (r.credit == null ? '' : money(r.credit, cur)));
    });
    var td = round2(rows.reduce(function (a, r) { return a + (r.debit || 0); }, 0));
    var tc = round2(rows.reduce(function (a, r) { return a + (r.credit || 0); }, 0));
    lines.push('الإجمالي\t' + money(td, cur) + '\t' + money(tc, cur));
    return lines.join('\n');
  }

  function csvText() {
    var f = readForm(), e = state.entry || compute(f), cur = f.currency;
    var rows = entryRows(f, e);
    var q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
    var out = ['التاريخ,رقم الفاتورة,المورد,الحساب,مدين,دائن,العملة'];
    rows.forEach(function (r) {
      out.push([q(f.date), q(f.number), q(f.supplier), q(r.account),
        r.debit == null ? '' : r.debit, r.credit == null ? '' : r.credit, q(cur)].join(','));
    });
    return '\ufeff' + out.join('\r\n') + '\r\n';
  }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function init() {
    if (!$('invTool')) return;
    var sample = [
      'فاتورة ضريبية',
      'رقم الفاتورة: 8842',
      'التاريخ: 12/09/2026',
      'المورد: شركة النور للتوريدات',
      'الإجمالي قبل الضريبة: 5,000.00',
      'ضريبة القيمة المضافة 14%: 700.00',
      'الإجمالي شامل الضريبة: 5,700.00'
    ].join('\n');
    $('invText').placeholder = sample;
    $('btnParse').addEventListener('click', function () {
      var txt = $('invText').value.trim();
      if (!txt) { $('parseNote').textContent = 'الصق نص الفاتورة الأول.'; return; }
      var p = parseInvoice(txt);
      fill(p);
      var found = [p.date && 'تاريخ', p.number && 'رقم فاتورة', p.supplier && 'مورد',
        p.subtotal != null && 'قبل الضريبة', p.vat != null && 'ضريبة', p.total != null && 'إجمالي'].filter(Boolean);
      $('parseNote').textContent = found.length
        ? 'اتقرأ: ' + found.join(' · ') + '. راجع الأرقام في الخانات تحت.'
        : 'مقدرتش أطلّع أرقام من النص — اكتب التاريخ والمبالغ في الخانات تحت.';
    });
    $('btnSample').addEventListener('click', function () {
      $('invText').value = sample;
      fill(parseInvoice(sample));
      $('parseNote').textContent = 'ده مثال — بدّل النص بنص فاتورتك.';
    });
    ['invDate', 'invNo', 'invSupplier', 'invRate', 'invSub', 'invVat', 'invTotal', 'accExpense', 'accVat', 'accPayable', 'invCur'].forEach(function (id) {
      $(id).addEventListener('input', render);
      $(id).addEventListener('change', render);
    });
    $('btnCopy').addEventListener('click', function () {
      var t = entryText();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { $('copyNote').textContent = 'اتنسخ.'; },
          function () { $('copyNote').textContent = 'النسخ مش مسموح في المتصفح — اختار النص من الجدول.'; });
      } else { $('copyNote').textContent = 'النسخ مش متاح — اختار النص من الجدول.'; }
    });
    $('btnCsv').addEventListener('click', function () {
      download('journal-entry.csv', csvText());
    });
    // ابدأ بمثال جاهز عشان الزائر يشوف القيد على طول
    $('invText').value = sample;
    fill(parseInvoice(sample));
    $('parseNote').textContent = 'ده مثال — امسح النص والصق نص فاتورتك، أو عدّل الأرقام في الخانات.';
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : this);
