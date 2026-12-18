import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
const uid = '11111111-1111-4111-8111-111111111111';
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql as $$ select '${uid}'::uuid $$;
  insert into auth.users values ('${uid}');
`);
for (const name of ['202612120001_whatsapp_inbox','202612120002_workspace']) {
  await db.exec(await readFile('supabase/migrations/' + name + '.sql','utf8'));
}
await db.exec('set role anon');
await assert.rejects(db.query('select public.mover_read()'), /permission denied/i);
await db.exec('set role authenticated');
await assert.rejects(db.query('select public.mover_read()'), {code:'42501'});
await db.exec(`reset role;
  insert into mover_operators values ('${uid}');
  insert into whatsapp_inbox(message_id, contact, outgoing, body) values ('msg1','123',true,'demo');
  set role authenticated;`);
await assert.rejects(db.query('select * from mover_versions'), /permission denied/i);
const read = async () => (await db.query('select public.mover_read() as result')).rows[0].result;
assert.equal((await read()).messages.length,1);
const save = (rev, id) => db.query(`select mover_save($1, '{"customers":[],"expenses":[],"orders":[]}', array[$2]::text[])`,[rev,id]);
await save(0,'msg1');
await assert.rejects(save(0,'msg1'),/revision_conflict/);
await assert.rejects(save(1,'msg1'),/message_conflict/);
const result = await read();
assert.equal(result.state.revision,1);
assert.deepEqual(result.messages,[]);
await db.exec('reset role');
await db.exec(await readFile('supabase/migrations/202612120003_device.sql','utf8'));
const hash = 'a'.repeat(64);
const call = (key = hash, nonce = crypto.randomUUID(), op = {action:'read'}) =>
  db.query('select public.mover_device_call($1,$2,$3,$4) as result',
    [key,nonce,Math.floor(Date.now()/1000),JSON.stringify(op)]);
await db.exec('set role authenticated');
await assert.rejects(read(), {code:'42501'});
await assert.rejects(call(), {code:'42501'});
await db.exec('set role service_role');
await assert.rejects(call(), {code:'42501'});
await db.exec('reset role');
await db.query('insert into mover_device(fingerprint) values ($1)',[hash]);
await assert.rejects(db.query('insert into mover_device(fingerprint) values ($1)', ['b'.repeat(64)]),{code:'23505'});
await db.exec('set role service_role');
await assert.rejects(call('b'.repeat(64)), {code:'42501'});
const nonce = crypto.randomUUID();
assert.equal((await call(hash,nonce)).rows[0].result.state.revision,1);
await assert.rejects(call(hash,nonce),{code:'23505'});
assert.equal((await call(hash,crypto.randomUUID(),{action:'save',expected:1,snapshot:result.state.data,processed:[]})).rows[0].result,2);
await db.close();
console.log('OK: permissions, versions, inbox, rollback, device lock, replay');
