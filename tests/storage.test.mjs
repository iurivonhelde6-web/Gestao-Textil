import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readData, writeData, emptyData } from '../src/context/storage.ts';

function storageWithLegacyData() {
  return new Map([
    ['mover_customers', '[{"id":"customer"}]'],
    ['mover_orders', '[{"id":"order","paidAmount":50,"freightCost":20}]'],
    ['mover_expenses', '[{"id":"expense","amount":30}]'],
    ['other-app', 'keep'],
  ]);
}

function storageFrom(entries) {
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  };
}

test('reads the records from the deployed version', () => {
  const data = readData(storageFrom(storageWithLegacyData()));
  assert.equal(data.customers[0].id, 'customer');
  assert.equal(data.orders[0].paidAmount, 50);
  assert.equal(data.expenses[0].amount, 30);
});

test('clears all business records and persists new records after reset', () => {
  const entries = storageWithLegacyData();
  const storage = storageFrom(entries);
  writeData(storage, emptyData());
  assert.deepEqual(readData(storage), emptyData());
  assert.equal(entries.has('mover_orders'), false);
  assert.equal(entries.has('mover_customers'), false);
  assert.equal(entries.has('mover_expenses'), false);
  assert.equal(entries.get('other-app'), 'keep');

  const newCustomer = { id: 'new', name: 'Cliente novo', contact: '', address: '' };
  writeData(storage, { ...readData(storage), customers: [newCustomer] });
  assert.deepEqual(readData(storage), { ...emptyData(), customers: [newCustomer] });
});

test('preserves legacy records if saving the new state fails', () => {
  const storage = storageFrom(storageWithLegacyData());
  storage.setItem = () => { throw new Error('Storage unavailable'); };
  assert.throws(() => writeData(storage, emptyData()), /Storage unavailable/);
  assert.equal(readData(storage).orders.length, 1);
});
