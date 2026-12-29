import { formatDay, parseDay } from './date';

export type DiseaseId =
  | 'influenza' | 'covid19' | 'mumps' | 'measles' | 'pcf' | 'rubella' | 'varicella' | 'pertussis';
export type Audience = 'preschool' | 'school' | 'adult';

export interface Field { key: 'onset' | 'recovery' | 'antibiotic'; label: string; help: string }

export interface Disease {
  id: DiseaseId;
  name: string;
  rule: (a: Audience) => string;
  fields: Field[];
}

const onset = (label: string, help: string): Field => ({ key: 'onset', label, help });
const recovery = (label: string, help: string): Field => ({ key: 'recovery', label, help });

export const DISEASES: Disease[] = [
  {
    id: 'influenza', name: 'インフルエンザ',
    rule: (a) => `発症した後5日を経過し、かつ、解熱した後${a === 'preschool' ? 3 : 2}日を経過するまで`,
    fields: [
      onset('発症した日', '熱などの症状が出始めた日（受診日ではありません）'),
      recovery('熱が下がった日', '下がったあと再び熱が出たら、最後に下がった日に直してください'),
    ],
  },
  {
    id: 'covid19', name: '新型コロナウイルス感染症',
    rule: () => '発症した後5日を経過し、かつ、症状が軽快した後1日を経過するまで',
    fields: [
      onset('発症した日', '症状が出始めた日。無症状の場合の数え方は園・学校に確認してください'),
      recovery('症状が軽快した日', '解熱剤を使わずに熱が下がり、せきなどが良くなってきた日'),
    ],
  },
  {
    id: 'mumps', name: 'おたふくかぜ（流行性耳下腺炎）',
    rule: () => '耳下腺・顎下腺・舌下腺の腫れが出た後5日を経過し、かつ、全身状態が良好になるまで',
    fields: [
      onset('腫れが出た日', '耳の下やあごの下の腫れに気づいた日'),
      recovery('元気が戻った日', '食事や機嫌がふだん通りになった日。ずっと元気な場合は、腫れが出た日を入れてください'),
    ],
  },
  {
    id: 'measles', name: 'はしか（麻しん）',
    rule: () => '解熱した後3日を経過するまで',
    fields: [recovery('熱が下がった日', '再び熱が出たら、最後に下がった日に直してください')],
  },
  {
    id: 'pcf', name: 'プール熱（咽頭結膜熱）',
    rule: () => '主要症状が消退した後2日を経過するまで',
    fields: [recovery('主な症状がなくなった日', '熱・のどの痛み・目の充血がなくなった日')],
  },
  {
    id: 'rubella', name: '風しん',
    rule: () => '発しんが消失するまで',
    fields: [recovery('発しんが消えた日', '発しんがすべて消えたことを確認した日')],
  },
  {
    id: 'varicella', name: '水ぼうそう（水痘）',
    rule: () => 'すべての発しんが痂皮化（かさぶた化）するまで',
    fields: [recovery('全部かさぶたになった日', '1つ残らずかさぶたになったことを確認した日')],
  },
  {
    id: 'pertussis', name: '百日咳',
    rule: () => '特有の咳が消失するまで、または5日間の適正な抗菌性物質製剤による治療が終了するまで',
    fields: [
      recovery('特有の咳がなくなった日', '抗菌薬の欄を使う場合は空欄でかまいません'),
      { key: 'antibiotic', label: '抗菌薬を飲み始めた日', help: '医師の指示どおり5日間飲みきる場合' },
    ],
  },
];

export type Values = Partial<Record<Field['key'], string>>;

export interface Condition { label: string; day: number }

export type Result =
  | { status: 'error'; message: string }
  | { status: 'incomplete'; message: string; earliestPossible?: number; table?: { recovery: number; back: number }[] }
  | { status: 'ok'; back: number; conditions: Condition[]; notice?: string };

/** 「◯日を経過するまで」= 起点日を0日目とし、◯日目まで休む。登校できるのは◯+1日目。 */
const after = (from: number, days: number) => from + days + 1;

interface TwoPart { onsetDays: number; recoveryDays: number | null; recoveryLabel: string }

