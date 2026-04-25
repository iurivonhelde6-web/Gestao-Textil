export type OrderStatus = 'corte' | 'costura' | 'pronto' | 'entregue';
export type ExpenseCategory = 'tecido' | 'costura' | 'frete' | 'outros';
export type DeliveryModality = 'moto' | 'app' | 'propria' | 'nao_definida';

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
}

export interface Order {
  id: string;
  customerId: string;
  description: string;
  totalAmount: number;
  paidAmount: number; // 50% at creation, 100% when delivered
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
