import test from "node:test";
import assert from "node:assert/strict";
import { checkInvoice, normalizeRegistrationNo } from "../src/checker.js";

const full = { issuerName: "A", registrationNo: "T1234567890123", date: "2026-01-01", description: "x", amountByRate: "10%: 1000", taxByRate: "10%: 100", recipientName: "B" };
test("全項目OK", () => assert.equal(checkInvoice(full).allOk, true));
test("登録番号の形式不正", () => assert.equal(checkInvoice({ ...full, registrationNo: "T123" }).allOk, false));
test("全角/ハイフン混在を正規化", () => assert.equal(normalizeRegistrationNo("Ｔ-1234567890123"), "T1234567890123"));
test("未記載を検出", () => assert.equal(checkInvoice({ ...full, date: "  " }).results.find((r) => r.key === "date").ok, false));
