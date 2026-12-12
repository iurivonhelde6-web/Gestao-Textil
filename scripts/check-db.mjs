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
await db.close();
console.log('OK: permissions, revision, inbox, rollback');
