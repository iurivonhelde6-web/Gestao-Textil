import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const PHONE = '21900000000';
const empty = { customers: [], expenses: [], orders: [] };
const ficha = (name = 'Maria Silva') => ({ name, address: 'Rua 1, Rio', model: '', description: '', total: 0 });
const pedido = (extra = {}) => ({ name: '', address: '', model: 'LEVEZA', description: 'LEVEZA · PP - 3', total: 102000, ...extra });

async function setup({ base = true } = {}) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select null::uuid $$;`);
  for (const n of ['202612120001_whatsapp_inbox', '202612120002_workspace', '202612120003_device', '202612200001_wa_auto_orders'])
    await db.exec(await readFile(`supabase/migrations/${n}.sql`, 'utf8'));
  await db.query(`insert into mover_device(fingerprint) values ($1)`, ['a'.repeat(64)]);
  if (base) await db.query(`insert into mover_versions values (1,$1,gen_random_uuid(),now())`, [JSON.stringify(empty)]);
  let n = 0;
  const msg = (kind, outgoing, parsed, { phone = PHONE, age = '0 seconds' } = {}) => db.query(
    `insert into whatsapp_inbox(message_id,contact,outgoing,body,phone,kind,parsed,received_at)
     values ($1,$2,$3,'texto',$4,$5,$6, now() - $7::interval)`,
    ['m' + ++n, '55' + phone, outgoing, phone, kind, JSON.stringify(parsed), age]);
  const match = async (phone = PHONE) => (await db.query('select mover_wa_match($1) r', [phone])).rows[0].r;
  const latest = async () => (await db.query('select revision, payload from mover_versions order by revision desc limit 1')).rows[0];
  return { db, msg, match, latest };
}

test('ficha sozinha ou pedido sozinho aguardam, sem criar nada', async () => {
  const { db, msg, match, latest } = await setup();
  await msg('ficha', false, ficha());
  assert.equal((await match()).status, 'waiting');
  assert.equal((await latest()).revision, 1);
  await db.close();
  const b = await setup();
  await b.msg('pedido', true, pedido());
  assert.equal((await b.match()).status, 'waiting');
  await b.db.close();
});

test('ficha + pedido (em qualquer ordem) criam cliente e pedido, marcam mensagens e geram confirmação', async () => {
  for (const order of [['ficha', 'pedido'], ['pedido', 'ficha']]) {
    const { db, msg, match, latest } = await setup();
    for (const k of order) await msg(k, k === 'pedido', k === 'pedido' ? pedido() : ficha());
    const r = await match();
    assert.equal(r.status, 'created');
    const { revision, payload } = await latest();
    assert.equal(revision, 2);
    assert.equal(payload.customers.length, 1);
    assert.deepEqual(payload.customers[0], { id: payload.customers[0].id, name: 'Maria Silva', address: 'Rua 1, Rio', contact: PHONE });
    const o = payload.orders[0];
    assert.equal(o.customerId, payload.customers[0].id);
    assert.equal(o.totalAmount, 1020);
    assert.equal(o.paidAmount, 0);
    assert.equal(o.status, 'corte');
    assert.equal(o.description, 'LEVEZA · PP - 3');
    assert.equal(o.destination, 'Rua 1, Rio');
    assert.deepEqual(o.receipts, []);
    assert.equal(o.id, r.order_id);
    assert.equal((await db.query('select count(*)::int c from whatsapp_inbox where processed_revision = 2')).rows[0].c, 2);
    const out = (await db.query('select * from whatsapp_outbox')).rows;
    assert.equal(out.length, 1);
    assert.equal(out[0].contact, '55' + PHONE);
    assert.match(out[0].body, /^Olá, Maria! .*LEVEZA · PP - 3\. Total: R\$ 1020,00\..*R\$ 510,00/);
    assert.doesNotMatch(out[0].body, /recebemos seu pagamento|pagamento confirmado/i);
    assert.equal((await match()).status, 'none'); // idempotente
    assert.equal((await latest()).revision, 2);
    await db.close();
  }
});

test('reaproveita cliente existente; nome diferente para o mesmo telefone é conflito', async () => {
  const { db, msg, match, latest } = await setup();
  const cust = { id: 'c1', name: 'maria silva', address: 'Antigo', contact: '+55 21 90000-0000' };
  await db.query('insert into mover_versions values (2,$1,gen_random_uuid(),now())', [JSON.stringify({ ...empty, customers: [cust] })]);
  await msg('ficha', false, ficha());
  await msg('pedido', true, pedido());
  assert.equal((await match()).status, 'created');
  const { payload } = await latest();
  assert.equal(payload.customers.length, 1);
  assert.equal(payload.orders[0].customerId, 'c1');
  await db.close();
  const b = await setup();
  await b.db.query('insert into mover_versions values (2,$1,gen_random_uuid(),now())', [JSON.stringify({ ...empty, customers: [{ ...cust, name: 'Outra Pessoa' }] })]);
  await b.msg('ficha', false, ficha());
  await b.msg('pedido', true, pedido());
  assert.equal((await b.match()).status, 'conflict');
  assert.equal((await b.latest()).revision, 2);
  await b.db.close();
});

test('casos ambíguos não criam nada', async () => {
  const cases = {
    'duas fichas': async s => { await s.msg('ficha', false, ficha()); await s.msg('ficha', false, ficha('Outra')); await s.msg('pedido', true, pedido()); },
    'dois pedidos': async s => { await s.msg('ficha', false, ficha()); await s.msg('pedido', true, pedido()); await s.msg('pedido', true, pedido({ total: 5000 })); },
    'nome diferente na equipe': async s => { await s.msg('ficha', false, ficha()); await s.msg('pedido', true, pedido({ name: 'Joana' })); },
    'mensagem a revisar': async s => { await s.msg('ficha', false, ficha()); await s.msg('pedido', true, pedido()); await s.msg('revisar', true, pedido({ total: 0 })); },
    'ficha sem endereço': async s => { await s.msg('ficha', false, { ...ficha(), address: '' }); await s.msg('pedido', true, pedido()); },
  };
  for (const [name, arrange] of Object.entries(cases)) {
    const s = await setup();
    await arrange(s);
    assert.equal((await s.match()).status, 'ambiguous', name);
    assert.equal((await s.latest()).revision, 1, name);
    assert.equal((await s.db.query('select count(*)::int c from whatsapp_inbox where processed_revision is not null')).rows[0].c, 0, name);
    assert.equal((await s.db.query('select count(*)::int c from whatsapp_outbox')).rows[0].c, 0, name);
    await s.db.close();
  }
});

test('números diferentes não se misturam; mensagens com mais de 7 dias são ignoradas', async () => {
  const s = await setup();
  await s.msg('ficha', false, ficha(), { phone: '21911111111' });
  await s.msg('pedido', true, pedido());
  assert.equal((await s.match()).status, 'waiting');
  await s.msg('ficha', false, ficha(), { age: '8 days' });
  assert.equal((await s.match()).status, 'waiting');
  await s.db.close();
});

test('ficha repetida no mesmo dia, sem base e telefone inválido', async () => {
  const s = await setup();
  await s.msg('ficha', false, ficha());
  await s.msg('pedido', true, pedido());
  assert.equal((await s.match()).status, 'created');
  await s.msg('ficha', false, ficha());
  await s.msg('pedido', true, pedido());
  assert.equal((await s.match()).status, 'duplicate');
  assert.equal((await s.latest()).revision, 2);
  assert.equal((await s.match('abc')).status, 'none');
  await s.db.close();
  const n = await setup({ base: false });
  await n.msg('ficha', false, ficha());
  await n.msg('pedido', true, pedido());
  assert.equal((await n.match()).status, 'no_base');
  await n.db.close();
});

test('somente service_role executa o RPC; a fila de saída não aceita escrita direta', async () => {
  const s = await setup();
  for (const role of ['anon', 'authenticated']) {
    await s.db.exec(`set role ${role}`);
    await assert.rejects(s.match(), /permission denied/i);
    await s.db.exec('reset role');
  }
  await s.db.exec('set role service_role');
  assert.equal((await s.match()).status, 'none');
  await assert.rejects(s.db.query(`insert into whatsapp_outbox(order_id,contact,body) values ('x','1','y')`), /permission denied/i);
  await assert.rejects(s.db.query(`update whatsapp_outbox set body = 'z'`), /permission denied/i);
  await s.db.close();
});
