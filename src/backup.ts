import type { DataState } from './types';

export function validateData(data: DataState) {
  const invalid = () => { throw Error('Backup inválido. Confira os registros e os vínculos antes de importar.'); };
  const amount = (n: number) => Number.isFinite(n) && n >= 0;
  const text = (s: string) => typeof s === 'string';
  for (const group of [data?.customers, data?.orders, data?.expenses]) {
    if (!Array.isArray(group) || group.some(r => !text(r?.id) || !r.id) ||
      new Set(group.map(r => r.id)).size !== group.length) invalid();
  }
  const customers = new Set(data.customers.map(c => c.id));
  const refs = new Set<string>();
  for (const c of data.customers) if (![c.name,c.contact,c.address].every(text)) invalid();
  for (const e of data.expenses) if (!amount(e.amount) || !text(e.description) || !text(e.date)) invalid();
  for (const o of data.orders) {
    if (!customers.has(o.customerId) || !amount(o.totalAmount) || !amount(o.paidAmount) ||
        o.paidAmount > o.totalAmount || !text(o.description) || !text(o.date) ||
        !['corte','costura','pronto','entregue'].includes(o.status)) invalid();
    if (o.sheetKey || o.receipts) {
      if (!Array.isArray(o.receipts)) invalid();
      let total = 0;
      for (const r of o.receipts || []) {
        if (!text(r.ref) || !r.ref.trim() || !text(r.date) || !Number.isSafeInteger(r.amount) || r.amount <= 0) invalid();
        const ref = r.ref.trim().toUpperCase();
        if (refs.has(ref)) invalid();
        refs.add(ref);
        total += r.amount;
      }
      if (total !== Math.round(o.paidAmount * 100)) invalid();
    }
  }
  return data;
}

export function readBackup(raw: string) {
  const file = JSON.parse(raw);
  if (file?.format !== 'mover-v1') throw Error('Escolha um backup JSON do MOVER.');
  return validateData(file.data);
}

export function download(data: DataState) {
  const blob = new Blob([JSON.stringify({format:'mover-v1', data})], {type:'application/json'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'mover-' + new Date().toISOString().slice(0,10) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
