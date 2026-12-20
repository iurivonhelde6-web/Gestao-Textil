import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { Readable } from 'node:stream';
import handler, { matchOrders, sendConfirmations } from '../server/whatsapp.ts';

const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc', WA_PHONE_ID: '1',
  WA_ACCESS_TOKEN: 'tok', WA_VERIFY_TOKEN: 'v', META_APP_SECRET: 'sec' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

function fakeServer({ outbox = [{ order_id: 'o1', contact: '5521900000000', body: 'Olá' }], graphOk = true, claim = true } = {}) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', body: init.body && JSON.parse(init.body), headers: init.headers });
    url = String(url);
    if (url.includes('/rpc/mover_wa_match')) return json({ status: 'created' });
    if (url.includes('whatsapp_inbox')) return new Response(null, { status: 201 });
    if (url.includes('graph.facebook.com')) return json({}, graphOk ? 200 : 400);
    if (url.includes('whatsapp_outbox') && (init.method || 'GET') === 'GET') return json(outbox);
    if (url.includes('whatsapp_outbox')) return json(init.body && JSON.parse(init.body).sent_at === null ? [] : claim ? [{ order_id: 'o1' }] : []);
    throw Error('inesperado ' + url);
  };
  return { f, calls };
}

test('pareia cada número uma vez e propaga falha do banco', async () => {
  const s = fakeServer();
  assert.deepEqual(await matchOrders(['21900000000', '21900000000'], env, s.f), { 21900000000: 'created' });
  assert.equal(s.calls.length, 1);
  assert.deepEqual(s.calls[0].body, { p_phone: '21900000000' });
  await assert.rejects(matchOrders(['1'], env, async () => json({}, 500)));
});

test('envia a confirmação pela Cloud API com o token, reservando antes de enviar', async () => {
  const s = fakeServer();
  assert.equal(await sendConfirmations(env, s.f), 1);
  const graph = s.calls.find(c => c.url.includes('graph.facebook.com'));
  assert.equal(graph.url, 'https://graph.facebook.com/v21.0/1/messages');
  assert.equal(graph.headers.Authorization, 'Bearer tok');
  assert.deepEqual(graph.body, { messaging_product: 'whatsapp', to: '5521900000000', type: 'text', text: { body: 'Olá' } });
  const order = s.calls.map(c => c.method + (c.url.includes('graph') ? ' graph' : ''));
  assert.ok(order.indexOf('PATCH') < order.indexOf('POST graph'));
});

test('falha no envio devolve a reserva; reserva perdida não envia; sem token não faz nada', async () => {
  const bad = fakeServer({ graphOk: false });
  assert.equal(await sendConfirmations(env, bad.f), 0);
  assert.equal(bad.calls.filter(c => c.method === 'PATCH').at(-1).body.sent_at, null);
  const lost = fakeServer({ claim: false });
  assert.equal(await sendConfirmations(env, lost.f), 0);
  assert.ok(!lost.calls.some(c => c.url.includes('graph')));
  const none = fakeServer();
  assert.equal(await sendConfirmations({ ...env, WA_ACCESS_TOKEN: undefined }, none.f), 0);
  assert.equal(none.calls.length, 0);
});

async function post(payload, extra = {}) {
  const raw = Buffer.from(JSON.stringify(payload));
  const req = Object.assign(Readable.from([raw]), { method: 'POST', url: '/api/whatsapp',
    headers: { 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 'sec').update(raw).digest('hex') } });
  const res = { statusCode: 0, setHeader() {}, end() {} };
  await handler(req, res);
  return res.statusCode;
}
const payload = { entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: '1' },
  messages: [{ from: '5521900000000', id: 'a', type: 'text', text: { body: 'Nome completo: A B\nEndereço: Rua 1' } }] } }] }] };

test('webhook: com WA_AUTO_ORDERS=1 grava, pareia e envia; sem a variável só grava', async () => {
  const saved = { ...process.env }, realFetch = globalThis.fetch;
  try {
    Object.assign(process.env, env);
    for (const flag of ['1', undefined]) {
      const s = fakeServer();
      globalThis.fetch = s.f;
      if (flag) process.env.WA_AUTO_ORDERS = flag; else delete process.env.WA_AUTO_ORDERS;
      assert.equal(await post(payload), 200);
      const urls = s.calls.map(c => c.url);
      assert.ok(urls.some(u => u.includes('/whatsapp_inbox')));
      assert.equal(urls.some(u => u.includes('mover_wa_match')), Boolean(flag));
      assert.equal(urls.some(u => u.includes('graph.facebook.com')), Boolean(flag));
      const row = s.calls.find(c => c.url.includes('/whatsapp_inbox')).body[0];
      assert.deepEqual([row.phone, row.kind], ['21900000000', 'ficha']);
    }
    // falha ao parear => 503 para a Meta reenviar
    process.env.WA_AUTO_ORDERS = '1';
    globalThis.fetch = async u => String(u).includes('mover_wa_match') ? json({}, 500) : new Response(null, { status: 201 });
    assert.equal(await post(payload), 503);
  } finally { globalThis.fetch = realFetch; for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k]; Object.assign(process.env, saved); }
});
