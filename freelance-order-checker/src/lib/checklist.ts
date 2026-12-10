export interface CheckItem { id: string; text: string; hint: string }
export const PROHIBITED: CheckItem[] = [
  { id: "p1", text: "納品物・役務の受領を、責任なく拒否していない", hint: "第5条1項1号 受領拒否" },
  { id: "p2", text: "合意した報酬を、責任なく減額していない(振込手数料の一方的控除を含む)", hint: "第5条1項2号 報酬の減額" },
  { id: "p3", text: "受領した物を、責任なく返品していない", hint: "第5条1項3号 返品" },
  { id: "p4", text: "通常相場より著しく低い報酬を一方的に決めていない", hint: "第5条1項4号 買いたたき" },
  { id: "p5", text: "正当な理由なく、自社指定の物・役務の購入や利用を強制していない", hint: "第5条1項5号 購入・利用強制" },
  { id: "p6", text: "金銭・労務の提供など不当な経済上の利益を要求していない", hint: "第5条2項1号" },
  { id: "p7", text: "費用負担なしの内容変更ややり直しを、責任なく求めていない", hint: "第5条2項2号" },
];
export const OBLIGATIONS: CheckItem[] = [
  { id: "o1", text: "発注時に取引条件を書面またはメール等で明示している", hint: "第3条" },
  { id: "o2", text: "報酬の支払期日を受領日から60日以内に設定している", hint: "第4条" },
  { id: "o3", text: "ハラスメント相談窓口などの体制を整備している", hint: "第14条" },
  { id: "o4", text: "6か月以上の契約の中途解除・不更新は30日前までに予告する運用になっている", hint: "第16条" },
];
export function score(items: CheckItem[], checked: Set<string>) {
  const missing = items.filter((i) => !checked.has(i.id));
  return { total: items.length, done: items.length - missing.length, missing };
}
