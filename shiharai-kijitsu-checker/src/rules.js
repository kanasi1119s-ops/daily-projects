import { parseDate, formatDate, twoMonthLimit } from './dates.js';
import { isBankHoliday, nextBusinessDay, hasHolidayData } from './holidays.js';

export const LAWS = {
  toriteki: '取適法',
  freelance: 'フリーランス法',
  resale: 'フリーランス法（再委託）',
};
export const STATUS = { ng: '違反の可能性', warn: '要確認', ok: '問題なし', error: '入力エラー' };
const RATE = 0.146;

export function parseAmount(text) {
  const s = String(text ?? '').normalize('NFKC').replace(/[,\s円¥\\]/g, '');
  if (s === '') return null;
  if (!/^\d+(\.0+)?$/.test(s)) return NaN;
  return Number(s);
}

function parseLaw(text) {
  const s = String(text ?? '').normalize('NFKC').trim();
  if (s === '' || s === '取適法' || s === '下請法' || s === 'toriteki') return 'toriteki';
  if (['resale', '再委託', 'フリーランス法(再委託)', 'フリーランス(再委託)'].includes(s)) return 'resale';
  if (s === 'freelance' || /^フリーランス(法|新法|保護法)?$/.test(s)) return 'freelance';
  return null;
}

function parseFlag(text) {
  const s = String(text ?? '').normalize('NFKC').trim().toLowerCase();
  if (['はい', 'yes', 'true', '1', '○', '〇', 'あり', '有'].includes(s)) return true;
  if (['', 'いいえ', 'no', 'false', '0', '×', 'なし', '無'].includes(s)) return false;
  return null;
}

/**
 * 1件を判定する。input の値はすべて文字列（真偽値の欄は true/false も可）。
 * today は未払い判定の基準日（YYYY-MM-DD）。
 */
