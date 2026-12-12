import { confirmPix, importSheet } from "../whatsapp";
import { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { dataKey, emptyData, readData, writeData } from './storage';
import { Customer, Expense, Order, DataState, OrderStatus, DeliveryModality } from '../types';

interface DataContextType {
  importMessage: (text: string, phone: string, date: string, delivery: string) => void;
  registerPix: (id: string, value: string, ref: string, date: string) => void;
  customers: Customer[];
  expenses: Expense[];
  orders: Order[];
  resetData: () => void;
  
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

function loadData() {
  try {
    return readData(window.localStorage);
  } catch {
    return emptyData();
  }
}

export function DataProvider({ children }: { children: ReactNode }) {
  const [{ customers, expenses, orders }, setData] = useState(loadData);

  useEffect(() => {
    const syncData = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === dataKey || event.key === null)) {
        setData(loadData());
      }
    };
    window.addEventListener('storage', syncData);
    return () => window.removeEventListener('storage', syncData);
  }, []);

  const saveData = (data: DataState) => {
    writeData(window.localStorage, data);
    setData(data);
  };

  const resetData = () => saveData(emptyData());

  const updateCollection = <K extends keyof DataState>(
    key: K,
    update: (records: DataState[K]) => DataState[K],
  ) => {
    const data = readData(window.localStorage);
    saveData({ ...data, [key]: update(data[key]) });
  };

  // --- Customers ---
  const addCustomer = (customer: Omit<Customer, 'id'>) => {
    updateCollection('customers', prev => [...prev, { ...customer, id: crypto.randomUUID() }]);
  };

  const updateCustomer = (id: string, data: Partial<Customer>) => {
    updateCollection('customers', prev => prev.map(c => c.id === id ? { ...c, ...data } : c));
  };

  const deleteCustomer = (id: string) => {
    updateCollection('customers', prev => prev.filter(c => c.id !== id));
    // Also consider relation constraints later (like deleting orders if customer deleted, but keep simple for now)
  };

  // --- Expenses ---
  const addExpense = (expense: Omit<Expense, 'id'>) => {
    updateCollection('expenses', prev => [...prev, { ...expense, id: crypto.randomUUID() }]);
  };

  const updateExpense = (id: string, data: Partial<Expense>) => {
    updateCollection('expenses', prev => prev.map(e => e.id === id ? { ...e, ...data } : e));
  };

  const deleteExpense = (id: string) => {
    updateCollection('expenses', prev => prev.filter(e => e.id !== id));
  };

  // --- Orders ---
  const addOrder = (order: Omit<Order, 'id'>) => {
    updateCollection('orders', prev => [...prev, { ...order, id: crypto.randomUUID() }]);
  };

  const updateOrder = (id: string, data: Partial<Order>) => {
    updateCollection('orders', prev => prev.map(o => o.id === id ? { ...o, ...data } : o));
  };

  const deleteOrder = (id: string) => {
    updateCollection('orders', prev => prev.filter(o => o.id !== id));
  };

  const updateOrderStatus = (id: string, status: OrderStatus) => {
    updateCollection('orders', prev => prev.map(o => {
      if (o.id === id) {
        return { ...o, status };
      }
      return o;
    }));
  };

  const setOrderDelivery = (id: string, modality: DeliveryModality, cost: number, destination: string) => {
    updateCollection('orders', prev => prev.map(o => {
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
      customers, expenses, orders, resetData,
      importMessage: (...args) => saveData(importSheet(readData(window.localStorage), ...args)),
      registerPix: (...args) => saveData(confirmPix(readData(window.localStorage), ...args)),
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

