import { emptyRow, type Row } from './model';

export interface Data {
  stayYears: string;
  stayMonths: string;
  special: boolean;
  rows: Row[];
}

const KEY = 'taikyo-note:v1';
export const initial = (): Data => ({ stayYears: '', stayMonths: '', special: false, rows: [emptyRow(1)] });

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** 保存内容は信用せず、項目ごとに型をそろえる。壊れていれば初期状態 */
export function restore(json: string | null): Data {
  try {
    const d = obj(JSON.parse(json ?? ''));
    if (!Array.isArray(d.rows) || d.rows.length === 0) return initial();
    const rows: Row[] = d.rows.map((v: unknown, i: number) => {
      const r = obj(v);
      return {
        id: i + 1,
        partId: str(r.partId) || 'cross',
        billed: str(r.billed),
        cause: r.cause === 'fault' || r.cause === 'normal' ? r.cause : 'unknown',
        years: str(r.years),
        months: str(r.months),
      };
    });
    return { stayYears: str(d.stayYears), stayMonths: str(d.stayMonths), special: d.special === true, rows };
  } catch {
    return initial();
  }
}

export function load(): Data {
  try {
    return restore(localStorage.getItem(KEY));
  } catch {
    return initial();
  }
}

export function save(d: Data): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // 保存できなくても計算は続ける
  }
}
