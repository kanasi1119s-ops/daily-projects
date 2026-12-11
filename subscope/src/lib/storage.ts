import type { Subscription } from "./types";
import { CATEGORIES } from "./types";
import { parseDate } from "./dates";

const KEY = "subscope.v1";

export function sanitize(raw: unknown): Subscription[] {
  if (!Array.isArray(raw)) return [];
  const out: Subscription[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.id !== "string" || typeof o.name !== "string" || !o.name.trim()) continue;
    if (typeof o.price !== "number" || !Number.isFinite(o.price) || o.price < 0 || o.price > 100_000_000) continue;
    if (o.intervalUnit !== "week" && o.intervalUnit !== "month" && o.intervalUnit !== "year") continue;
    if (typeof o.intervalCount !== "number" || !Number.isInteger(o.intervalCount) || o.intervalCount < 1 || o.intervalCount > 120) continue;
    if (typeof o.anchorDate !== "string" || !parseDate(o.anchorDate)) continue;
    const st = o.status;
    if (st !== "active" && st !== "trial" && st !== "considering" && st !== "cancelled") continue;
    out.push({
      id: o.id,
      name: o.name,
      price: Math.round(o.price),
      intervalUnit: o.intervalUnit,
      intervalCount: o.intervalCount,
      anchorDate: o.anchorDate,
      category: typeof o.category === "string" && CATEGORIES.includes(o.category) ? o.category : "その他",
      status: st,
      trialEnd: typeof o.trialEnd === "string" && parseDate(o.trialEnd) ? o.trialEnd : undefined,
      memo: typeof o.memo === "string" ? o.memo : undefined,
    });
  }
  return out;
}

export function load(): Subscription[] {
  try {
    const t = localStorage.getItem(KEY);
    return t ? sanitize(JSON.parse(t)) : [];
  } catch {
    return [];
  }
}

export function save(subs: Subscription[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(subs));
    return true;
  } catch {
    return false;
  }
}

const fp = (s: Subscription) => [s.name, s.price, s.intervalUnit, s.intervalCount, s.anchorDate].join("|");

/** 既存と「名前・金額・周期・基準日」が同一の項目は追加しない */
export function mergeImported(existing: Subscription[], incoming: Subscription[]): { merged: Subscription[]; added: number; skipped: number } {
  const seen = new Set(existing.map(fp));
  const add: Subscription[] = [];
  for (const i of incoming) {
    const k = fp(i);
    if (seen.has(k)) continue;
    seen.add(k);
    add.push(i);
  }
  return { merged: [...existing, ...add], added: add.length, skipped: incoming.length - add.length };
}
