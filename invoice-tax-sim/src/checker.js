// 適格請求書（インボイス）の記載事項チェッカー。入力はブラウザ内でのみ処理。

export const REGISTRATION_RE = /^T\d{13}$/;

export const REQUIRED_FIELDS = [
  { key: "issuerName", label: "適格請求書発行事業者の氏名又は名称" },
  { key: "registrationNo", label: "登録番号（T + 13桁）" },
  { key: "date", label: "取引年月日" },
  { key: "description", label: "取引内容（軽減税率の対象品目はその旨）" },
  { key: "amountByRate", label: "税率ごとに区分して合計した対価の額（税抜or税込）と適用税率" },
  { key: "taxByRate", label: "税率ごとの消費税額等" },
  { key: "recipientName", label: "書類の交付を受ける事業者の氏名又は名称" },
];

// 全角英数字をASCIIへ正規化
export function normalizeRegistrationNo(s = "") {
  return String(s)
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s\-‐ー]/g, "")
    .toUpperCase();
}

export function checkInvoice(values) {
  const results = REQUIRED_FIELDS.map((f) => {
    const raw = values[f.key];
    const filled = typeof raw === "string" ? raw.trim() !== "" : Boolean(raw);
    let ok = filled;
    let message = filled ? "OK" : "未記載";
    if (f.key === "registrationNo" && filled) {
      const n = normalizeRegistrationNo(raw);
      ok = REGISTRATION_RE.test(n);
      message = ok ? "形式OK（実在確認は国税庁の公表サイトで行ってください）" : "形式不正：T + 数字13桁で入力してください";
    }
    return { ...f, ok, message };
  });
  return { results, allOk: results.every((r) => r.ok) };
}
