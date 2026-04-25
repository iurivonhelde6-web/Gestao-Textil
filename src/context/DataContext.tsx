import { createContext, useContext, ReactNode, useState } from 'react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { Customer, Expense, Order, DataState, OrderStatus, DeliveryModality } from '../types';

interface DataContextType {
  customers: Customer[];
  expenses: Expense[];
  orders: Order[];
  
  // Customers
  addCustomer: (customer: Omit<Customer, 'id'>) => void;
  updateCustomer: (id: string, data: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;

  // Expenses
  addExpense: (expense: Omit<Expense, 'id'>) => void;
  updateExpense: (id: string, data: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;

  // Orders
  addOrder: (order: Omit<Order, 'id'>) => void;
  updateOrder: (id: string, data: Partial<Order>) => void;
  deleteOrder: (id: string) => void;
  updateOrderStatus: (id: string, status: OrderStatus) => void;
  setOrderDelivery: (id: string, modality: DeliveryModality, cost: number, destination: string) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

const initialData: DataState = {
  customers: [],
  expenses: [],
  orders: [],
};

export function DataProvider({ children }: { children: ReactNode }) {
  const [customers, setCustomers] = useLocalStorage<Customer[]>('mover_customers', initialData.customers);
  const [expenses, setExpenses] = useLocalStorage<Expense[]>('mover_expenses', initialData.expenses);
  const [orders, setOrders] = useLocalStorage<Order[]>('mover_orders', initialData.orders);

  // --- Customers ---
  const addCustomer = (customer: Omit<Customer, 'id'>) => {
    setCustomers(prev => [...prev, { ...customer, id: crypto.randomUUID() }]);
  };

  const updateCustomer = (id: string, data: Partial<Customer>) => {
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  };

  const deleteCustomer = (id: string) => {
    setCustomers(prev => prev.filter(c => c.id !== id));
    // Also consider relation constraints later (like deleting orders if customer deleted, but keep simple for now)
  };

  // --- Expenses ---
  const addExpense = (expense: Omit<Expense, 'id'>) => {
    setExpenses(prev => [...prev, { ...expense, id: crypto.randomUUID() }]);
  };

  const updateExpense = (id: string, data: Partial<Expense>) => {
    setExpenses(prev => prev.map(e => e.id === id ? { ...e, ...data } : e));
  };

  const deleteExpense = (id: string) => {
    setExpenses(prev => prev.filter(e => e.id !== id));
  };

  // --- Orders ---
  const addOrder = (order: Omit<Order, 'id'>) => {
    setOrders(prev => [...prev, { ...order, id: crypto.randomUUID() }]);
  };

  const updateOrder = (id: string, data: Partial<Order>) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, ...data } : o));
  };

  const deleteOrder = (id: string) => {
    setOrders(prev => prev.filter(o => o.id !== id));
  };

  const updateOrderStatus = (id: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => {
      if (o.id === id) {
        // Business logic: if status is changed to 'entregue', paidAmount becomes totalAmount (the remaining 50% is paid)
        let newPaidAmount = o.paidAmount;
        if (status === 'entregue') {
          newPaidAmount = o.totalAmount;
        }
        return { ...o, status, paidAmount: newPaidAmount };
      }
      return o;
    }));
  };

  const setOrderDelivery = (id: string, modality: DeliveryModality, cost: number, destination: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === id) {
        return {
          ...o,
          freightModality: modality,
          freightCost: cost,
          destination,
          // When entering logistics, order is 'pronto'
          status: o.status === 'costura' || o.status === 'corte' ? 'pronto' : o.status
        };
      }
      return o;
    }));
  };

  return (
    <DataContext.Provider value={{
      customers, expenses, orders,
      addCustomer, updateCustomer, deleteCustomer,
      addExpense, updateExpense, deleteExpense,
      addOrder, updateOrder, deleteOrder, updateOrderStatus, setOrderDelivery
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
