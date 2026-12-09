/* 取引条件明示書ジェネレーター: コアロジック（ブラウザ/Node両対応） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TermsLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var PAYMENT_LIMIT_DAYS = 60; // フリーランス法第4条: 受領日から起算して60日以内

  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var p = s.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    if (d.getUTCFullYear() !== p[0] || d.getUTCMonth() !== p[1] - 1 || d.getUTCDate() !== p[2]) return null;
    return d;
  }

  function daysBetween(a, b) {
    var da = parseDate(a), db = parseDate(b);
    if (!da || !db) return null;
    return Math.round((db - da) / 86400000);
  }

  function formatDate(s) {
    var d = parseDate(s);
    if (!d) return '';
    return d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日';
  }

  function formatYen(n) {
    if (n == null || !/^\d+$/.test(String(n).trim())) return '';
    var v = Number(String(n).trim());
    return Math.round(v).toLocaleString('en-US') + '円';
  }

  function trim(v) { return typeof v === 'string' ? v.trim() : ''; }

  /** 必須項目チェック。errors=法定明示事項の欠落、warnings=注意喚起 */
  function validate(d) {
    d = d || {};
    var errors = [], warnings = [];
    function req(key, label) { if (!trim(d[key])) errors.push(label + 'が未入力です'); }
    req('clientName', '発注者（業務委託事業者）の名称');
    req('freelancerName', '受注者（特定受託事業者）の名称');
    req('contractDate', '業務委託をした日');
    req('description', '給付（業務）の内容');
    req('deliveryDate', '給付を受領する期日（納期）');
    req('deliveryPlace', '給付を受領する場所（納品方法）');
    req('paymentDate', '報酬の支払期日');

    if (trim(d.contractDate) && !parseDate(d.contractDate)) errors.push('業務委託をした日の日付形式が不正です');
    if (trim(d.deliveryDate) && !parseDate(d.deliveryDate)) errors.push('納期の日付形式が不正です');
    if (trim(d.paymentDate) && !parseDate(d.paymentDate)) errors.push('報酬の支払期日の日付形式が不正です');

    var amt = trim(String(d.amount == null ? '' : d.amount));
    if (d.amountMode === 'calc') {
      if (!trim(d.amountCalc)) errors.push('報酬額の具体的な算定方法が未入力です');
    } else if (amt === '') {
      errors.push('報酬の額が未入力です');
    } else if (!/^\d+$/.test(amt)) {
      errors.push('報酬の額は0以上の整数（円）で入力してください');
    }

    if (d.inspection === 'yes') {
      if (!trim(d.inspectionDate)) errors.push('検査を行う場合は検査完了日が必要です');
      else if (!parseDate(d.inspectionDate)) errors.push('検査完了日の日付形式が不正です');
    }
    if (d.paymentMethod === 'other' && !trim(d.paymentMethodOther)) {
      errors.push('現金以外の支払方法を選んだ場合は方法の記載が必要です');
    }

    // 日付の前後関係・60日ルール
    var cd = parseDate(d.contractDate), dd = parseDate(d.deliveryDate), pd = parseDate(d.paymentDate);
    if (cd && dd && dd < cd) warnings.push('納期が業務委託日より前になっています');
    if (dd && pd) {
      // 支払期日は「受領日（検査の有無を問わず給付を受領した日）」から60日以内
      var n = daysBetween(d.deliveryDate, d.paymentDate);
      if (n < 0) warnings.push('支払期日が納期より前になっています');
      else if (n > PAYMENT_LIMIT_DAYS) {
        errors.push('支払期日が納期（受領日）から' + n + '日後です。法は受領日から60日以内の支払期日設定を求めています');
      }
    }
    if (dd && d.inspection === 'yes' && parseDate(d.inspectionDate) && parseDate(d.inspectionDate) < dd) {
      warnings.push('検査完了日が納期より前になっています');
    }
    if (/(必ず|絶対).*(儲|稼)/.test(trim(d.description))) warnings.push('業務内容に誇大な表現が含まれていないか確認してください');
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  function line(label, value) { if (!String(value).trim()) value = '（未入力）'; return '■ ' + label + '\n  ' + String(value).split('\n').join('\n  ') + '\n'; }

  /** 明示書本文（プレーンテキスト）を生成 */
  function render(d) {
    d = d || {};
    var out = [];
    out.push('取引条件明示書');
    out.push('（特定受託事業者に係る取引の適正化等に関する法律 第3条に基づく明示）');
    out.push('');
    out.push(line('業務委託事業者（発注者）', trim(d.clientName) + (trim(d.clientContact) ? '\n連絡先: ' + trim(d.clientContact) : '')));
    out.push(line('特定受託事業者（受注者）', trim(d.freelancerName) + (trim(d.freelancerContact) ? '\n連絡先: ' + trim(d.freelancerContact) : '')));
    out.push(line('業務委託をした日', formatDate(d.contractDate)));
    out.push(line('給付の内容', trim(d.description)));
    out.push(line('給付を受領する期日', formatDate(d.deliveryDate)));
    out.push(line('給付を受領する場所', trim(d.deliveryPlace)));
    if (d.inspection === 'yes') out.push(line('検査完了日', formatDate(d.inspectionDate)));
    else out.push(line('検査', '検査は行わない（納品をもって受領とする）'));
    var amount;
    if (d.amountMode === 'calc') amount = '報酬の額は次の算定方法による: ' + trim(d.amountCalc);
    else { amount = formatYen(d.amount); if (amount) amount += d.taxMode === 'incl' ? '（消費税込）' : d.taxMode === 'excl' ? '（消費税別）' : ''; }
    out.push(line('報酬の額', amount));
    out.push(line('報酬の支払期日', formatDate(d.paymentDate)));
    var pm = d.paymentMethod === 'other' ? '現金以外: ' + trim(d.paymentMethodOther) : '金銭（銀行振込）による支払';
    out.push(line('支払方法', pm));
    if (trim(d.notes)) out.push(line('その他特記事項', trim(d.notes)));
    out.push('');
    out.push('※本書面は作成補助ツールによる雛形です。法的助言ではありません。実際の取引内容に合わせ、必要に応じて専門家にご確認ください。');
    return out.join('\n');
  }

  return { validate: validate, render: render, parseDate: parseDate, daysBetween: daysBetween,
           formatDate: formatDate, formatYen: formatYen, PAYMENT_LIMIT_DAYS: PAYMENT_LIMIT_DAYS };
});
