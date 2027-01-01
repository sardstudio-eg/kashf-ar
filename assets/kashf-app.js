/* كشف / Kashf — app UI */
(function () {
  'use strict';
  var S = window.KashfStatement, P = window.KashfParse;

  var T = {
    ar: {
      brand: 'كشف', 'nav.home': 'الرئيسية', 'nav.tool': 'الأداة', 'nav.articles': 'المقالات',
      'nav.buy': 'النسخة المحلية — 19 دولار', 'buy.btn': 'النسخة المحلية — 19 دولار', 'buy.foot': 'النسخة المحلية — 19 دولار',
      'buy.cta.title': 'تحتاج الأداة على جهازك بدون إنترنت؟',
      'buy.cta.body': 'النسخة المحلية من «كشف» ملف ZIP بيشتغل على جهازك بدون إنترنت وبدون حساب — نفس الأداة، 19 دولار مرة واحدة.',
      'buy.cta.link': 'النسخة المحلية — 19 دولار',
      'bar.title': 'عايز الأداة تشتغل على جهازك بدون إنترنت؟',
      'app.h1': 'حوّل كشف الحساب إلى جدول إكسل نضيف',
      'app.sub': 'اسحب كشف الحساب (PDF رقمي أو Excel/CSV). الأداة تقرأ الأعمدة، توحّدها، وتطلع لك ملف إكسل جاهز — وممكن تطابقه مع دفتر الحركات في نفس الصفحة.',
      'badge.local': 'الملف ما بيترفعش على أي سيرفر', 'badge.banks': 'الراجحي · الأهلي السعودي · الإمارات دبي الوطني', 'badge.free': 'مجاني',
      'drop.title': 'اسحب الملف هنا أو اضغط للاختيار',
      'drop.hint': 'PDF رقمي (مش صورة ممسوحة) · XLSX · XLS · CSV — حتى 20 ميجا',
      'drop.demo': 'مش معاك كشف دلوقتي؟ جرّب على كشف تجريبي',
      'status.reading': 'بيقرأ الملف…', 'status.pages': 'بيقرأ الصفحة {p} من {n}…', 'status.working': 'بيشتغل…',
      'btn.xlsx': 'تنزيل Excel', 'btn.csv': 'تنزيل CSV', 'btn.reset': 'ملف تاني',
      'map.title': 'تصحيح الأعمدة لو البنك مختلف',
      'map.hint': 'الأداة عرفت الأعمدة تلقائيًا. لو حاجة غلط، غيّر نوع العمود هنا والجدول يتحدّث فورًا.',
      'th.date': 'التاريخ', 'th.desc': 'البيان', 'th.debit': 'مدين', 'th.credit': 'دائن', 'th.balance': 'الرصيد',
      'f.date': 'التاريخ', 'f.description': 'البيان', 'f.debit': 'مدين', 'f.credit': 'دائن', 'f.balance': 'الرصيد',
      'f.amount': 'مبلغ', 'f.direction': 'نوع (مدين/دائن)', 'f.reference': 'مرجع', 'f.ignore': 'تجاهل',
      'sum.rows': 'عدد الحركات', 'sum.debit': 'إجمالي المدين', 'sum.credit': 'إجمالي الدائن',
      'sum.opening': 'الرصيد الافتتاحي', 'sum.closing': 'الرصيد الختامي', 'sum.check': 'فحص الرصيد', 'sum.bank': 'البنك',
      'sum.totalscheck': 'فحص الإجماليات',
      'check.ok': 'مطابق', 'check.bad': 'فيه فرق', 'check.na': 'مش متاح',
      'w.scanned_pdf': 'الملف ده صورة ممسوحة (Scan) مش PDF نصي، فمفيش نص أستخرجه. الحل: اطلب من البنك نسخة PDF رقمية، أو حوّله بـ OCR الأول ثم ارفعه تاني.',
      'w.no_header': 'مش قادر أحدد صف العناوين (التاريخ/البيان/مدين/دائن/الرصيد). لو الكشف بتنسيق مختلف، ابعتهولنا ونضيفه.',
      'w.empty_sheet': 'الملف فاضي أو مفيش فيه صفوف.',
      'w.no_rows': 'مفيش حركات اتقريت من الملف.',
      'w.balance_mismatch': 'مجموع الحركات مش موصّل لنفس الرصيد الختامي: المحسوب {computed} والمكتوب في الكشف {stated}. غالبًا فيه صف مش مقروء أو عمود غلط — راجع الصفوف.',
      'w.continuity': 'الرصيد مش ماشي بانتظام في {bad} من {checked} صف. يعني ممكن عمود المدين/الدائن متبادل — جرّب تصحيح الأعمدة.',
      'w.totals_mismatch': 'مجاميع الأداة مش مطابقة لسطر الإجمالي في الكشف: فرق المدين {dd} وفرق الدائن {dc}. راجع الصفوف وقائمة «أسطر لم تُقرأ».',
      'w.skipped': 'فيه {n} سطر في الملف مش قادر أقراه كحركة (ممكن يكون عنوان أو إجمالي). شوف قائمة «أسطر لم تُقرأ» تحت.',
      'w.cluster_layout': 'مفيش صف عناوين واضح، فالأعمدة اتخمنت من مكان الأرقام. راجع الجدول واستخدم تصحيح الأعمدة لو محتاج.',
      'w.password_required': 'الكشف محمي بكلمة سر. اكتب كلمة السر تحت — بتتفك جوه متصفحك ومش بتتبعت لأي مكان.',
      'w.password_wrong': 'كلمة السر غلط. جرّب تاني — غالبًا هي الرقم القومي أو رقم الحساب عند بنك مصر.',
      'w.hijri_converted': 'التواريخ في الكشف ده هجرية، واتحولت للميلادي في الجدول ({n} حركة).',
      'lim.title': 'إيه اللي بيشتغل وإيه اللي لأ',
      'lim.ok': 'بيشتغل: PDF رقمي، أرقام هندية (١٢٣٤)، تواريخ هجرية (أم القرى)، وإكسل أو CSV.',
      'lim.no1': 'ممسوح (صورة): مفيش قراءة صور — اطلب نسخة رقمية من البنك.',
      'lim.no2': 'أكتر من حساب في ملف واحد: بيقرا الحساب الأول بس.',
      'lim.no3': 'تاريخ هجري بره ١٤٠٠–١٥٠٠ هـ: مش بيتحول.',
      'lim.no4': 'كشف من غير صف عناوين: الأعمدة بتتخمّن وممكن تغلط.',
      'w.amounts_recovered': 'فيه {n} حركة المبلغ بتاعها مش في عمود واضح، فأخدته من فرق الرصيد وأكدته — راجعها لو تحب.',
      'w.amounts_from_balance': 'الكشف مكنش فيه أعمدة مدين/دائن، فاستخرجت المبالغ من فرق الرصيد بين كل صف والتالي.',
      'w.ok': 'تمام: مجموع الحركات موصّل بنفس الرصيد الختامي.',
      'skipped.title': 'أسطر لم تُقرأ',
      'rec.title': 'المطابقة مع دفتر الحركات',
      'rec.sub': 'ارفع ملف الدفتر (Excel أو CSV) بأعمدة: التاريخ، البيان، المبلغ (أو مدين/دائن). الأداة تطابق بالمبلغ والتاريخ وتوريك اللي مش مطابق في الاتجاهين.',
      'rec.window': 'سماح فرق التاريخ (أيام)', 'rec.amountOnly': 'طابِق بالمبلغ بس لو التاريخ مختلف', 'rec.run': 'شغّل المطابقة',
      'rec.matched': 'مطابق', 'rec.unmatchedLedger': 'في الدفتر ومش في الكشف', 'rec.unmatchedStatement': 'في الكشف ومش في الدفتر',
      'rec.total': 'إجمالي الدفتر', 'rec.matchedTotal': 'إجمالي المطابق',
      'rec.ledgerFile': 'ملف الدفتر', 'rec.needLedger': 'اختار ملف الدفتر الأول.',
      'rec.none': 'مفيش صفوف غير مطابقة.',
      'rec.th.date': 'التاريخ', 'rec.th.desc': 'البيان', 'rec.th.amount': 'المبلغ', 'rec.th.how': 'طريقة المطابقة', 'rec.th.days': 'فرق الأيام',
      'how.1t': '١. الملف بيتقرأ عندك', 'how.1b': 'كل الحساب بيحصل جوه المتصفح. مفيش رفع، مفيش سيرفر، مفيش تخزين.',
      'how.2t': '٢. الأعمدة بتتوحّد', 'how.2b': 'التاريخ، البيان، مدين، دائن، الرصيد — بأسماء عربية أو إنجليزية.',
      'how.3t': '٣. تطلع بإكسل نضيف', 'how.3b': 'ملف واحد فيه الكشف + نتيجة المطابقة، جاهز للشغل.',
      'foot.right': 'كشف — أداة تحويل كشوف الحسابات العربية.', 'foot.privacy': 'الملفات بتتعالج داخل متصفحك فقط.',
      'err.unsupported': 'نوع الملف ده مش مدعوم. المسموح: PDF، XLSX، XLS، CSV.',
      'err.pdf': 'حصلت مشكلة في قراءة الـ PDF: {msg}. لو الملف محمي بكلمة سر، اكتبها في خانة الباسورد تحت.',
      'err.ledger': 'مش قادر أقرأ ملف الدفتر: {msg}',
      'pw.title': 'الكشف محمي بكلمة سر',
      'pw.hint': 'اكتب كلمة سر الملف هنا. بتتفك جوه متصفحك ومش بتتبعت لأي مكان.',
      'pw.open': 'افتح الملف',
      'pager.of': 'من', 'pager.prev': 'السابق', 'pager.next': 'التالي',
      'rows.shown': 'عرض {a}–{b} من {n}',
      'demo.note': 'كشف تجريبي (بيانات وهمية) — نفس شكل كشوف البنوك.'
    },
    en: {
      brand: 'Kashf', 'nav.home': 'Home', 'nav.tool': 'Tool', 'nav.articles': 'Guides',
      'nav.buy': 'Local edition — $19', 'buy.btn': 'Local edition — $19', 'buy.foot': 'Local edition — $19',
      'buy.cta.title': 'Need the tool on your own machine, offline?',
      'buy.cta.body': 'The local edition of Kashf is a ZIP that runs on your machine with no internet and no account — same tool, $19 one time.',
      'buy.cta.link': 'Local edition — $19',
      'bar.title': 'Want it on your own machine, offline?',
      'app.h1': 'Turn a bank statement into a clean Excel table',
      'app.sub': 'Drop a statement (digital PDF or Excel/CSV). It reads the columns, normalises them and gives you an Excel file — then match it against your ledger on the same page.',
      'badge.local': 'Your file never leaves your browser', 'badge.banks': 'Al Rajhi · SNB · Emirates NBD', 'badge.free': 'Free',
      'drop.title': 'Drop the file here or click to choose',
      'drop.hint': 'Digital PDF (not a scan) · XLSX · XLS · CSV — up to 20 MB',
      'drop.demo': 'No statement handy? Try a demo statement',
      'status.reading': 'Reading the file…', 'status.pages': 'Reading page {p} of {n}…', 'status.working': 'Working…',
      'btn.xlsx': 'Download Excel', 'btn.csv': 'Download CSV', 'btn.reset': 'Another file',
      'map.title': 'Fix the columns if your bank differs',
      'map.hint': 'Columns were detected automatically. If something is off, change the column type here and the table updates immediately.',
      'th.date': 'Date', 'th.desc': 'Description', 'th.debit': 'Debit', 'th.credit': 'Credit', 'th.balance': 'Balance',
      'f.date': 'Date', 'f.description': 'Description', 'f.debit': 'Debit', 'f.credit': 'Credit', 'f.balance': 'Balance',
      'f.amount': 'Amount', 'f.direction': 'Dr/Cr flag', 'f.reference': 'Reference', 'f.ignore': 'Ignore',
      'sum.rows': 'Transactions', 'sum.debit': 'Total debit', 'sum.credit': 'Total credit',
      'sum.opening': 'Opening balance', 'sum.closing': 'Closing balance', 'sum.check': 'Balance check', 'sum.bank': 'Bank',
      'sum.totalscheck': 'Totals check',
      'check.ok': 'Matches', 'check.bad': 'Difference', 'check.na': 'n/a',
      'w.scanned_pdf': 'This file is a scanned image, not a text PDF, so there is no text to read. Ask the bank for the digital PDF, or run OCR first and upload again.',
      'w.no_header': 'I could not find a header row (Date / Description / Debit / Credit / Balance). If your bank uses a different layout, send it over and I will add it.',
      'w.empty_sheet': 'The file is empty.',
      'w.no_rows': 'No transactions could be read from this file.',
      'w.balance_mismatch': 'The transactions do not add up to the closing balance: computed {computed}, statement says {stated}. Usually a row that was not read or a wrong column — check the rows.',
      'w.continuity': 'The balance does not run continuously in {bad} of {checked} rows. Debit and credit may be swapped — try the column fixer.',
      'w.totals_mismatch': 'Your totals do not match the statement totals line: debit off by {dd}, credit off by {dc}. Check the rows and the unread lines.',
      'w.skipped': '{n} lines could not be read as transactions (headers or totals, probably). See the list below.',
      'w.cluster_layout': 'No clear header row, so columns were inferred from where the numbers sit. Check the table and use the column fixer if needed.',
      'w.password_required': 'الكشف محمي بكلمة سر. اكتب كلمة السر تحت — بتتفك جوه متصفحك ومش بتتبعت لأي مكان.',
      'w.password_wrong': 'كلمة السر غلط. جرّب تاني — غالبًا هي الرقم القومي أو رقم الحساب عند بنك مصر.',
      'w.password_required': 'This statement is password protected. Type the password below — it is used in your browser only.',
      'w.password_wrong': 'That password did not work. Try again.',
      'w.hijri_converted': 'The dates on this statement are Hijri and were converted to Gregorian in the table ({n} transactions).',
      'lim.title': 'What works, and what does not',
      'lim.ok': 'Works: digital PDF, Arabic-Indic digits (١٢٣٤), Hijri dates (Umm al-Qura), Excel or CSV.',
      'lim.no1': 'Scanned (an image): no OCR — ask the bank for the digital copy.',
      'lim.no2': 'More than one account in one file: only the first account is read.',
      'lim.no3': 'Hijri dates outside 1400–1500 AH: not converted.',
      'lim.no4': 'No header row: columns are inferred and can be wrong.',
      'w.amounts_recovered': '{n} rows had no amount in a clear column; the amount was taken from the balance movement and verified against it.',
      'w.amounts_from_balance': 'The statement had no debit/credit columns, so amounts were derived from the change in balance between rows.',
      'w.ok': 'Good: the transactions reconcile to the closing balance.',
      'skipped.title': 'Lines not read',
      'rec.title': 'Match against your ledger',
      'rec.sub': 'Upload the ledger (Excel or CSV) with date, description and amount (or debit/credit) columns. Matching uses amount and date, and shows what is unmatched on both sides.',
      'rec.window': 'Allowed date gap (days)', 'rec.amountOnly': 'Match on amount alone when the date differs', 'rec.run': 'Run matching',
      'rec.matched': 'Matched', 'rec.unmatchedLedger': 'In ledger, not in statement', 'rec.unmatchedStatement': 'In statement, not in ledger',
      'rec.total': 'Ledger total', 'rec.matchedTotal': 'Matched total',
      'rec.ledgerFile': 'Ledger file', 'rec.needLedger': 'Choose the ledger file first.',
      'rec.none': 'Nothing unmatched.',
      'rec.th.date': 'Date', 'rec.th.desc': 'Description', 'rec.th.amount': 'Amount', 'rec.th.how': 'Match type', 'rec.th.days': 'Days apart',
      'how.1t': '1. Read on your device', 'how.1b': 'All of it runs in the browser. No upload, no server, no storage.',
      'how.2t': '2. Columns normalised', 'how.2b': 'Date, description, debit, credit, balance — Arabic or English headers.',
      'how.3t': '3. Clean Excel out', 'how.3b': 'One file with the statement plus the matching result, ready to work in.',
      'foot.right': 'Kashf — statement conversion for Arabic bank accounts.', 'foot.privacy': 'Files are processed in your browser only.',
      'err.unsupported': 'Unsupported file type. Allowed: PDF, XLSX, XLS, CSV.',
      'err.pdf': 'Could not read the PDF: {msg}. If it is password protected, use the password box below.',
      'err.ledger': 'Could not read the ledger file: {msg}',
      'pw.title': 'This statement is password protected',
      'pw.hint': 'Type the file password here. It is used in your browser only and never sent anywhere.',
      'pw.open': 'Open the file',
      'pager.of': 'of', 'pager.prev': 'Previous', 'pager.next': 'Next',
      'rows.shown': 'Showing {a}–{b} of {n}',
      'demo.note': 'Demo statement (fictional data) with the same shape as real bank statements.'
    }
  };

  var DEMO_CSV = '\u0627\u0644\u062a\u0627\u0631\u064a\u062e,\u0627\u0644\u0628\u064a\u0627\u0646,\u0645\u062f\u064a\u0646,\u062f\u0627\u0626\u0646,\u0627\u0644\u0631\u0635\u064a\u062f\n' +
    '01/09/2026,الرصيد الافتتاحي,,,18450.00\n' +
    '02/09/2026,تحويل من عميل 4471 فاتورة 88213,87.25,,18362.75\n' +
    '03/09/2026,شراء نقاط بيع - محطة أدنوك,1450.00,,16912.75\n' +
    '07/09/2026,تحويل من عميل 4471 فاتورة 88213,,250.50,17163.25\n' +
    '09/09/2026,شراء نقاط بيع - مكتبة جرير,640.50,,16522.75\n' +
    '10/09/2026,سداد فاتورة - شركة الاتصالات السعودية,120.00,,16402.75\n' +
    '12/09/2026,تحويل راتب من مؤسسة النور للتجارة,,3250.75,19653.50\n' +
    '15/09/2026,سحب نقدي من الصراف - طريق العليا الرياض,1000.00,,18653.50\n' +
    '18/09/2026,شراء نقاط بيع - بنده هايبر ماركت الرياض,480.00,,18173.50\n' +
    '21/09/2026,تحصيل شيك رقم 0012345,,2200.00,20373.50\n' +
    '24/09/2026,رسوم بنكية - عمولة شهرية,300.00,,20073.50\n' +
    '27/09/2026,حوالة واردة - بنك الرياض مرجع 90211,,5000.00,25073.50\n' +
    '30/09/2026,الرصيد الختامي,,,25073.50\n';

  var DEMO_LEDGER = 'التاريخ,البيان,المبلغ\n' +
    '02/09/2026,تحويل عميل 4471,-87.25\n' +
    '03/09/2026,أدنوك بنزين,-1450.00\n' +
    '09/09/2026,جرير,-640.50\n' +
    '12/09/2026,راتب النور,3250.75\n' +
    '18/09/2026,بنده,-480.00\n' +
    '24/09/2026,عمولة البنك,-300.00\n' +
    '26/09/2026,مصروف نثريات مكتب,-180.00\n';

  var state = { lang: 'ar', result: null, recon: null, page: 1, perPage: 25, opts: { dayFirst: true, windowDays: 3, amountOnly: false, tolerance: 0.01 } };
  var ledgerBuffer = null, ledgerIsText = false, ledgerName = '';
  var pendingPdf = null, pendingName = '';

  function t(k, vars) {
    var s = (T[state.lang] && T[state.lang][k]) || k;
    if (vars) Object.keys(vars).forEach(function (v) { s = s.replace('{' + v + '}', vars[v]); });
    return s;
  }
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return n == null ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* ---------- language ---------- */

  function applyLang() {
    var rtl = state.lang === 'ar';
    document.documentElement.lang = state.lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.title = rtl ? 'كشف — حوّل كشف الحساب البنكي إلى إكسل جاهز للمطابقة' : 'Kashf — turn a bank statement into a clean Excel table';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    $('langBtn').textContent = rtl ? 'English' : 'العربية';
    render();
  }

  /* ---------- status ---------- */

  function setStatus(text, pct) {
    var box = $('status');
    box.classList.add('on');
    $('statusText').textContent = text;
    $('statusBar').style.width = Math.max(6, Math.min(100, pct || 8)) + '%';
  }
  function clearStatus() { $('status').classList.remove('on'); }

  /* ---------- file input ---------- */

  function wireDrop() {
    var drop = $('drop'), input = $('fileInput');
    drop.addEventListener('click', function (e) {
      if (e.target.id === 'demoBtn') return;
      input.click();
    });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { if (input.files[0]) handleFile(input.files[0]); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('hot'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('hot'); }); });
    drop.addEventListener('drop', function (e) {
      var f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });
    $('demoBtn').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); runDemo();
    });
    $('btnReset').addEventListener('click', reset);
    $('btnXlsx').addEventListener('click', function () { downloadXlsx(); });
    $('btnCsv').addEventListener('click', function () { downloadCsv(); });
    $('ledgerInput').addEventListener('change', function () {
      var f = $('ledgerInput').files[0];
      $('btnRecon').disabled = !f;
      ledgerName = f ? f.name : '';
      if (!f) return;
      var lower = f.name.toLowerCase();
      ledgerIsText = lower.endsWith('.csv');
      f.arrayBuffer().then(function (buf) { ledgerBuffer = buf; });
    });
    $('btnRecon').addEventListener('click', runRecon);
    $('pwBtn').addEventListener('click', openWithPassword);
    $('pwInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') openWithPassword(); });
  }

  async function handleFile(file) {
    var name = (file.name || '').toLowerCase();
    $('warnings').innerHTML = '';
    $('reconOut').innerHTML = '';
    state.recon = null;
    try {
      if (name.endsWith('.pdf')) {
        setStatus(t('status.reading'), 8);
        await window.kashfNeedPDF();
        setStatus(t('status.reading'), 12);
        var buf = await file.arrayBuffer();
        pendingPdf = buf; pendingName = file.name;
        var res = await S.fromPdf(buf, file.name, state.opts, function (p, n) {
          setStatus(t('status.pages', { p: p, n: n }), 12 + (p / n) * 80);
        });
        state.result = res;
        if (res.needsPassword) {
          clearStatus();
          $('pwBox').hidden = false;
          $('pwInput').value = '';
          $('pwErr').textContent = '';
          render();
          $('pwInput').focus();
          return;
        }
        $('pwBox').hidden = true;
      } else if (name.endsWith('.csv')) {
        setStatus(t('status.reading'), 40);
        var ab = await file.arrayBuffer();
        var text = decodeText(ab);
        state.result = S.fromSheet(null, file.name, state.opts, text);
      } else if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
        setStatus(t('status.reading'), 30);
        await window.kashfNeedXLSX();
        setStatus(t('status.reading'), 40);
        var ab2 = await file.arrayBuffer();
        state.result = S.fromSheet(ab2, file.name, state.opts);
      } else {
        showError(t('err.unsupported'));
        clearStatus();
        return;
      }
    } catch (e) {
      showError(t('err.pdf', { msg: (e && e.message) || e }));
      clearStatus();
      return;
    }
    clearStatus();
    state.page = 1;
    render();
    if (state.result && state.result.rows.length) $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function openWithPassword() {
    var pw = $('pwInput').value;
    if (!pw || !pendingPdf) return;
    setStatus(t('status.reading'), 25);
    await window.kashfNeedPDF();
    setStatus(t('status.reading'), 30);
    var opts = Object.assign({}, state.opts, { password: pw });
    try {
      var res = await S.fromPdf(pendingPdf, pendingName, opts, function (p, n) {
        setStatus(t('status.pages', { p: p, n: n }), 30 + (p / n) * 65);
      });
      clearStatus();
      if (res.needsPassword) { $('pwErr').textContent = t('w.password_wrong'); return; }
      $('pwBox').hidden = true;
      state.result = res;
      state.page = 1;
      render();
    } catch (e) {
      clearStatus();
      $('pwErr').textContent = t('err.pdf', { msg: (e && e.message) || e });
    }
  }

  function decodeText(buf) {
    var txt = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    if (txt.indexOf('\uFFFD') !== -1) {
      try { txt = new TextDecoder('windows-1256').decode(buf); } catch (e) {}
    }
    return txt;
  }

  function runDemo() {
    state.result = S.fromSheet(null, 'demo-statement.csv', state.opts, DEMO_CSV);
    state.recon = null;
    state.page = 1;
    $('reconOut').innerHTML = '';
    render();
    showNotice('info', t('demo.note'));
  }

  function reset() {
    state.result = null; state.recon = null; state.page = 1;
    $('result').hidden = true; $('reconBox').hidden = true;
    $('warnings').innerHTML = ''; $('reconOut').innerHTML = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showError(msg) { showNotice('bad', msg); }
  function showNotice(kind, html) {
    var div = document.createElement('div');
    div.className = 'notice ' + kind;
    div.innerHTML = html;
    $('warnings').appendChild(div);
  }

  /* ---------- render ---------- */

  function render() {
    var r = state.result;
    var box = $('result');
    if (!r) { box.hidden = true; $('reconBox').hidden = true; return; }
    box.hidden = false;
    renderCards(r);
    renderWarnings(r);
    renderMapper(r);
    renderTable(r);
    $('reconBox').hidden = !r.rows.length;
    if (state.recon) renderRecon();
  }

  function renderCards(r) {
    var cards = [];
    cards.push(['sum.rows', String(r.rows.length), '']);
    cards.push(['sum.debit', fmt(r.totals.debit), '']);
    cards.push(['sum.credit', fmt(r.totals.credit), '']);
    if (r.opening != null) cards.push(['sum.opening', fmt(r.opening), '']);
    if (r.closing != null) cards.push(['sum.closing', fmt(r.closing), '']);
    if (r.bank) cards.push(['sum.bank', state.lang === 'ar' ? r.bank.ar : r.bank.en, 'text']);
    var tc = r.checks && r.checks.totals;
    if (tc) cards.push(['sum.totalscheck', tc.ok ? t('check.ok') : t('check.bad'), tc.ok ? 'good' : 'bad']);
    var bc = r.checks && r.checks.balanceCheck;
    if (bc && bc.ok === true) cards.push(['sum.check', t('check.ok'), 'good']);
    else if (bc && bc.ok === false) cards.push(['sum.check', t('check.bad'), 'bad']);
    else if (bc && bc.ok === null && r.rows.length) cards.push(['sum.check', t('check.na'), '']);
    $('cards').innerHTML = cards.map(function (c) {
      return '<div class="stat ' + c[2] + '"><div class="k">' + esc(t(c[0])) + '</div><div class="v' + (c[2] === 'text' ? ' text' : '') + '">' + esc(c[1]) + '</div></div>';
    }).join('');
  }

  function renderWarnings(r) {
    var host = $('warnings');
    host.innerHTML = '';
    if (!r.ok) {
      (r.warnings || []).forEach(function (w) {
        showNotice(w.code === 'scanned_pdf' ? 'bad' : 'warn', esc(t('w.' + w.code, w.params || {})));
      });
      if (!(r.warnings || []).length) showNotice('warn', esc(t('w.no_rows')));
      return;
    }
    var shown = {};
    (r.warnings || []).forEach(function (w) {
      if (shown[w.code]) return;
      shown[w.code] = 1;
      var kind = (w.code === 'balance_mismatch' || w.code === 'continuity') ? 'warn' : 'info';
      showNotice(kind, esc(t('w.' + w.code, w.params || {})));
    });
    var bc = r.checks && r.checks.balanceCheck;
    if (bc && bc.ok === true) showNotice('ok', esc(t('w.ok')));
    if (r.skipped && r.skipped.length) {
      var items = r.skipped.slice(0, 12).map(function (s) {
        return '<li><span style="direction:ltr;display:inline-block">' + esc(s.text) + '</span> <span class="muted small">(' + esc(s.page) + ')</span></li>';
      }).join('');
      var d = document.createElement('details');
      d.innerHTML = '<summary>' + esc(t('skipped.title')) + ' (' + r.skipped.length + ')</summary><ul class="small">' + items + '</ul>';
      host.appendChild(d);
    }
  }

  function renderMapper(r) {
    var grid = $('mapGrid');
    if (!r.columns || !r.columns.length || r.kind !== 'pdf') { $('mapperBox').hidden = true; return; }
    $('mapperBox').hidden = false;
    var fields = ['date', 'description', 'debit', 'credit', 'balance', 'amount', 'direction', 'reference', 'ignore'];
    grid.innerHTML = r.columns.map(function (c, i) {
      var opts = fields.map(function (f) {
        return '<option value="' + f + '"' + (f === c.field ? ' selected' : '') + '>' + esc(t('f.' + f)) + '</option>';
      }).join('');
      return '<div class="map-item"><label>' + esc(t('f.' + (c.field || 'ignore'))) +
        ' <select data-col="' + i + '">' + opts + '</select></label>' +
        '<span class="sample">' + esc((c.label || '').slice(0, 46)) + '</span></div>';
    }).join('');
    grid.querySelectorAll('select').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var idx = +sel.getAttribute('data-col');
        state.result.columns[idx].field = sel.value;
        rebuild();
      });
    });
  }

  function rebuild() {
    var r = state.result;
    if (!r || !r._lines) return;
    var mapping = r.columns.map(function (c) { return { field: c.field, x0: c.x0, x1: c.x1, label: c.label }; });
    var fresh = {
      ok: false, kind: 'pdf', fileName: r.fileName, bank: r.bank, columns: mapping,
      rows: [], skipped: [], warnings: [], opening: null, closing: null,
      totals: { debit: 0, credit: 0 }, checks: {}, meta: r.meta
    };
    state.result = S.finishBuild(fresh, r._lines, state.opts);
    state.result._lines = r._lines;
    state.recon = null;
    $('reconOut').innerHTML = '';
    state.page = 1;
    render();
  }

  function renderTable(r) {
    var rows = r.rows;
    var start = (state.page - 1) * state.perPage;
    var slice = rows.slice(start, start + state.perPage);
    $('rowsBody').innerHTML = slice.map(function (x) {
      return '<tr><td class="d">' + esc(x.date || '') + '</td><td class="desc">' + esc(x.desc || '') + '</td>' +
        '<td class="num">' + (x.debit == null ? '' : fmt(x.debit)) + '</td>' +
        '<td class="num">' + (x.credit == null ? '' : fmt(x.credit)) + '</td>' +
        '<td class="num">' + (x.balance == null ? '' : fmt(x.balance)) + '</td></tr>';
    }).join('');
    var pages = Math.max(1, Math.ceil(rows.length / state.perPage));
    var pager = $('pager');
    if (pages <= 1) {
      pager.innerHTML = rows.length ? '<span class="small muted">' + esc(t('rows.shown', { a: 1, b: rows.length, n: rows.length })) + '</span>' : '';
      return;
    }
    pager.innerHTML =
      '<button class="btn ghost small" type="button" data-p="prev"' + (state.page === 1 ? ' disabled' : '') + '>' + esc(t('pager.prev')) + '</button>' +
      '<span class="small muted">' + esc(state.page + ' ' + t('pager.of') + ' ' + pages) + '</span>' +
      '<button class="btn ghost small" type="button" data-p="next"' + (state.page === pages ? ' disabled' : '') + '>' + esc(t('pager.next')) + '</button>';
    pager.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.page += b.getAttribute('data-p') === 'next' ? 1 : -1;
        state.page = Math.max(1, Math.min(pages, state.page));
        renderTable(state.result);
        $('rowsTable').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  /* ---------- exports ---------- */

  function fileName(ext) {
    var base = (state.result && state.result.fileName) || 'statement';
    base = base.replace(/\.[^.]+$/, '').replace(/[^\w\u0600-\u06FF-]+/g, '-');
    return base + '-kashf.' + ext;
  }
  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
  }
  async function downloadXlsx() {
    try { await window.kashfNeedXLSX(); } catch (e) { showError(t('err.pdf', { msg: (e && e.message) || e })); return; }
    var data = S.toWorkbook(state.result, state.recon, state.lang);
    download(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fileName('xlsx'));
  }
  function downloadCsv() {
    var txt = S.toCsv(state.result, state.lang);
    download(new Blob([txt], { type: 'text/csv;charset=utf-8' }), fileName('csv'));
  }

  /* ---------- reconciliation ---------- */

  async function runRecon() {
    if (!ledgerBuffer) { showNotice('warn', esc(t('rec.needLedger'))); return; }
    var out = $('reconOut');
    try {
      var text = ledgerIsText ? decodeText(ledgerBuffer) : null;
      var rows = S.sheetMatrix(ledgerIsText ? null : ledgerBuffer, text);
      var header = S.findHeader(rows);
      if (!header) { out.innerHTML = '<div class="notice warn">' + esc(t('w.no_header')) + '</div>'; return; }
      var dr = S.dataRowsOf(rows, header.idx);
      var opts = { dayFirst: state.opts.dayFirst, tolerance: 0.01, windowDays: +$('winDays').value || 0, amountOnly: $('amountOnly').checked };
      var led = S.buildLedger(dr, header.columns, opts);
      state.recon = S.reconcile(state.result, led, opts);
      renderRecon();
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      out.innerHTML = '<div class="notice bad">' + esc(t('err.ledger', { msg: (e && e.message) || e })) + '</div>';
    }
  }

  function renderRecon() {
    var rc = state.recon;
    if (!rc) { $('reconOut').innerHTML = ''; return; }
    var s = rc.summary;
    var cards = [
      ['rec.matched', s.matched + ' / ' + s.ledgerCount, s.matched ? 'good' : ''],
      ['rec.unmatchedLedger', String(s.unmatchedLedger), s.unmatchedLedger ? 'bad' : ''],
      ['rec.unmatchedStatement', String(s.unmatchedStatement), s.unmatchedStatement ? 'bad' : ''],
      ['rec.total', fmt(s.ledgerTotal), ''],
      ['rec.matchedTotal', fmt(s.matchedTotal), '']
    ];
    var html = '<div class="cards">' + cards.map(function (c) {
      return '<div class="stat ' + c[2] + '"><div class="k">' + esc(t(c[0])) + '</div><div class="v' + (c[2] === 'text' ? ' text' : '') + '">' + esc(c[1]) + '</div></div>';
    }).join('') + '</div>';

    html += '<h3 style="margin-top:1rem">' + esc(t('rec.unmatchedLedger')) + '</h3>';
    html += rc.unmatchedLedger.length ? tableOf(rc.unmatchedLedger.map(function (l) {
      return [l.date || '', l.desc || '', fmt(l.signed)];
    }), [t('rec.th.date'), t('rec.th.desc'), t('rec.th.amount')]) : '<p class="small muted">' + esc(t('rec.none')) + '</p>';

    html += '<h3 style="margin-top:1.2rem">' + esc(t('rec.unmatchedStatement')) + '</h3>';
    html += rc.unmatchedStatement.length ? tableOf(rc.unmatchedStatement.map(function (x) {
      return [x.date || '', x.desc || '', fmt(S.signedOf(x))];
    }), [t('rec.th.date'), t('rec.th.desc'), t('rec.th.amount')]) : '<p class="small muted">' + esc(t('rec.none')) + '</p>';

    html += '<div class="actions"><button class="btn" type="button" id="btnXlsx2">' + esc(t('btn.xlsx')) + '</button></div>';
    $('reconOut').innerHTML = html;
    var b = $('btnXlsx2');
    if (b) b.addEventListener('click', downloadXlsx);
  }

  function tableOf(rows, head) {
    return '<div class="table-wrap" style="max-height:24rem"><table class="data"><thead><tr>' +
      head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td class="d">' + esc(r[0]) + '</td><td class="desc">' + esc(r[1]) + '</td><td class="num">' + esc(r[2]) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- boot ---------- */

  state.lang = (document.documentElement.lang === 'en') ? 'en' : 'ar';
  $('langBtn').addEventListener('click', function () {
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    applyLang();
  });
  wireDrop();
  applyLang();

  window.KashfApp = {
    get result() { return state.result; },
    get recon() { return state.recon; },
    state: state,
    xlsxBase64: function () {
      var data = S.toWorkbook(state.result, state.recon, state.lang);
      var bytes = new Uint8Array(data), bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    },
    csvText: function () { return S.toCsv(state.result, state.lang); },
    loadDemo: runDemo
  };

  // keep parsed lines around for the column fixer
  var origFromPdf = S.fromPdf;
  S.fromPdf = async function (buf, name, opts, onProgress) {
    var res = await origFromPdf(buf, name, opts, onProgress);
    if (res._lines) res._lines = res._lines;
    return res;
  };
})();
