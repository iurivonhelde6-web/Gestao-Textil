import type { DataState, Order } from './types';

export function cents(value: string) {
  const raw = value.trim().replace(/^R\$\s*/i, '');
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{2})?$/.test(raw)) return 0;
  const [whole, fraction = '00'] = raw.replaceAll('.', '').split(',');
  const amount = Number(whole + fraction);
  return Number.isSafeInteger(amount) ? amount : 0;
}

export function parseSheet(text: string) {
  const lines = text.replace(/[\u200e\u200f*•]/g, '').split(/\r?\n/).map(s => s.trim());
  function field(label: RegExp) {
    const line = lines.find(s => label.test(s));
    return line?.slice(line.indexOf(':') + 1).trim() || '';
  }
  const name = field(/^nome completo\s*:/i);
  const address = [/^endere[cç]o\s*:/i, /^bairro\s*:/i, /^cidade\s*:/i, /^uf[^:]*:/i, /^cep\s*:/i]
    .map(field).filter(Boolean).join(', ');
  const model = field(/^modelo\s*:/i);
  const hasValue = (s: string) => s.slice(s.indexOf(':') + 1).trim() !== '';
  const details = lines.filter(s => /^(?:vestido|saruel|cor|tamanhos|infantil|infanto|adulto)\s*[^:]*:|^(?:\d+\s*anos?|[PMGEXU]+)\s*[-–:]\s*\d+$/i.test(s) && hasValue(s));
  const deadline = lines.find(s => /^confec[çc][ãa]o/i.test(s));
  const shipping = lines.find(s => /^envio\s*:/i.test(s));
  const urgent = lines.some(s => /^(?:mega\s+)?urgente\b/i.test(s)) ? 'URGENTE' : '';
  // Tamanhos por pessoa ("Maria: P", "Ana: 12 anos") logo abaixo de "Tamanhos:" ou "Medidas:".
  const sizeToken = /^(?:\d{1,2}\s*anos?|[PMG]{1,2}|E?XG|EG|EXG|PLUS|U)$/i;
  const people: string[] = [];
  let inSizes = false;
  for (const s of lines) {
    if (/^(?:tamanhos?|medidas?)\s*:/i.test(s)) { inSizes = true; continue; }
    if (!s) { inSizes = false; continue; }
    const m = inSizes && s.match(/^([^:]{1,40}?)\s*:\s*(.+)$/);
    if (m && sizeToken.test(m[2].trim())) people.push(m[1].trim() + ' ' + m[2].trim());
  }
  const sizes = people.length ? 'Tamanhos: ' + people.join(', ') : '';
  // Linha de total: "Total: 800,00", "Total R$ 800,00", "Total COM TAXA DE URGÊNCIA : 800,00 PAGO PIX"...
  const totals = lines.filter(s => /^(?:valor\s+)?total\b/i.test(s)
    && !/\b(?:pe[çc]as?|itens?|qtd|quantidade|unidades?)\b/i.test(s.split(/\d/)[0]));
  // Só no total da ficha: "1020.00" (ponto decimal) vira "1020,00". cents() continua estrito para valores de Pix.
  const amounts = totals.map(s => cents((s.replace(/^(?:valor\s+)?total\b[^\d]*/i, '').match(/^\d[\d.,]*/)?.[0] ?? '')
    .replace(/[.,]+$/, '').replace(/^(\d+)\.(\d{2})$/, '$1,$2')));
  const distinct = [...new Set(amounts)];
  const total = amounts.length && amounts.every(Boolean) && distinct.length === 1 ? distinct[0] : 0;
  const description = [model, ...details, sizes, urgent, deadline, shipping]
    .filter(Boolean).map(s => s!.replace(/\s+/g, ' ')).join(' · ');
  return { name, address, model, description, total };
}

const phone = (s: string) => s.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
export function importSheet(data: DataState, text: string, contact: string, date: string, delivery: string) {
  const sheet = parseSheet(text);
  const number = phone(contact);
  if (!sheet.name || !sheet.address || !/^\d{10,11}$/.test(number))
    throw Error('Confira nome, endereço e telefone com DDD.');
  const matches = data.customers.filter(c => phone(c.contact) === number);
  const existing = matches[0];
  if (matches.length > 1 || existing && existing.name.trim().toLowerCase() !== sheet.name.toLowerCase())
    throw Error('Confira o cadastro existente para esse telefone.');
  const customer = existing || { id: crypto.randomUUID(), name: sheet.name, address: sheet.address, contact: number };
  const customers = existing ? data.customers : [...data.customers, customer];
  if (!sheet.model && !sheet.total && !/^(modelo|(?:valor\s+)?total)\s*:/im.test(text.trim()))
    return { ...data, customers };
  if (!sheet.model || !sheet.total) throw Error('Confira modelo e valor total em formato brasileiro.');
  const key = [number, date, sheet.description.toLowerCase().replace(/\s+/g,''), sheet.total].join('|');
  if (data.orders.some(o => o.sheetKey === key)) throw Error('Ficha já importada hoje.');
  const order: Order = {
    id: crypto.randomUUID(), customerId: customer.id, destination: sheet.address,
    sheetKey: key, description: sheet.description, date, delivery, receipts: [],
    totalAmount: sheet.total / 100, paidAmount: 0, status: 'corte',
    freightCost: 0, freightModality: 'nao_definida'
  };
  return { ...data, customers, orders: [...data.orders, order] };
}

export function released(o: Order) {
  return !o.sheetKey || Math.round(o.paidAmount * 100) * 2 >= Math.round(o.totalAmount * 100);
}

export function confirmPix(data: DataState, id: string, value: string, reference: string, date: string) {
  const order = data.orders.find(o => o.id === id);
  const ref = reference.trim().toUpperCase();
  const amount = cents(value);
  if (!order?.sheetKey || !amount || !ref) throw Error('Confira pedido, valor e ID do Pix.');
  if (data.orders.some(o => o.receipts?.some(r => r.ref === ref))) throw Error('Pix já registrado.');
  const sum = Math.round(order.paidAmount * 100) + amount;
  if (sum > Math.round(order.totalAmount * 100)) throw Error('Valor acima do saldo.');
  const receipts = [...order.receipts || [], { ref, amount, date }];
  return { ...data, orders: data.orders.map(o => o.id === id ? { ...o, receipts, paidAmount: sum / 100 } : o) };
}
