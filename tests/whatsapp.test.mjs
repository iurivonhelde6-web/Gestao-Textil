import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { importSheet, confirmPix, released, cents } from '../src/whatsapp.ts';
import { signed, extract } from '../api/whatsapp.ts';

const form = 'Nome completo: Cliente Teste\nEndereço: Rua Exemplo 1\nCidade: Rio';
const sheet = form + '\nModelo: LEVEZA + SARUEL\n10 anos- 4\nPP - 3\nTotal : 1.020,00 (PAGO PIX) ✅';
const add = (data, text) => importSheet(data, text, '21900000000', '2026-12-12', '2026-12-20');
const first = add({customers:[],expenses:[],orders:[]}, form);
const data = add(first, sheet);
const o = data.orders[0];
const pay = (state, value, ref) => confirmPix(state, o.id, value, ref, '2026-12-15');

test('reaproveita cliente e impede ficha repetida', () => {
  assert.equal(first.orders.length,0);
  assert.equal(data.customers.length,1);
  assert.match(o.description,/PP - 3/);
  assert.throws(() => add(data,sheet), /já importada/);
});
test('texto de pagamento nunca libera produção', () => {
  assert.equal(o.totalAmount,1020);
  assert.equal(o.paidAmount,0);
  assert.equal(released(o),false);
  assert.equal(cents('510.00'),0);
  assert.equal(add(first,sheet.replace('Total : 1.020,00','Valor total: 1.020,00\nValor pago: 510,00')).orders[0].paidAmount,0);
});
test('limiar, quitação e histórico', () => {
  assert.equal(released(pay(data,'509,99','A').orders[0]),false);
  const half = pay(data,'510','B');
  assert.ok(released(half.orders[0]));
  assert.throws(() => pay(half,'510','b'), /já registrado/);
  assert.throws(() => pay(half,'510,01','C'), /saldo/);
  const full = pay(half,'510','C').orders[0];
  assert.equal(full.paidAmount,1020);
  assert.equal(full.receipts.length,2);
  assert.ok(released(pay(data,'1020','D').orders[0]));
});
test('assinatura exige corpo original', () => {
  const raw = Buffer.from('{}');
  const signature = 'sha256=' + createHmac('sha256','test').update(raw).digest('hex');
  assert.ok(signed(raw,signature,'test'));
  assert.ok(!signed(Buffer.from('[]'),signature,'test'));
  assert.ok(!signed(raw,undefined,'test'));
});
test('filtra conversa comum e separa remetente e destinatário', () => {
  const metadata = {phone_number_id:'1'};
  const payload = {entry:[{changes:[
    {field:'messages',value:{metadata,messages:[
      {from:'2',id:'a',type:'text',text:{body:'Olá'}},
      {from:'2',id:'b',type:'text',text:{body:form}},
      {from:'2',id:'c',type:'image',image:{id:'file'}}]}},
    {field:'smb_message_echoes',value:{metadata,message_echoes:[
      {to:'2',id:'d',type:'text',text:{body:sheet}}]}}
  ]}]};
  assert.deepEqual(extract(payload,'1').map(r=>r.message_id),['b','c','d']);
  assert.deepEqual(extract(payload,'3'),[]);
});
