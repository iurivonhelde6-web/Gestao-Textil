import type { Customer, DataState, Expense, Order } from '../types';

export const dataKey = 'mover_data';
const legacyKeys = {
  customers: 'mover_customers',
  expenses: 'mover_expenses',
  orders: 'mover_orders',
};

export function emptyData(): DataState {
  return { customers: [], expenses: [], orders: [] };
}

function readArray<T>(storage: Storage, key: string): T[] {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? 'null');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function readData(storage: Storage): DataState {
  const saved = storage.getItem(dataKey);
  if (saved !== null) {
    try {
      const data: DataState = JSON.parse(saved);
      return {
        customers: Array.isArray(data?.customers) ? data.customers : [],
        expenses: Array.isArray(data?.expenses) ? data.expenses : [],
        orders: Array.isArray(data?.orders) ? data.orders : [],
      };
    } catch {
      return emptyData();
    }
  }

  return {
    customers: readArray<Customer>(storage, legacyKeys.customers),
    expenses: readArray<Expense>(storage, legacyKeys.expenses),
    orders: readArray<Order>(storage, legacyKeys.orders),
  };
}

export function writeData(storage: Storage, data: DataState) {
  storage.setItem(dataKey, JSON.stringify(data));
  for (const key of Object.values(legacyKeys)) {
    storage.removeItem(key);
  }
}
