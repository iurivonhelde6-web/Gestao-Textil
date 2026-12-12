import { loadSession, save, type Session, type Message } from '../cloud';
import { useRef } from 'react';
import { parseSheet, confirmPix, importSheet } from "../whatsapp";
import { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { dataKey, emptyData, readData, writeData } from './storage';
import { Customer, Expense, Order, DataState, OrderStatus, DeliveryModality } from '../types';

interface DataContextType {
  cloud: boolean;
  busy: boolean;
  dirty: boolean;
  failure: string;
  revision?: number;
  sync: () => Promise<void>;
  migrate: (data:DataState) => void;
  exit?: () => void;
  messages: Message[];
  review: (m:Message, accept:boolean) => void;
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

export function DataProvider({ children, session, exit }: { children: ReactNode; session?: Session; exit?: () => void }) {
  const [remote,setRemote] = useState(session);
  const [state,setData] = useState(() => session?.data ?? loadData());
  const current = useRef(state);
  const { customers, expenses, orders } = state;
  const [processed,setProcessed] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const [failure,setFailure] = useState('');
  const dirty = Boolean(remote && (remote.data !== state || processed.length));
  const latest = () => remote ? current.current : readData(window.localStorage);

  useEffect(() => {
    if (remote) return;
    const sync = (e:StorageEvent) => {
      if (e.key === dataKey || e.key === null) setData(loadData());
    };
    window.addEventListener('storage',sync);
    return () => window.removeEventListener('storage',sync);
  },[remote]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e:BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);

  async function sync() {
    if (!remote || busy) return;
    setBusy(true);
    try {
      if (dirty) {
        const revision = await save(remote,state,processed);
        setRemote({...remote, revision, data:state, messages:remote.messages.filter(m => !processed.includes(m.message_id))});
        setProcessed(ids => ids.filter(id => !processed.includes(id)));
      } else {
        const next = await loadSession(remote.token);
        if (current.current === state) {
          current.current = next.data;
          setData(next.data);
          setRemote(next);
        }
      }
      setFailure('');
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Falha de conexão.');
    } finally { setBusy(false); }
  }

  useEffect(() => {
    if (!remote || busy || failure || !dirty) return;
    const timer = setTimeout(() => void sync(),350);
    return () => clearTimeout(timer);
  },[remote,state,processed,busy,failure,dirty]);

  const saveData = (data: DataState) => {
    if (!remote) writeData(window.localStorage, data);
    current.current = data;
    setData(data);
  };

  const migrate = (data:DataState) => {
    if (!remote || remote.revision || dirty || busy) throw Error('Importação disponível somente em uma base nova.');
    saveData(data);
  };

  const review = (m:Message, accept:boolean) => {
    if (!remote || busy || processed.includes(m.message_id)) return;
    if (accept) {
      const sheet = parseSheet(m.body);
      if (m.outgoing && (!sheet.model || !sheet.total)) throw Error('Ficha de pedido incompleta.');
      if (!m.outgoing && (sheet.model || sheet.total)) throw Error('Confira o pedido enviado pela equipe antes de importar.');
      const date = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(m.received_at));
      saveData(importSheet(latest(),m.body,m.contact,date,''));
    }
    setProcessed(ids => [...ids,m.message_id]);
  };
  const resetData = () => { if (!remote) saveData(emptyData()); };

  const updateCollection = <K extends keyof DataState>(
    key: K,
    update: (records: DataState[K]) => DataState[K],
  ) => {
    const data = latest();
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
    if (remote && latest().orders.some(o => o.customerId === id)) {
      window.alert('Este cadastro possui pedidos vinculados.');
      return;
    }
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
      cloud:Boolean(remote), dirty, busy, failure, revision:remote?.revision, sync, exit, migrate, review,
      messages:remote?.messages.filter(m => !processed.includes(m.message_id)) ?? [],
      importMessage: (...args) => saveData(importSheet(latest(), ...args)),
      registerPix: (...args) => saveData(confirmPix(latest(), ...args)),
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

