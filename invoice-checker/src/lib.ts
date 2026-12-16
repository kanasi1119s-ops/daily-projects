/** 全角数字→半角、空白除去、ハイフン除去 */
export function normalize(input: string): string {
  return input
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s\-ー－‐]/g, "")
    .toUpperCase();
}

export type TNumberResult =
  | { ok: false; reason: string }
  | { ok: true; digits: string; kind: "corporate" | "individual-or-other"; note: string };

/**
 * 法人番号のチェックデジット検証。
 * 先頭1桁が検査用数字。検査用数字 = 9 - (Σ(Pn × Qn) mod 9)
 * Pn: 検査用数字を除く下位12桁の、最下位から数えてn番目の数字。Qn: nが奇数なら1、偶数なら2。
 */
export function corporateCheckDigitValid(d13: string): boolean {
  if (!/^\d{13}$/.test(d13)) return false;
  const body = d13.slice(1);
  let sum = 0;
  for (let n = 1; n <= 12; n++) {
    const p = Number(body[body.length - n]);
    sum += p * (n % 2 === 1 ? 1 : 2);
  }
  return 9 - (sum % 9) === Number(d13[0]);
}

export function checkTNumber(raw: string): TNumberResult {
  const s = normalize(raw);
  if (s === "") return { ok: false, reason: "入力が空です。" };
  if (/^\d{13}$/.test(s)) return { ok: false, reason: "先頭に半角の「T」が必要です(例: T" + s + ")。" };
  if (!s.startsWith("T")) return { ok: false, reason: "先頭は半角の「T」で始まる必要があります。" };
  const digits = s.slice(1);
  if (!/^\d+$/.test(digits)) return { ok: false, reason: "T の後ろは数字のみ13桁です。" };
  if (digits.length !== 13) return { ok: false, reason: `数字が${digits.length}桁です(13桁が必要)。` };
  if (digits[0] === "0") {
    // 先頭0は個人事業主等(マイナンバー非公開の番号体系)で、チェックデジット規則は法人番号と異なる/非公開
    return { ok: true, digits, kind: "individual-or-other", note: "形式は正しい13桁です。先頭が0の番号は法人番号の検査規則では検証できないため、形式のみ確認しています。" };
  }
  if (!corporateCheckDigitValid(digits)) {
    return { ok: false, reason: "法人番号のチェックデジットが一致しません。入力ミスの可能性があります。" };
  }
  return { ok: true, digits, kind: "corporate", note: "形式とチェックデジットは正しい法人番号です。" };
}

export type Rounding = "floor" | "round" | "ceil";
export interface Line { amount: number; rate: 10 | 8; }
export interface TaxSummary {
  rate: 10 | 8;
  base: number;    // 税抜合計
  tax: number;     // 消費税額
  total: number;   // 税込
}

function roundBy(x: number, mode: Rounding): number {
  return mode === "floor" ? Math.floor(x) : mode === "ceil" ? Math.ceil(x) : Math.round(x);
}

/** 税率ごとに合計し、1請求書につき税率ごとに1回だけ端数処理する。 amountMode: 入力が税抜か税込か */
export function summarize(lines: Line[], amountMode: "excl" | "incl", mode: Rounding): TaxSummary[] {
  const out: TaxSummary[] = [];
  for (const rate of [10, 8] as const) {
    const sum = lines.filter((l) => l.rate === rate).reduce((a, l) => a + l.amount, 0);
    if (!lines.some((l) => l.rate === rate)) continue;
    if (amountMode === "excl") {
      const tax = roundBy((sum * rate) / 100, mode);
      out.push({ rate, base: sum, tax, total: sum + tax });
    } else {
      const tax = roundBy((sum * rate) / (100 + rate), mode);
      out.push({ rate, base: sum - tax, tax, total: sum });
    }
  }
  return out;
}

export const REQUIRED_ITEMS = [
  "適格請求書発行事業者の氏名または名称および登録番号(T+13桁)",
  "取引年月日",
  "取引内容(軽減税率の対象品目である場合はその旨)",
  "税率ごとに区分して合計した対価の額(税抜または税込)および適用税率",
  "税率ごとに区分した消費税額等",
  "書類の交付を受ける事業者の氏名または名称",
] as const;

export const RETAIL_NOTE = "小売業・飲食店業・タクシー業等に該当する場合は「適格簡易請求書」となり、交付先の名称の記載が不要で、適用税率と消費税額のどちらか一方の記載でよい等の緩和があります。";
