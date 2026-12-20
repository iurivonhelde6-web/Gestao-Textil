import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, waPhone } from '../src/waClassify.ts';
import { extract } from '../server/whatsapp.ts';

const form = 'Nome completo: Cliente Teste\nEndereço: Rua Exemplo 1\nCidade: Rio';
const sheet = form + '\nModelo: LEVEZA + SARUEL\nPP - 3\nTotal: 1.020,00 (PAGO PIX)';

test('telefone sem DDI e sem símbolos', () => {
  assert.equal(waPhone('+55 (21) 90000-0000'), '21900000000');
  assert.equal(waPhone('5521900000000'), '21900000000');
  assert.equal(waPhone('21900000000'), '21900000000');
});
test('ficha do cliente, pedido da equipe e casos para revisar', () => {
  assert.equal(classify(form, false).kind, 'ficha');
  assert.equal(classify(sheet, true).kind, 'pedido');
  assert.equal(classify(sheet, true).parsed.total, 102000);
  assert.equal(classify(sheet, false).kind, 'revisar');            // cliente mandou modelo/total
  assert.equal(classify('Modelo: X\nTotal: abc', true).kind, 'revisar');
  assert.equal(classify('Nome completo: A', false).kind, 'revisar'); // sem endereço
});
test('extract acrescenta telefone, tipo e dados lidos', () => {
  const metadata = { phone_number_id: '1' };
  const payload = { entry: [{ changes: [
    { field: 'messages', value: { metadata, messages: [
      { from: '5521900000000', id: 'a', type: 'text', text: { body: form } },
      { from: '5521900000000', id: 'b', type: 'image', image: { id: 'f' } }] } },
    { field: 'smb_message_echoes', value: { metadata, message_echoes: [
      { to: '5521900000000', id: 'c', type: 'text', text: { body: sheet } }] } }] }] };
  const rows = extract(payload, '1');
  assert.deepEqual(rows.map(r => [r.message_id, r.phone, r.kind]),
    [['a', '21900000000', 'ficha'], ['b', '21900000000', null], ['c', '21900000000', 'pedido']]);
  assert.equal(rows[2].parsed.total, 102000);
  assert.equal(rows[1].parsed, null);
});
