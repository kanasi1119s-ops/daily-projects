import { describe, expect, it } from "vitest";
import { addMonths, diffDays, parseDate } from "../src/lib/dates";
import { monthlyCost, nextBilling, summarize, upcomingBillings, yearlyCost } from "../src/lib/calc";
import { buildIcs, fold } from "../src/lib/ics";
import { fromCsv, parseCsv, toCsv } from "../src/lib/csv";
import { sanitize } from "../src/lib/storage";
import type { Subscription } from "../src/lib/types";

const sub = (o: Partial<Subscription> = {}): Subscription => ({
  id: "a", name: "Test", price: 1200, intervalUnit: "month", intervalCount: 1,
  anchorDate: "2026-01-31", category: "その他", status: "active", ...o,
});

describe("dates", () => {
  it("rejects invalid dates", () => {
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-2-3")).toBeNull();
    expect(parseDate("")).toBeNull();
  });
  it("clamps month end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2026-12-15", 1)).toBe("2027-01-15");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
  });
  it("diffDays", () => expect(diffDays("2026-01-01", "2026-01-31")).toBe(30));
});

describe("calc", () => {
  it("monthly/yearly conversion", () => {
    expect(monthlyCost(sub({ intervalUnit: "year", price: 12000 }))).toBe(1000);
    expect(monthlyCost(sub({ intervalUnit: "month", intervalCount: 3, price: 3000 }))).toBe(1000);
    expect(monthlyCost(sub({ intervalUnit: "week", price: 100 }))).toBeCloseTo(433.33, 1);
    expect(yearlyCost(sub())).toBe(14400);
  });
  it("nextBilling does not drift at month end", () => {
    const s = sub({ anchorDate: "2026-01-31" });
    expect(nextBilling(s, "2026-02-01")).toBe("2026-02-28");
    expect(nextBilling(s, "2026-03-01")).toBe("2026-03-31");
    expect(nextBilling(s, "2026-03-31")).toBe("2026-03-31");
  });
  it("future anchor and yearly/weekly", () => {
    expect(nextBilling(sub({ anchorDate: "2026-12-20" }), "2026-12-11")).toBe("2026-12-20");
    expect(nextBilling(sub({ intervalUnit: "year", anchorDate: "2020-02-29" }), "2026-12-11")).toBe("2027-02-28");
    expect(nextBilling(sub({ intervalUnit: "week", anchorDate: "2026-12-01" }), "2026-12-11")).toBe("2026-12-15");
  });
  it("upcomingBillings", () => {
    expect(upcomingBillings(sub({ anchorDate: "2026-01-15" }), "2026-12-11", 3)).toEqual(["2026-12-15", "2027-01-15", "2027-02-15"]);
  });
  it("summarize", () => {
    const r = summarize([sub({ price: 1000 }), sub({ id: "b", price: 500, status: "considering" }), sub({ id: "c", price: 9999, status: "cancelled" }), sub({ id: "d", price: 777, status: "trial" })]);
    expect(r.monthly).toBe(1500);
    expect(r.savingsYearly).toBe(6000);
    expect(r.count).toBe(2);
  });
});

describe("ics", () => {
  it("builds valid calendar with alarms and trial", () => {
    const out = buildIcs([sub({ name: "A;B,C" }), sub({ id: "t", status: "trial", trialEnd: "2026-12-20", name: "Trial" })], { today: "2026-12-11", leadDays: 3, occurrences: 2, now: new Date("2026-12-11T00:00:00Z") });
    expect(out).toContain("BEGIN:VCALENDAR");
    expect(out.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(out).toContain("TRIGGER:-P3D");
    expect(out).toContain("A\;B\\,C");
    expect(out).toContain("DTSTART;VALUE=DATE:20261220");
    expect(out.endsWith("\r\n")).toBe(true);
  });
  it("folds long lines within 75 bytes", () => {
    const f = fold("SUMMARY:" + "あ".repeat(60));
    for (const l of f.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.split("\r\n").map((l, i) => (i ? l.slice(1) : l)).join("")).toBe("SUMMARY:" + "あ".repeat(60));
  });
});

describe("csv", () => {
  it("round-trips with quotes/newlines", () => {
    const s = sub({ name: 'He said "hi", ok', memo: "line1\nline2" });
    const r = fromCsv(toCsv([s]), () => "n1");
    expect(r.errors).toEqual([]);
    expect(r.items[0].name).toBe(s.name);
    expect(r.items[0].memo).toBe(s.memo);
  });
  it("neutralises formula injection and restores on import", () => {
    const csv = toCsv([sub({ name: "=HYPERLINK(1)" })]);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(fromCsv(csv, () => "x").items[0].name).toBe("=HYPERLINK(1)");
  });
  it("reports row errors but keeps good rows", () => {
    const text = "name,price,intervalUnit,intervalCount,anchorDate\nOK,100,month,1,2026-01-01\nBad,abc,month,1,2026-01-01\nBad2,1,day,1,2026-01-01\n";
    const r = fromCsv(text, () => "i");
    expect(r.items).toHaveLength(1);
    expect(r.errors).toHaveLength(2);
  });
  it("handles CRLF and empty", () => {
    expect(parseCsv("a,b\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(fromCsv("", () => "x").errors.length).toBe(1);
  });
});

describe("storage.sanitize", () => {
  it("drops malformed entries", () => {
    expect(sanitize("x")).toEqual([]);
    expect(sanitize([null, { id: 1 }, sub(), { ...sub(), price: -1 }, { ...sub(), anchorDate: "bad" }])).toHaveLength(1);
  });
});

describe("limits", () => {
  it("rejects absurd interval counts", () => {
    expect(fromCsv("name,price,intervalUnit,intervalCount,anchorDate\nA,1,month,999999,2026-01-01\n", () => "i").items).toHaveLength(0);
    expect(sanitize([{ ...sub(), intervalCount: 99999 }])).toHaveLength(0);
  });
});
