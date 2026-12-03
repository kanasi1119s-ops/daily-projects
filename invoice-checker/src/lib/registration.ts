/** 登録番号（T + 13桁）の正規化と形式・検査用数字の検証。ネットワークアクセスは行わない。 */

export function normalizeRegistrationNumber(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(/[\s\-\u2010-\u2015\u2212\u30fc\uff0d]/g, '')
    .toUpperCase();
}

export type RegistrationResult =
  | { status: 'empty' }
  | { status: 'bad-format'; normalized: string }
  | { status: 'check-digit-mismatch'; normalized: string }
  | { status: 'ok'; normalized: string };

/** 法人番号の検査用数字: 9 - ((奇数桁の和 + 偶数桁の和×2) mod 9)。最下位桁を1番目とし、先頭桁（検査用数字）は除く。 */
export function corporateCheckDigit(base12: string): number {
  let sum = 0;
  for (let n = 1; n <= 12; n++) {
    const digit = Number(base12[12 - n]);
    sum += n % 2 === 1 ? digit : digit * 2;
  }
  return 9 - (sum % 9);
}

export function validateRegistrationNumber(raw: string): RegistrationResult {
  const normalized = normalizeRegistrationNumber(raw);
  if (normalized === '') return { status: 'empty' };
  if (!/^T\d{13}$/.test(normalized)) return { status: 'bad-format', normalized };
  const digits = normalized.slice(1);
  const expected = corporateCheckDigit(digits.slice(1));
  return Number(digits[0]) === expected
    ? { status: 'ok', normalized }
    : { status: 'check-digit-mismatch', normalized };
}
