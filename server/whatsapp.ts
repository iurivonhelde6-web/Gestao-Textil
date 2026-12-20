import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { classify, waPhone } from '../src/waClassify.ts';

export const config = { api: { bodyParser: false } };

export function signed(body: Buffer, header: unknown, secret: string) {
  if (typeof header !== 'string' || !/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(body).digest(), Buffer.from(header.slice(7), 'hex'));
}

type Message = { id: string; from?: string; to?: string; type: string; text?: {body:string};
  image?: {id:string}; document?: {id:string; mime_type:string} };
type Payload = { entry?: { changes: {field:string; value: {
  metadata?: {phone_number_id:string}; messages?: Message[]; message_echoes?: Message[]
}}[] }[] };

export function extract(payload: Payload, phoneId: string) {
  const rows = [];
  for (const entry of payload.entry || []) for (const {field, value} of entry.changes) {
    if (value.metadata?.phone_number_id !== phoneId) continue;
    const outgoing = field === 'smb_message_echoes';
    const list = outgoing ? value.message_echoes : field === 'messages' ? value.messages : [];
    for (const m of list || []) {
      const contact = outgoing ? m.to : m.from;
      if (!contact || !m.id) continue;
      const body = m.type === 'text' ? m.text?.body : undefined;
      const media = outgoing ? undefined : m.type === 'image' ? m.image?.id :
        m.document?.mime_type === 'application/pdf' ? m.document.id : undefined;
      const relevant = outgoing ? /modelo\s*:/i : /nome completo\s*:/i;
      if (!media && (!body || !relevant.test(body))) continue;
      const read = body && !media ? classify(body, outgoing) : null;
      rows.push({ message_id:m.id, contact, outgoing, body:body || null, media_id:media || null,
        phone:waPhone(contact), kind:read?.kind ?? null, parsed:read?.parsed ?? null });
    }
  }
  return rows;
}

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

const rest = (env: Env, path: string, init: RequestInit & { headers?: Record<string,string> } = {}, f: Fetch = fetch) =>
  f(env.SUPABASE_URL + '/rest/v1/' + path, { redirect: 'error', signal: AbortSignal.timeout(10000), ...init,
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
      'Content-Type': 'application/json', ...init.headers } });

/** Pareia ficha + pedido da equipe de cada número. Lança erro se o banco falhar. */
export async function matchOrders(phones: string[], env: Env, f: Fetch = fetch) {
  const results: Record<string, string> = {};
  for (const phone of new Set(phones)) {
    const r = await rest(env, 'rpc/mover_wa_match', { method: 'POST', body: JSON.stringify({ p_phone: phone }) }, f);
    if (!r.ok) throw Error('match');
    results[phone] = (await r.json()).status;
  }
  return results;
}

/** Envia confirmações pendentes. Reserva a linha antes de enviar e devolve a reserva se o envio falhar. */
export async function sendConfirmations(env: Env, f: Fetch = fetch) {
  if (!env.WA_ACCESS_TOKEN) return 0;
  const list = await rest(env, 'whatsapp_outbox?sent_at=is.null&select=order_id,contact,body&order=created_at&limit=20', {}, f);
  if (!list.ok) return 0;
  let sent = 0;
  for (const row of await list.json() as { order_id: string; contact: string; body: string }[]) {
    const key = 'whatsapp_outbox?sent_at=is.null&order_id=eq.' + encodeURIComponent(row.order_id);
    const claim = await rest(env, key, { method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ sent_at: new Date().toISOString() }) }, f);
    if (!claim.ok || !(await claim.json()).length) continue;
    let ok = false;
    try {
      const r = await f('https://graph.facebook.com/v21.0/' + env.WA_PHONE_ID + '/messages', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Bearer ' + env.WA_ACCESS_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: row.contact, type: 'text', text: { body: row.body } }) });
      ok = r.ok;
    } catch { ok = false; }
    if (ok) sent++;
    else await rest(env, 'whatsapp_outbox?order_id=eq.' + encodeURIComponent(row.order_id), { method: 'PATCH',
      body: JSON.stringify({ sent_at: null }) }, f).catch(() => {});
  }
  return sent;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const { WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const end = (code: number, value = '') => { res.statusCode = code; res.end(value); };
  if (!WA_VERIFY_TOKEN || !WA_PHONE_ID || !META_APP_SECRET || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return end(503);
  if (req.method === 'GET') {
    const query = new URL(req.url || '/', 'https://localhost').searchParams;
    if (query.get('hub.mode') !== 'subscribe' || query.get('hub.verify_token') !== WA_VERIFY_TOKEN) return end(403);
    res.setHeader('Content-Type', 'text/plain');
    return end(200, query.get('hub.challenge') || '');
  }
  if (req.method !== 'POST') return end(405);
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 2_000_000) return end(413);
      chunks.push(Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks);
    if (!signed(raw, req.headers['x-hub-signature-256'], META_APP_SECRET)) return end(403);
    const rows = extract(JSON.parse(raw.toString()), WA_PHONE_ID);
    if (!rows.length) {
      if (process.env.WA_AUTO_ORDERS === '1') await sendConfirmations(process.env).catch(() => 0);
      return end(200);
    }
    const result = await fetch(SUPABASE_URL + '/rest/v1/whatsapp_inbox', {
      method: 'POST', redirect: 'error',
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(rows)
    });
    if (!result.ok) return end(503);
    if (process.env.WA_AUTO_ORDERS === '1') {
      await matchOrders(rows.filter(r => r.kind).map(r => r.phone), process.env);
      await sendConfirmations(process.env).catch(() => 0);
    }
    return end(200);
  } catch {
    return end(503);
  }
}
