export type SaleHeader = {
  id: number;
  customerId: number | null;
  customerName: string | null;
  customerDocument: string | null;
  createdAt: string | null;
  createdTime: string | null;
  status: string | null;
  totalItems: number;
  totalAmount: number;
  subtotalAmount: number;
  discountAmount: number;
  increaseAmount: number;
  changeAmount: number;
};

export type SaleItem = {
  id: number;
  saleId: number;
  productId: number | null;
  productDescription: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export type Customer = {
  id: number;
  name: string;
  document: string | null;
  phone: string | null;
};

export type PaymentMethod = {
  id: number;
  code: number | null;
  description: string;
  active: string | null;
};

export type SalePaymentSummary = {
  paidAmount: number;
  changeAmount: number;
  pendingAmount: number;
  discountAmount: number;
};

export type SalePaymentEntry = {
  id: number;
  paymentMethodId: number | null;
  paymentMethodDescription: string | null;
  amount: number;
  createdAt: string | null;
};

export type SaleDetails = {
  header: SaleHeader | null;
  items: SaleItem[];
  paymentSummary: SalePaymentSummary;
  paymentEntries: SalePaymentEntry[];
};

export type Product = {
  id: number;
  code: number | null;
  description: string;
  barcode: string | null;
  reference: string | null;
  unitPrice: number;
  stock: number;
};
