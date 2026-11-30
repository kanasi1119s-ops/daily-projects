import { addDays } from './dates';

export type MoveType = 'same-city' | 'same-pref' | 'other-pref';
export interface Input {
  moveDate: string;
  moveType: MoveType;
  rental: boolean;
  worker: boolean;      // 会社員（勤務先への届出が必要）
  selfEmployed: boolean; // 国保・国民年金（第1号）加入
  kids: boolean;        // 児童手当対象（15歳以下）
  school: boolean;      // 小中学校に通う子
  infant: boolean;      // 乳幼児医療証・予防接種など
  car: boolean;
  bike: boolean;        // 原付・バイク
  dog: boolean;
  mynumber: boolean;
}
export type Phase = 'before' | 'day' | 'after';
export interface Task {
  id: string;
  title: string;
  detail: string;
  due: string;          // YYYY-MM-DD（推奨/法定期限の目安）
  phase: Phase;
  legal: boolean;       // true: 法令上の期限あり / false: 推奨の目安
  needsCheck?: boolean; // 自治体・契約で異なるため要確認
  place: string;
}

interface Def {
  id: string; title: string; detail: string; place: string;
  offset: number; phase: Phase; legal?: boolean; needsCheck?: boolean;
  when: (i: Input) => boolean;
}

