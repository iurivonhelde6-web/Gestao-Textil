import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sign,fingerprint} from '../src/device.ts';
import {verified} from '../api/device.ts';

const make = () => crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
test('assinatura do navegador corresponde à chave autorizada',async () => {
  const pair = await make();
  const req = await sign(pair,{action:'read'});
  assert.equal(verified(req).key_hash,await fingerprint(pair));
  assert.equal(pair.privateKey.extractable,false);
});
test('recusa corpo alterado ou chave de outro perfil',async () => {
  const req = await sign(await make(),{action:'read'});
  const other = await sign(await make(),{action:'read'});
  assert.throws(() => verified({...req,payload:req.payload.replace('read','save')}));
  assert.throws(() => verified({...req,key:other.key}));
});
