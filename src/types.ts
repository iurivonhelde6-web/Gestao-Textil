export type OrderStatus = 'corte' | 'costura' | 'pronto' | 'entregue';
export type ExpenseCategory = 'tecido' | 'costura' | 'frete' | 'outros';
export type DeliveryModality = 'moto' | 'super_frete' |  'nao_definida';

export interface Customer {
  id: string;
  name: string;
  contact: string;
  address: string;
}

export interface Expense {
  id: string;
  description: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  orderId?: string;
}

export interface Order {
  sheetKey?: string;
  delivery?: string;
  receipts?: { ref: string; amount: number; date: string }[];
  id: string;
  customerId: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  status: OrderStatus;
  destination: string;
  freightCost: number;
  freightModality: DeliveryModality;
  date: string;
}

export interface DataState {
  customers: Customer[];
  expenses: Expense[];
  orders: Order[];
}

