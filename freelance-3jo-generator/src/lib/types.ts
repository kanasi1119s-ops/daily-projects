export type FeeType = 'fixed' | 'hourly' | 'unit';
export type PaymentMethod = 'bank' | 'other';

export interface FormData {
  clientName: string;
  clientAddress: string;
  freelancerName: string;
  freelancerAddress: string;
  orderDate: string; // YYYY-MM-DD
  workDescription: string;
  deliveryDate: string;
  deliveryPlace: string;
  hasInspection: boolean;
  inspectionDate: string;
  feeType: FeeType;
  feeAmount: string;
  taxMode: 'incl' | 'excl';
  feeCalcNote: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  paymentMethodNote: string;
  ipNote: string;
}

export interface Issue {
  level: 'error' | 'warn';
  field: keyof FormData | 'general';
  message: string;
}

export const emptyForm = (): FormData => ({
  clientName: '',
  clientAddress: '',
  freelancerName: '',
  freelancerAddress: '',
  orderDate: '',
  workDescription: '',
  deliveryDate: '',
  deliveryPlace: '',
  hasInspection: false,
  inspectionDate: '',
  feeType: 'fixed',
  feeAmount: '',
  taxMode: 'excl',
  feeCalcNote: '',
  paymentDate: '',
  paymentMethod: 'bank',
  paymentMethodNote: '',
  ipNote: '',
});
