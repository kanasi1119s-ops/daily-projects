import { describe, expect, it } from "vitest";
import { nextBilling, upcomingBillings } from "../src/lib/calc";
import { todayStr } from "../src/lib/dates";
import { buildIcs } from "../src/lib/ics";
import type { Subscription } from "../src/lib/types";

const sub = (o: Partial<Subscription> = {}): Subscription => ({
  id: "a", name: "T", price: 100, intervalUnit: "month", intervalCount: 1,
  anchorDate: "2026-01-31", category: "その他", status: "active", ...o,
});

describe("edge cases", () => {
  it("very old anchor, large interval stays correct and fast", () => {
    const s = sub({ anchorDate: "1990-02-28", intervalCount: 7 });
    const n = nextBilling(s, "2026-12-11");
    expect(n >= "2026-12-11").toBe(true);
    const list = upcomingBillings(s, "2026-12-11", 3);
    expect(list[0]).toBe(n);
    expect(list[1] > list[0]).toBe(true);
  });
  it("year/leap anchors never go backwards before today", () => {
    for (const a of ["2024-02-29", "2000-02-29", "2026-12-11", "2026-12-10", "2026-12-12"]) {
      for (const u of ["week", "month", "year"] as const) {
        for (const today of ["2026-12-11", "2028-02-29", "2027-03-01"]) {
          const n = nextBilling(sub({ anchorDate: a, intervalUnit: u, intervalCount: 2 }), today);
          expect(n >= today).toBe(true);
        }
      }
    }
  });
  it("todayStr uses local calendar date", () => {
    expect(todayStr(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
  });
  it("ics excludes cancelled and trial without end date", () => {
    const out = buildIcs([sub({ status: "cancelled" }), sub({ id: "t", status: "trial" })], { today: "2026-12-11", leadDays: 0, occurrences: 3 });
    expect(out).not.toContain("BEGIN:VEVENT");
    expect(out).not.toContain("VALARM");
  });
});

import { mergeImported } from "../src/lib/storage";
describe("mergeImported", () => {
  it("skips duplicates incl. within the same file", () => {
    const a = sub({ id: "1" });
    const r = mergeImported([a], [sub({ id: "2" }), sub({ id: "3", name: "N" }), sub({ id: "4", name: "N" })]);
    expect(r.added).toBe(1);
    expect(r.skipped).toBe(2);
  });
});
