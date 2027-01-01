import { BAN } from './data.js';

export function normalize(text) {
  return String(text ?? '').normalize('NFKC').toUpperCase().replace(/[\s・･.\-‐−ー_]/g, '');
}

const result = (shape, prefix, watts, banDate, certainty, note) =>
  ({ shape, prefix, watts, banDate, certainty, note });

// certainty: 'confirmed'（型番から区分できる） / 'estimated'（推定） / 'unknown'（要確認）
export function parseModel(text) {
  const s = normalize(text);
  if (!s) return result('unknown', '', null, null, 'unknown', '型番を入力してください');
  const head = s.split('/')[0];
  const slashWatts = [...s.matchAll(/\/(?:[A-Z]*)(\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  const ratedWatts = slashWatts.length ? slashWatts[slashWatts.length - 1] : null;

  if (/LED|^LD[A-Z]/.test(s)) return result('led', 'LED', ratedWatts, null, 'estimated', 'LEDは蛍光ランプの規制対象外です');
  if (/^GL\d|BLB|^FL\d+[A-Z]*BL/.test(head)) {
    return result('special', '', ratedWatts, null, 'unknown', '殺菌灯・ブラックライトなど一般照明用以外の可能性があります。メーカーに確認してください');
  }

  let m = head.match(/^(EF[ADGTR])(\d+)/);
  if (m) {
    // 形名の数字は明るさの区分のことがあるため、「/消費電力」があればそちらを使う
    const watts = ratedWatts ?? Number(m[2]);
    const large = watts > 30;
    return result('bulb', m[1], watts, large ? BAN.bulbLarge : BAN.bulbSmall,
      ratedWatts === null ? 'estimated' : 'confirmed',
      ratedWatts === null ? '消費電力が型番にないため区分は推定です' : '');
  }

  m = head.match(/^(FPL|FPR|FPX|FDL|FDX|FHT|FHP|FML|FWL|FUL)(\d+)/);
  if (m) return result('compact', m[1], ratedWatts ?? Number(m[2]), BAN.compact, 'confirmed', '');

  m = head.match(/^(FHF|FHC|FHD|FCL|FLR|FL)(\d+)(.*)$/);
  if (m) {
    const [, prefix, size] = m;
    // 「FL40SSW37」のように末尾へ消費電力が続く書き方に対応する
    const tail = m[3].match(/^(.*?[A-Z])(\d{2,3})$/);
    const rest = tail ? tail[1] : m[3];
    const shape = ['FHC', 'FHD', 'FCL'].includes(prefix) ? 'ring' : 'straight';
    // 2本組の品番などで大きな数になる場合は、ワット数として扱わない
    const watts = ratedWatts ?? (tail ? Number(tail[2]) : Number(size) <= 220 ? Number(size) : null);
    if (/EX/.test(rest)) return result(shape, prefix, watts, BAN.triband, 'confirmed', '3波長形');
    // ENW・ECW・EL など、EX 以外の3波長形の表記
    if (/^(SS|S)?E(CW|NW|DW|LW|L)(M|X|G|H)?$/.test(rest)) {
      return result(shape, prefix, watts, BAN.triband, 'estimated', '3波長形と推定。ランプの表示かメーカーで確認してください');
    }
    if (/^(SS|S)?(WW|W|D|N)(M|X|G)?$/.test(rest)) {
      return result(shape, prefix, watts, BAN.halo, 'estimated', 'ハロりん酸塩系（普通形）と推定。ランプの表示かメーカーで確認してください');
    }
    return result(shape, prefix, watts, BAN.halo, 'unknown', '蛍光体の種類が型番から判別できません。ランプの表示かメーカーで確認してください');
  }

  return result('unknown', '', ratedWatts, null, 'unknown', '型番を判別できません。ランプに印字された形名を確認してください');
}
