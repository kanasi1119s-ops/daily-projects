export type IntervalUnit = "week" | "month" | "year";
export type Status = "active" | "trial" | "considering" | "cancelled";

export interface Subscription {
  id: string;
  name: string;
  /** 1回あたりの請求額(円・整数) */
  price: number;
  intervalUnit: IntervalUnit;
  intervalCount: number;
  /** 請求サイクルの基準日(過去の請求日でも未来でも可) YYYY-MM-DD */
  anchorDate: string;
  category: string;
  status: Status;
  /** 無料トライアル終了日 YYYY-MM-DD(任意) */
  trialEnd?: string;
  memo?: string;
}

export const STATUS_LABEL: Record<Status, string> = {
  active: "利用中",
  trial: "トライアル中",
  considering: "解約を検討",
  cancelled: "解約済み",
};

export const CATEGORIES = ["動画・音楽", "ソフトウェア", "ニュース・書籍", "ゲーム", "ヘルス・フィットネス", "クラウド・通信", "その他"];