function twoPart(id: DiseaseId, a: Audience): TwoPart | null {
  switch (id) {
    case 'influenza': {
      const n = a === 'preschool' ? 3 : 2;
      return { onsetDays: 5, recoveryDays: n, recoveryLabel: `解熱した後${n}日を経過` };
    }
    case 'covid19':
      return { onsetDays: 5, recoveryDays: 1, recoveryLabel: '症状が軽快した後1日を経過' };
    case 'mumps':
      return { onsetDays: 5, recoveryDays: null, recoveryLabel: '全身状態が良好' };
    default:
      return null;
  }
}

export function calculate(id: DiseaseId, audience: Audience, values: Values): Result {
  const disease = DISEASES.find((d) => d.id === id);
  if (!disease) return { status: 'error', message: '病気を選んでください' };

  // 選んだ病気で使わない欄に残った値は無視する
  const days: Partial<Record<Field['key'], number>> = {};
  for (const f of disease.fields) {
    const raw = values[f.key];
    // 年を打ち込んでいる途中の値（0002年など）は未入力として扱う
    if (!raw || raw.startsWith('0')) continue;
    const d = parseDay(raw);
    if (d === null) return { status: 'error', message: `「${f.label}」の日付が正しくありません` };
    days[f.key] = d;
  }

  const two = twoPart(id, audience);
  if (two) {
    const { onset: o, recovery: r } = days;
    if (o === undefined) {
      return { status: 'incomplete', message: `「${disease.fields[0].label}」を入力してください` };
    }
    if (r !== undefined && r < o) {
      return { status: 'error', message: `「${disease.fields[1].label}」が「${disease.fields[0].label}」より前になっています` };
    }
    const byOnset = after(o, two.onsetDays);
    if (r === undefined) {
      const back = (rec: number) =>
        Math.max(byOnset, two.recoveryDays === null ? rec : after(rec, two.recoveryDays));
      return {
        status: 'incomplete',
        message: `「${disease.fields[1].label}」がまだの場合は、下の早見表を参考にしてください`,
        earliestPossible: byOnset,
        table: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ recovery: o + i, back: back(o + i) })),
      };
    }
    const byRecovery = two.recoveryDays === null ? r : after(r, two.recoveryDays);
    return {
      status: 'ok',
      notice: r - o > 14 ? '2つの日付が2週間以上離れています。打ち間違いがないか確認してください。' : undefined,
      back: Math.max(byOnset, byRecovery),
      conditions: [
        { label: `${id === 'mumps' ? '腫れが出た' : '発症した'}後5日を経過`, day: byOnset },
        { label: two.recoveryLabel, day: byRecovery },
      ],
    };
  }

  if (id === 'pertussis') {
    const conditions: Condition[] = [];
    if (days.recovery !== undefined) conditions.push({ label: '特有の咳が消失', day: days.recovery });
    // 飲み始めた日を1日目として5日間。終了の翌日
    if (days.antibiotic !== undefined) conditions.push({ label: '抗菌薬5日間の治療が終了', day: days.antibiotic + 5 });
    if (conditions.length === 0) return { status: 'incomplete', message: 'どちらかの日付を入力してください' };
    return {
      status: 'ok',
      back: Math.min(...conditions.map((c) => c.day)),
      conditions,
      notice: '条件を満たしたかどうかは、医師に確認してください。',
    };
  }

  const r = days.recovery;
  if (r === undefined) return { status: 'incomplete', message: `「${disease.fields[0].label}」を入力してください` };
  const n = id === 'measles' ? 3 : id === 'pcf' ? 2 : null;
  const back = n === null ? r : after(r, n);
  const notice = n === null ? '入力した日に条件を満たしたと、医師に確認できた場合の日付です。' : undefined;
  return { status: 'ok', back, notice, conditions: [{ label: disease.rule(audience), day: back }] };
}

export function contactText(diseaseName: string, audience: Audience, back: number): string {
  const verb = audience === 'preschool' ? '登園' : audience === 'school' ? '登校' : '出勤';
  return `お世話になっております。${diseaseName}のためお休みしています。基準から数えると、最短で${formatDay(back)}から${verb}できる見込みです。医師の指示や体調により変わる場合は、あらためてご連絡します。`;
}
