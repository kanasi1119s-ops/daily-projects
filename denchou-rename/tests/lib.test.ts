import { describe, it, expect } from "vitest";
import { guessDate, guessAmount, parseAmountInput } from "../src/lib/parse";
import { buildName, findDuplicates, resolveNames, sanitizePart, type Entry } from "../src/lib/namer";
import { csvCell, buildIndexCsv } from "../src/lib/csv";
import { buildZip, crc32 } from "../src/lib/zip";

const e = (o: Partial<Entry> = {}): Entry => ({ id: 1, originalName: "scan001.PDF", date: "20261219", partner: "株式会社サンプル", amount: 110000, docType: "請求書", ...o });

describe("parse", () => {
  it("dates", () => {
    expect(guessDate("請求書_2026-12-19.pdf")).toBe("20261219");
    expect(guessDate("20261219_a.pdf")).toBe("20261219");
    expect(guessDate("２０２６年１２月１９日")).toBe("20261219");
    expect(guessDate("令和8年12月19日")).toBe("20261219");
    expect(guessDate("R8.12.19")).toBe("20261219");
    expect(guessDate("2026.2.30")).toBeNull();
    expect(guessDate("scan001")).toBeNull();
    expect(guessDate("12345678")).toBeNull();
  });
  it("amounts", () => {
    expect(guessAmount("領収書 ¥110,000.pdf")).toBe(110000);
    expect(guessAmount("5500円")).toBe(5500);
    expect(guessAmount("scan001")).toBeNull();
    expect(parseAmountInput("￥１１０，０００円")).toBe(110000);
    expect(parseAmountInput("abc")).toBeNull();
    expect(parseAmountInput("")).toBeNull();
  });
});

describe("namer", () => {
  it("builds name", () => {
    expect(buildName(e())).toBe("20261219_株式会社サンプル_110000_請求書.pdf");
  });
  it("sanitizes", () => {
    expect(sanitizePart('A/B:C*"D" E')).toBe("ABCD E".replace(" ", ""));
    expect(buildName(e({ partner: "a/b\\c" }))).toBe("20261219_abc_110000_請求書.pdf");
  });
  it("null when missing", () => {
    expect(buildName(e({ amount: null }))).toBeNull();
    expect(buildName(e({ partner: "///" }))).toBeNull();
    expect(buildName(e({ date: "" }))).toBeNull();
  });
  it("sanitizes extension and flags duplicates", () => {
    expect(buildName(e({ originalName: "a.p\\d/f " }))).not.toMatch(/[\\/ ]/);
    expect(findDuplicates([e(), e({ id: 2 }), e({ id: 3, amount: 1 })])).toEqual(new Set([0, 1]));
  });
  it("amount 0 is valid", () => {
    expect(buildName(e({ amount: 0 }))).toContain("_0_");
  });
  it("dedupes", () => {
    expect(resolveNames([e(), e({ id: 2 }), e({ id: 3, amount: null })])).toEqual([
      "20261219_株式会社サンプル_110000_請求書.pdf",
      "20261219_株式会社サンプル_110000_請求書_2.pdf",
      null,
    ]);
  });
});

describe("csv", () => {
  it("escapes and neutralizes formulas", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell(null)).toBe("");
  });
  it("has BOM and header", () => {
    const s = buildIndexCsv([e()], ["x.pdf"]);
    expect(s.startsWith("\uFEFF取引年月日")).toBe(true);
    expect(s).toContain("2026-12-19,株式会社サンプル,110000,請求書,x.pdf,scan001.PDF");
  });
});

describe("zip", () => {
  it("crc32 known value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("valid structure", () => {
    const z = buildZip([{ name: "日本語.txt", data: new TextEncoder().encode("hi") }, { name: "b.txt", data: new Uint8Array(0) }]);
    const dv = new DataView(z.buffer);
    expect(dv.getUint32(0, true)).toBe(0x04034b50);
    expect(dv.getUint16(z.length - 22 + 10, true)).toBe(2);
  });
});
