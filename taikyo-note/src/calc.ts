export type Cause = 'fault' | 'normal' | 'unknown';

export interface Part {
  id: string;
  label: string;
  /** 耐用年数(年)。null は経過年数を考慮しない */
  life: number | null;
  note: string;
}

export const PARTS: Part[] = [
  { id: 'cross', label: '壁・天井のクロス(壁紙)', life: 6, note: '張替えは毀損した箇所を含む最小限の範囲(㎡単位、色合わせは一面分まで)が目安です。ただし喫煙などで部屋全体が汚れた場合は、部屋全体の張替えが対象になることがあります。' },
  { id: 'cf', label: 'クッションフロア', life: 6, note: '毀損した範囲に対する張替えかを確認しましょう。' },
  { id: 'carpet', label: 'カーペット', life: 6, note: '洗浄で対応できないかも確認しましょう。' },
  { id: 'tatamidoko', label: '畳床', life: 6, note: '畳表の交換との区別を確認しましょう。' },
  { id: 'tatami', label: '畳表', life: null, note: '消耗品に近いため経過年数は考慮しません。原則1枚単位です。' },
  { id: 'fusuma', label: '襖紙・障子紙', life: null, note: '消耗品のため経過年数は考慮しません。' },
  { id: 'flooring', label: 'フローリング(部分補修)', life: null, note: '部分補修は経過年数を考慮しません。全面張替えは扱いが異なる(建物の耐用年数が基準)ため、この欄では試算できません。' },
  { id: 'aircon', label: 'エアコン', life: 6, note: '設置年がわかれば、入居年数ではなく設置からの年数を入れましょう。' },
  { id: 'gas', label: 'ガスコンロ', life: 6, note: '備付け設備かどうかを確認しましょう。' },
  { id: 'intercom', label: 'インターホン', life: 6, note: '設置年を確認しましょう。' },
  { id: 'sink', label: '流し台', life: 5, note: '流し台の年数は解説により記述が分かれます。原典の確認をおすすめします。' },
  { id: 'toilet', label: '便器・洗面台', life: 15, note: '清掃で落ちる汚れかどうかも確認しましょう。' },
  { id: 'key', label: '鍵(紛失による交換)', life: null, note: '紛失した場合の交換費用は、経過年数を考慮しないのが一般的です。' },
  { id: 'cleaning', label: 'ハウスクリーニング', life: null, note: '通常の清掃をしていれば貸主負担が原則です。契約書の特約(金額の明記など)を確認しましょう。' },
];

export const MAX_YEN = 100_000_000;
export const MAX_YEARS = 100;

/** 全角数字・カンマ・「円」を許容。空欄や不正値は null */
export function parseYen(raw: string): number | null {
  const s = raw.normalize('NFKC').replace(/[,\s円¥\\]/g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAX_YEN ? n : null;
}

/** 年・月の入力を月数にする。空欄は0扱い(両方空欄なら null) */
export function parseMonths(years: string, months: string): number | null {
  const y = years.normalize('NFKC').trim();
  const m = months.normalize('NFKC').trim();
  if (y === '' && m === '') return null;
  if (!/^\d*$/.test(y) || !/^\d*$/.test(m)) return null;
  const yn = Number(y || 0);
  const mn = Number(m || 0);
  if (yn > MAX_YEARS || mn > 11) return null;
  return yn * 12 + mn;
}

export function faultShare(cost: number, life: number | null, months: number): number {
  if (cost <= 0) return 0;
  if (life === null) return cost;
  const total = life * 12;
  const rest = Math.max(0, total - months);
  // 整数のまま掛けてから割り、丸め誤差を避ける
  return Math.max(1, Math.round((cost * rest) / total));
}

export interface Estimate {
  min: number;
  max: number;
}

export function estimate(cost: number, part: Part, months: number, cause: Cause): Estimate {
  const share = faultShare(cost, part.life, months);
  if (cause === 'normal') return { min: 0, max: 0 };
  if (cause === 'unknown') return { min: 0, max: share };
  return { min: share, max: share };
}