export function checkRow(input, today) {
  const errors = [];
  const law = parseLaw(input.law);
  if (!law) errors.push('区分は「取適法」「フリーランス法」「再委託」のいずれかです');

  const need = (key, label, required) => {
    const raw = String(input[key] ?? '').trim();
    if (raw === '') {
      if (required) errors.push(`${label}がありません`);
      return null;
    }
    const v = parseDate(raw);
    if (v === null) errors.push(`${label}の日付が読めません: ${raw}`);
    return v;
  };
  const received = need('received', '受領日', law !== 'resale');
  const due = need('due', '支払期日', false);
  const paid = need('paid', '支払日', false);
  const original = need('originalDue', '元委託の支払期日', law === 'resale');
  const monthly = parseFlag(input.monthly);
  const agreed = parseFlag(input.holidayAgreed);
  if (monthly === null) errors.push('月締めは「はい」か「いいえ」です');
  if (agreed === null) errors.push('順延合意は「はい」か「いいえ」です');
  const amount = parseAmount(input.amount);
  if (Number.isNaN(amount)) errors.push(`金額が読めません: ${input.amount}`);
  const now = parseDate(today);
  if (now === null) errors.push('基準日が不正です');
  if (received !== null && paid !== null && paid < received) errors.push('支払日が受領日より前です（前払いの場合は対象外）');

  const base = { input, law, lawLabel: LAWS[law] || '', amount: Number.isNaN(amount) ? null : amount };
  if (errors.length) {
    return { ...base, status: 'error', messages: errors, limit: null, interest: null, lateDays: 0 };
  }

  const ng = [];
  const warn = [];
  const oldToriteki = law === 'toriteki' && received < parseDate('2026-01-01');
  if (oldToriteki) warn.push('2025年以前に発注した取引は、改正前の下請法で確認してください');
  if (law === 'freelance' && received < parseDate('2024-11-01')) {
    warn.push('フリーランス法の施行（2024年11月1日）より前に発注した取引は対象外の可能性があります');
  }

  // 法定の上限日
  let limit;
  if (law === 'resale') {
    limit = original + 29;
    warn.push('再委託の30日ルールは、再委託である旨などを明示した場合に限られます。明示の有無を確認してください');
  } else {
    limit = received + 59;
    if (monthly) limit = Math.max(limit, twoMonthLimit(received));
  }

  const usesTwoMonths = law !== 'resale' && monthly && limit > received + 59;

  if (due === null) {
    ng.push('支払期日が定められていません（期日の明示が必要です）');
  } else {
    if (received !== null && due < received && law !== 'resale') warn.push('支払期日が受領日より前です。入力を確認してください');
    if (due > limit) ng.push(`支払期日が上限日（${formatDate(limit)}）を${due - limit}日超えています`);
    else if (usesTwoMonths && due > received + 59) {
      warn.push('60日を超えますが、月単位の締切制度の「2か月以内」運用の範囲です');
    }
    if (due <= limit && isBankHoliday(due)) {
      warn.push(agreed
        ? '支払期日が金融機関の休業日です。順延の合意が書面にあることを確認してください'
        : '支払期日が金融機関の休業日です。前営業日に払うか、順延を書面で合意してください');
    }
  }

  // 実際に守るべき日（期日が上限より後なら上限日、期日なしは受領日が期日とみなされる）
  let effective;
  if (due === null) effective = law === 'resale' ? limit : received;
  else effective = Math.min(due, limit);
  let deadline = effective;
  // 順延の扱いは、定めた支払期日が休業日で上限内の場合だけ
  if (agreed && due !== null && due <= limit && isBankHoliday(due)) {
    const next = nextBusinessDay(effective);
    if (next - effective <= 2) deadline = next;
  }

  if (paid !== null && paid > now) warn.push('支払日が基準日より後です。予定として判定しています');
  const settled = paid ?? now;
  const lateDays = Math.max(0, settled - deadline);
  if (lateDays > 0) {
    ng.push(paid === null
      ? `支払日の入力がなく、期日（${formatDate(deadline)}）を${lateDays}日過ぎています`
      : `支払日が期日（${formatDate(deadline)}）より${lateDays}日遅れています`);
  }

  const method = String(input.method ?? '').normalize('NFKC').trim();
  if (/手形/.test(method)) {
    if (law === 'toriteki' && !oldToriteki) ng.push('取適法では手形による支払は認められません');
    else warn.push('手形での支払です。期日までに満額の現金を得られるか確認してください');
  } else if (/電子記録債権|でんさい|ファクタリング/.test(method)) {
    warn.push('期日までに満額の現金化ができない場合は認められません');
  }

  // 遅延利息（取適法のみ）
  let interest = null;
  if (law === 'toriteki') {
    const start = usesTwoMonths ? limit + 1 : received + 60;
    const days = Math.max(0, settled - start + 1);
    // 順延合意の範囲内で支払った場合は発生させない
    if (days > 0 && lateDays > 0 && amount === null) warn.push('金額がないため、遅延利息は計算していません');
    if (days > 0 && lateDays > 0 && amount !== null) {
      interest = Math.floor((amount * 146 * days) / 365000);
      warn.push(`遅延利息の概算: ${paid === null ? '基準日まで' : ''}${days}日分 ${interest.toLocaleString('ja-JP')}円（年${(RATE * 100).toFixed(1)}%）`);
    }
  }

  const years = [received, due, paid, original].filter((v) => v !== null);
  if (years.some((v) => !hasHolidayData(v))) {
    warn.push('祝日データは2025〜2027年のみです。範囲外の祝日は考慮していません');
  }

  const status = ng.length ? 'ng' : warn.length ? 'warn' : 'ok';
  return { ...base, status, messages: [...ng, ...warn], limit, interest, lateDays };
}

export function summarize(results) {
  const s = { total: results.length, ng: 0, warn: 0, ok: 0, error: 0, interest: 0 };
  for (const r of results) {
    s[r.status] += 1;
    s.interest += r.interest ?? 0;
  }
  return s;
}
