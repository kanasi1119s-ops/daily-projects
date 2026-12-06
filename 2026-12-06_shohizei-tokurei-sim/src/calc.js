/* 消費税 納税額 比較ロジック（概算）。ブラウザ/Node 両対応。 */
(function (root) {
  'use strict';

  // 税率・特例パラメータ。制度改正時はここだけ直す。要・最新の国税庁情報確認。
  var CONFIG = {
    taxRate: 0.10, // 標準税率（国税7.8%+地方2.2%）。軽減税率は未対応
    twentyPercent: 0.20,
    thirtyPercent: 0.30, // 2割特例後の個人事業主向け経過措置（要確認）
    deemed: { 1: 0.9, 2: 0.8, 3: 0.7, 4: 0.6, 5: 0.5, 6: 0.4 },
    simplifiedLimit: 50000000, // 簡易課税の基準期間売上上限（円）
    taxableLine: 10000000 // 課税事業者判定の目安
  };

  function num(v, name) {
    var n = Number(v);
    if (!isFinite(n) || n < 0 || n > 1e12) throw new RangeError(name + ' は0以上1兆円以下の数値で指定してください');
    return n;
  }

  function floor100(n) { return Math.floor(Math.round(n * 1000) / 1000 / 100 + 1e-9) * 100; } // 浮動小数点誤差対策

  /**
   * @param {{sales:number, purchases:number, category:number, invoiceRatio?:number, baseSales?:number}} input
   * sales: 課税売上（税込・円） purchases: 課税仕入（税込・円）
   * invoiceRatio: 仕入のうち適格請求書あり割合(0-1) 既定1
   * baseSales: 基準期間の課税売上（円）省略時は sales を使う
   */
  function compare(input) {
    var sales = num(input.sales, '課税売上');
    var purchases = num(input.purchases, '課税仕入');
    var category = Number(input.category);
    if (!CONFIG.deemed[category]) throw new RangeError('事業区分は1〜6で指定してください');
    var ratio = input.invoiceRatio === undefined ? 1 : Number(input.invoiceRatio);
    if (!isFinite(ratio) || ratio < 0 || ratio > 1) throw new RangeError('適格請求書割合は0〜1で指定してください');
    var baseGiven = input.baseSales !== undefined;
    var base = baseGiven ? num(input.baseSales, '基準期間の課税売上') : sales;
    var period = input.period === undefined ? 'y2026' : input.period;
    if (['y2026', 'y2027_28', 'y2029'].indexOf(period) < 0) throw new RangeError('適用期間が不正です');
    // 2割・3割特例は基準期間の課税売上1,000万円以下が前提。未入力時は判定できないため適用可として警告を出す。
    var smallBase = baseGiven ? base <= CONFIG.taxableLine : true;

    var r = CONFIG.taxRate;
    var salesTax = sales * r / (1 + r);
    var purchaseTax = purchases * r / (1 + r) * ratio;

    var general = Math.max(0, salesTax - purchaseTax);
    var deemedRate = CONFIG.deemed[category];
    var simplified = Math.max(0, salesTax - salesTax * deemedRate);
    var twenty = salesTax * CONFIG.twentyPercent;
    var thirty = salesTax * CONFIG.thirtyPercent;

    var out = [
      { key: 'general', label: '本則課税', tax: floor100(general), eligible: true, note: '' },
      { key: 'simplified', label: '簡易課税（第' + category + '種 みなし' + deemedRate * 100 + '%）', tax: floor100(simplified),
        eligible: base <= CONFIG.simplifiedLimit, note: base <= CONFIG.simplifiedLimit ? '' : '基準期間売上が5,000万円超のため選択不可' },
      { key: 'twenty', label: '2割特例', tax: floor100(twenty), eligible: period === 'y2026' && smallBase,
        note: period !== 'y2026' ? '2026年9月30日の属する課税期間までのため、この期間は選択不可' : (smallBase ? '' : '基準期間売上が1,000万円超のため選択不可') },
      { key: 'thirty', label: '3割特例（2027〜2028年分・個人事業主）', tax: floor100(thirty), eligible: period === 'y2027_28' && smallBase,
        note: period !== 'y2027_28' ? '2027〜2028年分のみ対象のため、この期間は選択不可（要確認）' : (smallBase ? '個人事業主の経過措置。最新の国税庁情報を要確認' : '基準期間売上が1,000万円超のため選択不可') }
    ];
    var ok = out.filter(function (o) { return o.eligible; });
    var best = ok.reduce(function (a, b) { return b.tax < a.tax ? b : a; }, ok[0]);
    return { salesTax: floor100(salesTax), purchaseTax: floor100(purchaseTax), options: out, best: best.key,
      baseUnknown: !baseGiven,
      taxableWarning: base <= CONFIG.taxableLine ? '基準期間売上が1,000万円以下の場合、原則として免税事業者の可能性があります（インボイス登録済みなら課税事業者）。' : '' };
  }

  var api = { CONFIG: CONFIG, compare: compare, floor100: floor100 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof self !== 'undefined' ? self : this);