const moved = (i: Input) => i.moveType !== 'same-city';
const DEFS: Def[] = [
  { id: 'rental-cancel', title: '賃貸の解約通知を出す', detail: '多くの契約は1か月前まで（契約書で予告期間を確認）。違約金・日割り家賃も確認。', place: '管理会社・大家', offset: -35, phase: 'before', needsCheck: true, when: i => i.rental },
  { id: 'mover', title: '引越し業者を決める・見積もり', detail: '繁忙期（3〜4月）は早めに。複数社で相見積もり。', place: '引越し業者', offset: -40, phase: 'before', when: () => true },
  { id: 'net', title: 'インターネット回線の移転・解約手続き', detail: '工事が必要な場合は混み合うため早めに。', place: '回線事業者', offset: -30, phase: 'before', when: () => true },
  { id: 'work-notice', title: '勤務先へ住所変更・通勤経路の届出', detail: '通勤手当の変更、社会保険の住所変更は会社経由が一般的。', place: '勤務先', offset: -21, phase: 'before', when: i => i.worker },
  { id: 'school-out', title: '在学証明書・教科書給与証明書を受け取る（転校）', detail: '通う学校へ転校の連絡。転出届後に就学関係書類を受け取る流れが一般的。', place: '在学中の学校', offset: -14, phase: 'before', needsCheck: true, when: i => i.school && moved(i) },
  { id: 'utilities', title: '電気・ガス・水道の停止／開始を連絡', detail: 'ガスの開栓は立ち会いが必要。希望日は早めに予約。', place: '各事業者', offset: -14, phase: 'before', when: () => true },
  { id: 'move-out', title: '転出届を出す（転出証明書の受け取り）', detail: '引越し予定日の14日前から可能。マイナンバーカードがあれば、転入予定の届出（オンライン）で転出証明書が不要になる場合あり。', place: '旧住所の市区町村', offset: -7, phase: 'before', legal: false, needsCheck: true, when: moved },
  { id: 'nhi-out', title: '国民健康保険の資格喪失届', detail: '転出届と同時に手続き。保険証・マイナ保険証関連の返却方法を確認。', place: '旧住所の市区町村', offset: -7, phase: 'before', needsCheck: true, when: i => i.selfEmployed && moved(i) },
  { id: 'child-benefit-out', title: '児童手当の受給事由消滅届の確認', detail: '転出時に手続きが必要な場合あり。転入先での認定請求は転出予定日の翌日から15日以内。', place: '旧住所の市区町村', offset: -7, phase: 'before', needsCheck: true, when: i => i.kids && moved(i) },
  { id: 'post', title: '郵便局へ転居届（郵便物の転送）', detail: 'オンライン（e転居）で可。転送は届出から1年間。', place: '日本郵便', offset: -7, phase: 'before', when: () => true },
  { id: 'trash', title: '粗大ゴミ・不用品の処分', detail: '粗大ゴミは予約制のことが多く、収集まで日数がかかる。', place: '自治体・回収業者', offset: -21, phase: 'before', when: () => true },
  { id: 'pack', title: '荷造り・冷蔵庫の水抜き・洗濯機の水抜き', detail: '冷蔵庫は前日までに電源オフが一般的。', place: '自宅', offset: -1, phase: 'before', when: () => true },
  { id: 'day-keys', title: '旧居の退去立ち会い・鍵の返却／新居の鍵受け取り', detail: 'ライフライン開通の確認、傷・汚れの写真撮影も。', place: '新旧住所', offset: 0, phase: 'day', when: i => i.rental },
  { id: 'day-utilities', title: '新居で電気・水道・ガスの使用開始を確認', detail: 'ガス開栓の立ち会いを忘れずに。', place: '新居', offset: 0, phase: 'day', when: () => true },
  { id: 'move-in', title: '転入届を出す', detail: '新住所に住み始めた日から14日以内（住民基本台帳法）。転出証明書・本人確認書類・マイナンバーカード等を持参。', place: '新住所の市区町村', offset: 14, phase: 'after', legal: true, when: moved },
  { id: 'move-within', title: '転居届を出す（同一市区町村内）', detail: '新住所に住み始めた日から14日以内。', place: '市区町村', offset: 14, phase: 'after', legal: true, when: i => !moved(i) },
  { id: 'mynumber', title: 'マイナンバーカードの住所変更（券面事項の更新）', detail: '転入届・転居届と同時に窓口で手続き。暗証番号が必要。', place: '新住所の市区町村', offset: 14, phase: 'after', legal: true, needsCheck: true, when: i => i.mynumber },
  { id: 'nhi-in', title: '国民健康保険の加入届／住所変更', detail: '転入届と同時に。転居の場合は住所変更届。', place: '市区町村', offset: 14, phase: 'after', legal: true, needsCheck: true, when: i => i.selfEmployed },
  { id: 'pension', title: '国民年金（第1号）の住所変更', detail: 'マイナンバーが年金機構に登録されていれば不要な場合あり。窓口で確認。', place: '市区町村', offset: 14, phase: 'after', legal: true, needsCheck: true, when: i => i.selfEmployed },
  { id: 'child-benefit-in', title: '児童手当の認定請求', detail: '転出予定日の翌日から15日以内に請求（公務員は勤務先）。遅れると遡って受け取れない場合がある。', place: '新住所の市区町村', offset: 15, phase: 'after', legal: true, needsCheck: true, when: i => i.kids && moved(i) },
  { id: 'school-in', title: '転入学の手続き（就学通知書・転校先への書類提出）', detail: '転入届後、教育委員会で就学手続き。学校名・時期は自治体で異なる。', place: '教育委員会・転校先', offset: 14, phase: 'after', needsCheck: true, when: i => i.school && moved(i) },
  { id: 'infant', title: '乳幼児医療証・予防接種・母子手帳関連の住所変更', detail: '医療費助成は自治体ごとに異なる。転入届と同時に確認。', place: '市区町村', offset: 14, phase: 'after', needsCheck: true, when: i => i.infant },
  { id: 'car', title: '自動車の住所変更（車検証）／管轄が変わる場合は移転登録', detail: '住所変更から15日以内（道路運送車両法）。車庫証明（保管場所）の届出も別途必要な場合あり。', place: '運輸支局・警察署', offset: 15, phase: 'after', legal: true, needsCheck: true, when: i => i.car },
  { id: 'bike', title: '原付・バイクの住所変更／廃車・再登録', detail: '125cc以下は市区町村、126cc以上は運輸支局等。期限・手続は自治体で異なる。', place: '市区町村・運輸支局', offset: 14, phase: 'after', needsCheck: true, when: i => i.bike },
  { id: 'license', title: '運転免許証の住所変更', detail: '法定期限は明確でなく「速やかに」が目安。新住所の確認書類（住民票等）が必要。', place: '警察署・免許センター', offset: 14, phase: 'after', needsCheck: true, when: () => true },
  { id: 'dog-in', title: '（犬）登録事項変更届', detail: '変更から30日以内（狂犬病予防法）。他市区町村から転入の場合は鑑札の再交付。', place: '新住所の市区町村', offset: 30, phase: 'after', legal: true, needsCheck: true, when: i => i.dog },
  { id: 'finance', title: '銀行・証券・クレジットカード・保険の住所変更', detail: '郵便物の転送期間中に済ませる。本人確認の書類が必要な場合あり。', place: '各金融機関', offset: 14, phase: 'after', when: () => true },
  { id: 'nhk', title: 'NHK・携帯電話・各種サブスクの住所変更', detail: 'オンラインで完結するものが多い。', place: '各事業者', offset: 21, phase: 'after', when: () => true },
];

export function generate(i: Input): Task[] {
  return DEFS.filter(d => d.when(i)).map(d => ({
    id: d.id, title: d.title, detail: d.detail, place: d.place,
    due: addDays(i.moveDate, d.offset), phase: d.phase,
    legal: !!d.legal, needsCheck: d.needsCheck,
  })).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
}

export function defaultInput(moveDate: string): Input {
  return { moveDate, moveType: 'other-pref', rental: true, worker: true, selfEmployed: false, kids: false, school: false, infant: false, car: false, bike: false, dog: false, mynumber: true };
}
