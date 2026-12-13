import test from 'node:test';
import assert from 'node:assert/strict';
import { areaRatio, timeRatio, distanceRatio, calcItem, summarize, buildMemo } from '../src/core.js';

test('areaRatio basic and invalid', () => {
  assert.equal(areaRatio(10, 40), 0.25);
  assert.ok(Number.isNaN(areaRatio(50, 40)));
  assert.ok(Number.isNaN(areaRatio(10, 0)));
});
test('timeRatio', () => {
  assert.equal(timeRatio(8, 5), 40 / 168);
  assert.ok(Number.isNaN(timeRatio(25, 5)));
  assert.ok(Number.isNaN(timeRatio(8, 8)));
});
test('distanceRatio', () => assert.equal(distanceRatio(300, 1000), 0.3));
test('calcItem area rent floor', () => {
  const r = calcItem({ name: '家賃', method: 'area', monthlyAmount: 80000, months: 12, params: { workArea: 10, totalArea: 40 } });
  assert.equal(r.amount, 960000);
  assert.equal(r.deductible, 240000);
});
test('calcItem floors fractions', () => {
  const r = calcItem({ name: '電気', method: 'time', annualAmount: 100000, params: { hoursPerDay: 8, daysPerWeek: 5 } });
  assert.equal(r.deductible, Math.floor(100000 * 40 / 168));
});
test('calcItem custom bounds and comma strings', () => {
  assert.ok(calcItem({ name: 'x', method: 'custom', annualAmount: '1,000', params: { percent: 101 } }).errors.length);
  assert.equal(calcItem({ name: 'x', method: 'custom', annualAmount: '1,000', params: { percent: 30 } }).deductible, 300);
});
test('months out of range is error', () => {
  assert.ok(calcItem({ name: 'x', method: 'custom', monthlyAmount: 1000, months: 13, params: { percent: 10 } }).errors.length);
});
test('empty name is error; empty params no crash', () => {
  assert.ok(calcItem({ name: ' ', method: 'area', annualAmount: 1 }).errors.length);
  assert.ok(calcItem({ name: 'a', method: 'area', annualAmount: 1 }).errors.length);
});
test('summarize ignores invalid rows in totals', () => {
  const s = summarize([
    { name: 'a', method: 'custom', annualAmount: 1000, params: { percent: 50 } },
    { name: 'b', method: 'area', annualAmount: 1000, params: {} },
  ]);
  assert.equal(s.totalDeductible, 500);
  assert.ok(s.hasErrors);
});
test('buildMemo contains disclaimer and totals', () => {
  const m = buildMemo({ fiscalYear: 2026, items: [{ name: '家賃', method: 'area', annualAmount: 960000, params: { workArea: 10, totalArea: 40 } }], now: new Date('2026-12-13T00:00:00Z') });
  assert.match(m, /¥240,000/);
  assert.match(m, /免責/);
  assert.match(m, /2026-12-13/);
});
test('blank inputs are errors, not silently zero (debug round1)', () => {
  assert.ok(calcItem({ name: 'a', method: 'custom', monthlyAmount: '', months: 12, params: { percent: 10 } }).errors.length);
  assert.ok(calcItem({ name: 'a', method: 'custom', monthlyAmount: 1000, months: '', params: { percent: 10 } }).errors.length);
  assert.ok(Number.isNaN(areaRatio('', 40)));
});
test('memo escapes pipes/newlines in names (debug round2)', () => {
  const m = buildMemo({ fiscalYear: 2026, items: [{ name: 'a|b\nc', method: 'custom', annualAmount: 1000, params: { percent: 10 } }] });
  assert.match(m, /\| a\\\|b c \|/);
});
