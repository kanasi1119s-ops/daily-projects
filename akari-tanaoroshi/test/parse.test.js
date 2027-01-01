import test from 'node:test';
import assert from 'node:assert/strict';
import { parseModel } from '../src/parse.js';

const cases = [
  ['FL40SS・W/37', 'straight', '2027-01-01', 37, 'estimated'],
  ['FL20SS･D/18', 'straight', '2027-01-01', 18, 'estimated'],
  ['ｆｌ４０ｓ　ｗ', 'straight', '2027-01-01', 40, 'estimated'],
  ['FL40SSEX-N/37', 'straight', '2028-01-01', 37, 'confirmed'],
  ['FLR40S・W/M/36', 'straight', '2027-01-01', 36, 'estimated'],
  ['FHF32EX-N-H', 'straight', '2028-01-01', 32, 'confirmed'],
  ['FCL32EX-D/30', 'ring', '2028-01-01', 30, 'confirmed'],
  ['FCL30D/28', 'ring', '2027-01-01', 28, 'estimated'],
  ['FHD85ECW', 'ring', '2028-01-01', 85, 'estimated'],
  ['FCL30ENW/28', 'ring', '2028-01-01', 28, 'estimated'],
  ['FL40SS・ENW/37', 'straight', '2028-01-01', 37, 'estimated'],
  ['FL40S・N-EDL', 'straight', '2027-01-01', 40, 'unknown'],
  ['FPL36EX-N', 'compact', '2027-01-01', 36, 'confirmed'],
  ['FDL27EX-L', 'compact', '2027-01-01', 27, 'confirmed'],
  ['FHT42EX-N', 'compact', '2027-01-01', 42, 'confirmed'],
  ['EFA15EL/12', 'bulb', '2026-01-01', 12, 'confirmed'],
  ['EFD40EN/32', 'bulb', '2027-01-01', 32, 'confirmed'],
  ['FL40S-Q', 'straight', '2027-01-01', 40, 'unknown'],
  ['LDL40S-N/19/21', 'led', null, 21, 'estimated'],
  ['GL-15', 'special', null, null, 'unknown'],
  ['FL20SBL-B', 'special', null, null, 'unknown'],
  ['よくわからない', 'unknown', null, null, 'unknown'],
  ['', 'unknown', null, null, 'unknown'],
];
for (const [model, shape, banDate, watts, certainty] of cases) {
  test(`parse ${JSON.stringify(model)}`, () => {
    const r = parseModel(model);
    assert.deepEqual([r.shape, r.banDate, r.watts, r.certainty], [shape, banDate, watts, certainty]);
  });
}
