import { describe, it, expect } from "vitest";
import { addDays, diffDays, parseDate } from "../src/lib/date";
import { checkPayment, latestPaymentDate, monthEndCycleTable } from "../src/lib/payment";
import { judge } from "../src/lib/applicability";
import { validateOrder, renderOrder, OrderInput } from "../src/lib/order";
import { score, PROHIBITED } from "../src/lib/checklist";

const base: OrderInput = { clientName: "A社", freelancerName: "B", orderDate: "2026-04-01", work: "ロゴ制作", deliveryDate: "2026-04-30", place: "オンライン", inspection: false, inspectionDate: "", fee: "100,000", feeIncludesTax: "税込", dueDate: "2026-06-28", payMethod: "銀行振込", nonCashDetail: "" };

describe("date", () => {
  it("rejects invalid", () => { expect(parseDate("2026-02-30")).toBeNull(); expect(parseDate("abc")).toBeNull(); });
  it("addDays crosses month/year", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); });
  it("diff", () => expect(diffDays("2026-01-01", "2026-03-01")).toBe(59));
});
describe("payment", () => {
  it("60th day counting receipt as day1", () => expect(latestPaymentDate("2026-04-30")).toBe("2026-06-28"));
  it("ok / ng", () => {
    expect(checkPayment("2026-04-30", "2026-06-28")).toMatchObject({ ok: true, elapsed: 60 });
    expect(checkPayment("2026-04-30", "2026-06-29")).toMatchObject({ ok: false });
  });
  it("errors", () => {
    expect(checkPayment("x", "2026-06-29")).toHaveProperty("error");
    expect(checkPayment("2026-04-30", "2026-04-01")).toHaveProperty("error");
  });
  it("month-end cycle flags 62-day months", () => {
    const t = monthEndCycleTable(2026);
    expect(t.find((r) => r.month === "2026-07")).toMatchObject({ elapsed: 62, ok: false });
    expect(t.find((r) => r.month === "2026-02")).toMatchObject({ elapsed: 59, ok: true });
    expect(monthEndCycleTable(2026)[11].due).toBe("2027-01-31");
  });
});
describe("applicability", () => {
  it("full duties", () => expect(judge({ freelanceHasEmployees: false, orderingHasEmployees: true, periodMonths: 6, isBusinessToBusiness: true }).duties.length).toBe(7));
  it("excluded", () => {
    expect(judge({ freelanceHasEmployees: true, orderingHasEmployees: true, periodMonths: 6, isBusinessToBusiness: true }).applies).toBe(false);
    expect(judge({ freelanceHasEmployees: false, orderingHasEmployees: true, periodMonths: 6, isBusinessToBusiness: false }).applies).toBe(false);
  });
  it("sole client only art3", () => expect(judge({ freelanceHasEmployees: false, orderingHasEmployees: false, periodMonths: 12, isBusinessToBusiness: true }).duties).toEqual(["取引条件の明示(第3条)"]));
});
describe("order", () => {
  it("valid", () => expect(validateOrder(base)).toEqual([]));
  it("detects missing + late", () => {
    const e = validateOrder({ ...base, clientName: "", dueDate: "2026-07-31", payMethod: "電子マネー" });
    expect(e.length).toBe(3);
  });
  it("delivery before order date", () => expect(validateOrder({ ...base, deliveryDate: "2026-03-01" })).toContain("受領日が業務委託をした日より前になっています"));
  it("fullwidth fee ok, zero ng", () => {
    expect(validateOrder({ ...base, fee: "１０，０００円" })).toEqual([]);
    expect(validateOrder({ ...base, fee: "0" }).length).toBe(1);
  });
  it("inspection before delivery", () => expect(validateOrder({ ...base, inspection: true, inspectionDate: "2026-04-01" })).toContain("検査完了日が受領日より前になっています"));
  it("render", () => expect(renderOrder(base)).toContain("100,000円(税込)"));
});
describe("checklist", () => { it("score", () => expect(score(PROHIBITED, new Set(["p1"])).done).toBe(1)); });
