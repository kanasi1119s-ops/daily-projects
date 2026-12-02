/* インボイス経過措置コスト計算機 コアロジック (ブラウザ/Node両対応) */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.InvoiceCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 免税事業者等からの課税仕入れに係る経過措置 (要: 国税庁の一次資料で最終確認)
  var PERIODS = [
    { from: '2023-10-01', to: '2026-09-30', rate: 0.8, label: '80%' },
    { from: '2026-10-01', to: '2028-09-30', rate: 0.7, label: '70%' },
    { from: '2028-10-01', to: '2029-09-30', rate: 0.5, label: '50%' },
    { from: '2029-10-01', to: '2031-09-30', rate: 0.3, label: '30%' }
  ];
  var SMALL_LIMIT_END = '2029-09-30'; // 少額特例の適用期限
  var SMALL_LIMIT_AMOUNT = 10000;     // 税込1万円未満

  function isValidDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }

  // 日付(YYYY-MM-DD, 文字列比較で十分)から経過措置の控除割合を返す。
  // 2023-10-01前は制度前のため null、2031-10-01以降は 0。
  function transitionalRate(date) {
    if (!isValidDate(date)) return null;
    if (date < PERIODS[0].from) return null;
    for (var i = 0; i < PERIODS.length; i++) {
      if (date >= PERIODS[i].from && date <= PERIODS[i].to) return PERIODS[i].rate;
    }
    return 0;
  }

  // 税込金額から消費税額(切捨て)。rate は 10 または 8。整数演算で浮動小数誤差を避ける。
  function taxFromGross(gross, rate) {
    if (!Number.isFinite(gross) || gross < 0) return NaN;
    if (rate !== 10 && rate !== 8) return NaN;
    return Math.floor((Math.floor(gross) * rate) / (100 + rate));
  }

  /**
   * 1取引の計算。
   * item: { gross, taxRate(10|8), date, supplier('qualified'|'exempt'|'unknown') }
   * opts: { smallAmountSpecial: boolean }
   */
  function calcItem(item, opts) {
    opts = opts || {};
    var rawGross = Number(item.gross);
    if (!Number.isInteger(rawGross) || rawGross < 0 || rawGross > 1e12) return { error: '税込金額は0〜1兆円の整数(円)で入力してください' };
    var gross = rawGross;
    var tax = taxFromGross(gross, Number(item.taxRate));
    if (isNaN(tax)) return { error: '金額(0以上の数値)または税率が不正です' };
    if (!isValidDate(item.date)) return { error: '取引日を正しく入力してください' };
    var supplier = item.supplier === 'qualified' ? 'qualified' : (item.supplier === 'exempt' ? 'exempt' : 'unknown');
    var res = { gross: gross, tax: tax, supplier: supplier, basis: '', ratio: 1, deductible: tax, lost: 0 };

    if (supplier === 'qualified') {
      res.basis = '適格請求書発行事業者: 全額控除';
    } else {
      var tr = transitionalRate(item.date);
      var small = opts.smallAmountSpecial && gross < SMALL_LIMIT_AMOUNT && item.date <= SMALL_LIMIT_END && item.date >= PERIODS[0].from;
      if (small) {
        res.basis = '少額特例(税込1万円未満): インボイス不要で全額控除';
      } else if (tr === null) {
        res.basis = 'インボイス制度開始前: 全額控除';
      } else {
        res.ratio = tr;
        res.deductible = Math.floor(tax * tr);
        res.basis = tr > 0 ? '経過措置 ' + Math.round(tr * 100) + '% 控除' : '経過措置終了: 控除不可';
      }
      if (supplier === 'unknown') res.basis += ' (登録状況不明のため免税事業者と同様に試算)';
    }
    res.lost = res.tax - res.deductible;
    return res;
  }

  function calcAll(items, opts) {
    var rows = [], total = { gross: 0, tax: 0, deductible: 0, lost: 0 }, errors = 0;
    items.forEach(function (it) {
      var r = calcItem(it, opts);
      rows.push(r);
      if (r.error) { errors++; return; }
      total.gross += r.gross; total.tax += r.tax; total.deductible += r.deductible; total.lost += r.lost;
    });
    return { rows: rows, total: total, errors: errors };
  }

  // 各経過措置期間に同じ取引が発生した場合の負担(控除不可額)見通し
  function scenarioByPeriod(items, opts) {
    var out = PERIODS.map(function (p) {
      var shifted = items.map(function (it) { return Object.assign({}, it, { date: p.from }); });
      var small = Object.assign({}, opts);
      var t = calcAll(shifted, small).total;
      return { label: p.label, from: p.from, to: p.to, lost: t.lost, deductible: t.deductible };
    });
    var after = calcAll(items.map(function (it) { return Object.assign({}, it, { date: '2031-10-01' }); }), { smallAmountSpecial: false }).total;
    out.push({ label: '0%(終了後)', from: '2031-10-01', to: '', lost: after.lost, deductible: after.deductible });
    return out;
  }

  /**
   * 免税事業者への支払単価を、登録事業者と「実質負担が同じ」になる税込額へ逆算(参考値)。
   * 実質負担 = 税込額 - 控除できる消費税。
   */
  function breakEvenGross(gross, taxRate, ratio) {
    var t = taxRate / (100 + taxRate);
    var net = gross * (1 - t);           // 登録事業者なら実質負担はこの額
    var denom = 1 - t * ratio;
    if (denom <= 0) return NaN;
    return Math.floor(net / denom);
  }

  // 登録番号の形式チェック。法人は T+法人番号(13桁)でチェックデジットを検証可能。
  function checkRegistrationNumber(input) {
    var s = String(input == null ? '' : input).normalize('NFKC').replace(/[\s\-]/g, '').toUpperCase();
    if (s === '') return { ok: false, kind: 'empty', message: '番号を入力してください' };
    if (!/^T\d{13}$/.test(s)) return { ok: false, kind: 'format', message: '形式が不正です(T + 数字13桁)' };
    var d = s.slice(1);
    var sum = 0;
    for (var n = 1; n <= 12; n++) {
      var digit = Number(d.charAt(13 - n)); // 右から n 桁目(チェックデジット除く)
      sum += digit * (n % 2 === 1 ? 1 : 2);
    }
    var cd = 9 - (sum % 9);
    var corpOk = cd === Number(d.charAt(0));
    return {
      ok: true, kind: corpOk ? 'corporate-valid' : 'format-only', normalized: s,
      message: corpOk
        ? '形式OK(法人番号として整合)。実際の登録状況は国税庁の公表サイトで必ず確認してください'
        : '形式OK。法人番号としては整合しません(個人事業者の番号の可能性あり)。登録状況は国税庁の公表サイトで必ず確認してください'
    };
  }

  function toCsv(items, calc) {
    var head = ['摘要', '日付', '税込金額', '税率', '取引先区分', '消費税額', '控除額', '控除不可額', '根拠'];
    var lines = [head.join(',')];
    items.forEach(function (it, i) {
      var r = calc.rows[i];
      var cells = [it.name || '', it.date, it.gross, it.taxRate + '%', it.supplier,
        r.error ? '' : r.tax, r.error ? '' : r.deductible, r.error ? '' : r.lost, r.error || r.basis];
      lines.push(cells.map(csvCell).join(','));
    });
    return lines.join('\r\n');
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    // CSVインジェクション対策: 数式として解釈され得る先頭文字を無害化
    if (/^[=+\-@\t\r]/.test(s) && isNaN(Number(s))) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  return { PERIODS: PERIODS, transitionalRate: transitionalRate, taxFromGross: taxFromGross,
    calcItem: calcItem, calcAll: calcAll, scenarioByPeriod: scenarioByPeriod,
    breakEvenGross: breakEvenGross, checkRegistrationNumber: checkRegistrationNumber,
    toCsv: toCsv, isValidDate: isValidDate };
});
