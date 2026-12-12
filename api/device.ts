import { createHash, createPublicKey, verify } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export function verified(body: unknown) {
  const { key, payload, signature } = body as Record<string,string>;
  if (typeof key !== 'string' || key.length !== 124 || typeof signature !== 'string' ||
      signature.length !== 88 || typeof payload !== 'string') throw Error();
  const der = Buffer.from(key,'base64');
  const publicKey = createPublicKey({key:der,type:'spki',format:'der'});
  if (publicKey.asymmetricKeyType !== 'ec' || publicKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1' ||
      !verify('sha256',Buffer.from(payload),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64'))) throw Error();
  const {request_id,issued,operation,audience} = JSON.parse(payload);
  if (audience !== 'mover-device-v1' || !Number.isSafeInteger(issued) ||
      Math.abs(Date.now()/1000-issued)>90 || !['read','save'].includes(operation.action)) throw Error();
  return {key_hash:createHash('sha256').update(der).digest('hex'),request_id,issued,operation};
}

export default async function handler(req:IncomingMessage & {body?:unknown},res:ServerResponse) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('Content-Type','application/json');
  const end = (status:number, value='{}') => { res.statusCode=status; res.end(value); };
  if (req.method !== 'POST') return end(405);
  const {SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:key} = process.env;
  if (!url?.startsWith('https://') || !key) return end(503);
  let args;
  try { args=verified(req.body); } catch { return end(403); }
  try {
    const result=await fetch(url+'/rest/v1/rpc/mover_device_call',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify(args)
    });
    const raw=await result.text();
    if (result.ok) return end(200,raw);
    const error=JSON.parse(raw);
    return end(error.code==='42501' ? 403 : error.message?.includes('_conflict') ? 409 : 503);
  } catch { return end(503); }
}
