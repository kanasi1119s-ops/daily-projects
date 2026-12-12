import { addDays, diffDays, formatJa, parseDate, yearOf } from './dates';

export type Tone = 'polite' | 'casual';
export type Biz = 'shop' | 'freelance' | 'ec';

export interface Input {
  businessName: string;
  closeStart: string; // 休業初日
  reopen: string; // 営業再開日
  biz: Biz;
  tone: Tone;
  lastOrder: string; // 任意: 最終受付/最終発送日
  contact: string; // 任意: 緊急連絡先・問い合わせ先
  note: string; // 任意: 補足
  label: string; // 任意: 休業の名称(例: 年末年始・お盆)。空なら自動判定
}

export interface Validation { errors: string[]; warnings: string[] }

export function validate(i: Input): Validation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const s = parseDate(i.closeStart), r = parseDate(i.reopen);
  if (!i.businessName.trim()) errors.push('屋号・会社名を入力してください。');
  if (!s) errors.push('休業初日を正しく入力してください。');
  if (!r) errors.push('営業再開日を正しく入力してください。');
  if (s && r) {
    const n = diffDays(i.closeStart, i.reopen);
    if (n <= 0) errors.push('営業再開日は休業初日より後の日付にしてください。');
    else if (n > 31) warnings.push(`休業期間が${n}日と長めです。日付に誤りがないか確認してください。`);
  }
  if (i.lastOrder) {
    const l = parseDate(i.lastOrder);
    if (!l) errors.push('最終受付日を正しく入力してください。');
    else if (s && diffDays(i.lastOrder, i.closeStart) <= 0) errors.push('最終受付日は休業初日より前の日付にしてください。');
  }
  if (!i.contact.trim()) warnings.push('緊急連絡先が未入力です。必要なら入力してください。');
  return { errors, warnings };
}

export interface Outputs { website: string; mailAuto: string; mailClient: string; sns: string; poster: string }

function subject(i: Input): string {
  const l = i.label.trim();
  if (l) return l.endsWith('休業') ? l : `${l}休業`;
  const d = parseDate(i.closeStart)!;
  const m = d.getUTCMonth() + 1, day = d.getUTCDate();
  return (m === 12 && day >= 20) || (m === 1 && day <= 5) ? '年末年始休業' : '臨時休業';
}

export function generate(i: Input): Outputs {
  const v = validate(i);
  if (v.errors.length) throw new Error(v.errors.join('\n'));
  const base = yearOf(i.closeStart);
  const cs = formatJa(i.closeStart, base);
  const rd = formatJa(i.reopen, base);
  const last = addDays(i.reopen, -1);
  const ls = formatJa(last, base);
  const days = diffDays(i.closeStart, i.reopen);
  const lo = i.lastOrder ? formatJa(i.lastOrder, base) : '';
  const name = i.businessName.trim();
  const sub = subject(i);
  const polite = i.tone === 'polite';
  const period = days === 1 ? `${cs}` : `${cs}から${ls}まで`;
  const contact = i.contact.trim();
  const note = i.note.trim();

  const orderLine = lo
    ? i.biz === 'ec'
      ? `${lo}までにご注文いただいた分は休業前に発送いたします。それ以降のご注文は${rd}以降の順次発送となります。`
      : `${lo}までにいただいたご依頼は休業前に対応いたします。それ以降のご依頼は${rd}以降の対応となります。`
    : '';
  const bizLine: Record<Biz, string> = {
    shop: '休業中はご迷惑をおかけいたしますが、何卒ご了承ください。',
    freelance: '休業中にいただいたご連絡は、営業再開後に順次ご返信いたします。',
    ec: '休業中もご注文は承りますが、発送・お問い合わせへの返信は営業再開後となります。',
  };
  const closing = polite ? '何卒ご理解くださいますようお願い申し上げます。' : 'ご不便をおかけしますが、よろしくお願いします。';
  const greet = polite ? 'いつもご愛顧いただき誠にありがとうございます。' : 'いつもありがとうございます。';

  const body = [
    `${sub}のお知らせ`,
    '',
    greet,
    `誠に勝手ながら、${period}(${days}日間)を休業とさせていただきます。`,
    `営業は${rd}より再開いたします。`,
    orderLine,
    bizLine[i.biz],
    note,
    contact ? `緊急のご用件: ${contact}` : '',
    closing,
    '',
    name,
  ].filter((x, idx, a) => !(x === '' && a[idx - 1] === '')).join('\n').replace(/\n{3,}/g, '\n\n');

  const website = body;
  const mailAuto = [
    `件名: 【自動返信】${sub}のお知らせ(${name})`,
    '',
    polite ? 'お問い合わせありがとうございます。' : 'メッセージありがとうございます。',
    `${name}は${period}を休業としております。`,
    `お問い合わせへのご返信は${rd}以降となります。`,
    lo ? orderLine : '',
    contact ? `お急ぎの場合: ${contact}` : '',
    closing,
    '',
    name,
  ].filter((x, idx, a) => !(x === '' && a[idx - 1] === '')).join('\n');
  const mailClient = [
    `件名: ${sub}のお知らせ(${name})`,
    '',
    polite ? '各位' : 'お取引先の皆さま',
    '',
    polite ? '平素より大変お世話になっております。' : 'いつもお世話になっております。',
    `${name}です。`,
    `${period}は休業のため、業務を停止いたします。`,
    `営業は${rd}より再開いたします。`,
    lo ? `${lo}までにご依頼いただければ、休業前の対応を目指します(内容により間に合わない場合があります)。` : '',
    contact ? `休業中の緊急連絡先: ${contact}` : '',
    '',
    polite ? 'ご不便をおかけいたしますが、何卒よろしくお願い申し上げます。' : 'ご不便をおかけしますが、よろしくお願いします。',
    '',
    name,
  ].filter((x, idx, a) => !(x === '' && a[idx - 1] === '')).join('\n');
  const sns = `【${sub}のお知らせ】${name}は${period}を休業します。営業再開は${rd}です。${lo ? `${lo}までのご依頼・ご注文は休業前に対応します。` : ''}${polite ? 'ご迷惑をおかけしますが、よろしくお願いいたします。' : 'よろしくお願いします!'}`;
  const poster = [
    `${sub}のお知らせ`,
    '',
    `${period}`,
    `お休みをいただきます`,
    '',
    `営業再開 ${rd}`,
    contact ? `\n緊急連絡先 ${contact}` : '',
    '',
    name,
  ].filter((x, idx, a) => !(x === '' && a[idx - 1] === '')).join('\n');
  return { website, mailAuto, mailClient, sns, poster };
}
