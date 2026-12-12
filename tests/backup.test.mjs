import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBackup } from '../src/backup.ts';
import { importSheet, confirmPix } from '../src/whatsapp.ts';

const data = importSheet({customers:[],orders:[],expenses:[]},
  'Nome completo: Teste\nEndereço: Rua 1\nModelo: Vestido\nTotal: 20,00',
  '21911111111','2026-12-12','');
const paid = confirmPix(data,data.orders[0].id,'10','REF','2026-12-13');
const roundtrip = data => readBackup(JSON.stringify({format:'mover-v1',data}));
test('backup mantém histórico de recebimentos e vínculos', () => {
  assert.deepEqual(roundtrip(paid),paid);
});
test('impede importação de pedido órfão e cadastro duplicado', () => {
  assert.throws(() => roundtrip({...data,customers:[]}));
  assert.throws(() => roundtrip({...data,customers:data.customers.concat(data.customers)}));
});
test('rejeita alteração do saldo sem crédito correspondente', () => {
  assert.throws(() => roundtrip({...paid,orders:[{...paid.orders[0],paidAmount:20}]}));
});
test('rejeita versão desconhecida ou coleção ausente', () => {
  assert.throws(() => readBackup('{}'));
  assert.throws(() => roundtrip({orders:[]}));
});
