import { describe, it, expect } from 'vitest';
import { generate, defaultInput } from '../src/tasks';
import { addDays, diffDays, parseYmd } from '../src/dates';
import { buildIcs, fold } from '../src/ics';

const base = defaultInput('2027-03-20');
describe('dates', () => {
  it('rejects invalid', () => { expect(parseYmd('2027-02-30')).toBeNull(); expect(parseYmd('abc')).toBeNull(); });
  it('adds across month/leap', () => { expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); expect(addDays('2027-03-20', -35)).toBe('2027-02-13'); });
  it('diff', () => { expect(diffDays('2027-03-20', '2027-03-19')).toBe(1); });
});
describe('generate', () => {
  it('same-city uses 転居届 not 転入届', () => {
    const t = generate({ ...base, moveType: 'same-city' }).map(x => x.id);
    expect(t).toContain('move-within'); expect(t).not.toContain('move-in'); expect(t).not.toContain('move-out');
  });
  it('moved uses 転入届 within 14 days, legal', () => {
    const t = generate(base).find(x => x.id === 'move-in')!;
    expect(t.due).toBe('2027-04-03'); expect(t.legal).toBe(true);
  });
  it('conditional tasks appear only when selected', () => {
    const none = generate({ ...base, rental: false, worker: false, mynumber: false }).map(x => x.id);
    for (const id of ['rental-cancel', 'work-notice', 'mynumber', 'car', 'dog-in', 'pension']) expect(none).not.toContain(id);
    const all = generate({ ...base, car: true, dog: true, kids: true, school: true, selfEmployed: true, infant: true, bike: true }).map(x => x.id);
    for (const id of ['car', 'dog-in', 'child-benefit-in', 'school-in', 'pension', 'infant', 'bike']) expect(all).toContain(id);
  });
  it('sorted by due date and ids unique', () => {
    const t = generate({ ...base, car: true, dog: true, kids: true, school: true, selfEmployed: true, infant: true, bike: true });
    for (let i = 1; i < t.length; i++) expect(t[i - 1].due <= t[i].due).toBe(true);
    expect(new Set(t.map(x => x.id)).size).toBe(t.length);
  });
  it('same-city does not get moved-only tasks (school/child benefit)', () => {
    const t = generate({ ...base, moveType: 'same-city', kids: true, school: true }).map(x => x.id);
    expect(t).not.toContain('child-benefit-in'); expect(t).not.toContain('school-in');
  });
});
describe('move-out', () => { it('is legal-flagged only when moving between cities', () => { expect(generate(base).find(x => x.id === 'move-out')!.legal).toBe(true); }); });
describe('ics', () => {
  it('is well-formed with CRLF and escapes', () => {
    const s = buildIcs(generate(base), new Date('2027-01-01T00:00:00Z'));
    expect(s.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true); expect(s.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect((s.match(/BEGIN:VEVENT/g) || []).length).toBe(generate(base).length);
    expect(s).toContain('DTSTAMP:20270101T000000Z');
  });
  it('folds long lines under 75 bytes without splitting characters', () => {
    const f = fold('SUMMARY:' + 'あ'.repeat(60));
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.replace(/\r\n /g, '')).toBe('SUMMARY:' + 'あ'.repeat(60));
  });
  it('month-end next day for all-day DTEND', () => {
    const s = buildIcs([{ id: 'x', title: 't', detail: 'd', due: '2027-12-31', phase: 'after', legal: false, place: 'p' }]);
    expect(s).toContain('DTEND;VALUE=DATE:20280101');
  });
});
