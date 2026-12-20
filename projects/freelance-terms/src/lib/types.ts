export type PaymentMethod = '銀行振込' | '現金' | 'その他(現金以外)'

export interface TermsInput {
  clientName: string          // 委託事業者(発注者)
  clientAddress: string
  contractorName: string      // 特定受託事業者(受注者)
  orderDate: string           // 委託日 YYYY-MM-DD
  workDescription: string     // 給付の内容(業務内容)
  deliveryDate: string        // 給付を受領/役務提供を受ける期日
  deliveryPlace: string       // 場所
  inspectionDate: string      // 検査完了日(検査しない場合は空)
  noInspection: boolean
  amountMode: 'fixed' | 'calc'
  amount: string              // 報酬額(固定) 数字のみ
  amountCalc: string          // 算定方法(calc時)
  taxIncluded: boolean
  paymentDate: string         // 支払期日 YYYY-MM-DD
  paymentMethod: PaymentMethod
  paymentMethodDetail: string // 現金以外の場合の方法
  ipClause: boolean           // 知的財産権の取扱いを記載
  ipText: string
  withholding: boolean        // 源泉徴収に関する記載
}

export interface Issue {
  level: 'error' | 'warn'
  field: keyof TermsInput | 'general'
  message: string
}

export const emptyInput = (): TermsInput => ({
  clientName: '', clientAddress: '', contractorName: '',
  orderDate: '', workDescription: '', deliveryDate: '', deliveryPlace: '',
  inspectionDate: '', noInspection: false,
  amountMode: 'fixed', amount: '', amountCalc: '', taxIncluded: false,
  paymentDate: '', paymentMethod: '銀行振込', paymentMethodDetail: '',
  ipClause: true, ipText: '著作権その他の知的財産権の帰属・利用範囲は、別途協議のうえ書面で定める。',
  withholding: false,
})
