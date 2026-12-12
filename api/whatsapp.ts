import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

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
      rows.push({ message_id:m.id, contact, outgoing, body:body || null, media_id:media || null });
    }
  }
  return rows;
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
    if (!rows.length) return end(200);
    const result = await fetch(SUPABASE_URL + '/rest/v1/whatsapp_inbox', {
      method: 'POST', redirect: 'error',
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(rows)
    });
    return end(result.ok ? 200 : 503);
  } catch {
    return end(503);
  }
}
