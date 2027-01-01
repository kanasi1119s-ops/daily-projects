// 規制開始日（この日以降、製造・輸出入が禁止）。使用・販売・購入は禁止されない。
// 出典: 環境省「一般照明用の蛍光ランプの規制について」
// https://www.env.go.jp/chemi/tmms/lamp.html （公開前に人間が原文確認すること）
export const SOURCE_URL = 'https://www.env.go.jp/chemi/tmms/lamp.html';
export const CHECKED_ON = '2027-01-01';

export const BAN = {
  bulbSmall: '2026-01-01',   // 電球形 30W以下
  bulbLarge: '2027-01-01',   // 電球形 30W超
  compact: '2027-01-01',     // コンパクト形
  halo: '2027-01-01',        // 直管・環形（ハロりん酸塩系）
  triband: '2028-01-01',     // 直管・環形（その他）
};

export const SHAPE_LABEL = {
  straight: '直管形', ring: '環形', compact: 'コンパクト形', bulb: '電球形',
  led: 'LED（対象外）', special: '特殊用途（要確認）', unknown: '判別できません',
};

// 点灯方式の目安。交換工事の相談時に使う情報。
export const METHOD = {
  FL: 'グロースタータ形が一般的', FLR: 'ラピッドスタート形', FHF: 'インバータ（高周波点灯専用）',
  FCL: 'グロースタータ形が一般的', FHC: 'インバータ（高周波点灯専用）', FHD: 'インバータ（高周波点灯専用）',
};

// 目安単価。全国家庭電気製品公正取引協議会の電力料金目安単価（31円/kWh）。契約により異なる。
export const DEFAULT_SETTINGS = { yenPerKwh: 31, ledRatio: 0.5 };
