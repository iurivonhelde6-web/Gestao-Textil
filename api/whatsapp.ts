import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const config = { api: { bodyParser: false } };

export function signed(body: Buffer, header: unknown, secret: string) {
  if (typeof header !== 'string' || !/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(body).digest(), Buffer.from(header.slice(7), 'hex'));
}

// Provedores (BSP) não assinam com o segredo da nossa app Meta: aceitam um token secreto na URL (?token=...) ou no cabeçalho x-webhook-token.
export function tokenOk(provided: unknown, secret: string | undefined) {
  if (!secret || secret.length < 24 || typeof provided !== 'string') return false;
  const a = createHmac('sha256', 'wa').update(provided).digest();
  const b = createHmac('sha256', 'wa').update(secret).digest();
  return timingSafeEqual(a, b);
}

// Minimização (LGPD): linhas de CPF/RG/CNPJ e CPF com pontuação não são gravados (o sistema não os usa). Número só com dígitos não é tocado: pode ser telefone.
export function minimize(text: string) {
  return text.split(/\r?\n/).filter(l => !/^\W*(cpf|rg|cnpj)\b/i.test(l))
    .join('\n').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[removido]');
}

const digits = (v?: string) => (v || '').replace(/\D/g, '');
const sameLine = (m: { phone_number_id?: string; display_phone_number?: string } | undefined, phoneId: string) =>
  !!m && (m.phone_number_id === phoneId || (digits(phoneId).length >= 10 && digits(m.display_phone_number) === digits(phoneId)));

type Message = { id: string; from?: string; to?: string; type: string; text?: {body:string};
  image?: {id:string}; document?: {id:string; mime_type:string} };
type Payload = { entry?: { changes: {field:string; value: {
  metadata?: {phone_number_id?:string; display_phone_number?:string}; messages?: Message[]; message_echoes?: Message[]
}}[] }[] };

export function extract(payload: Payload, phoneId: string) {
  const rows = [];
  for (const entry of payload.entry || []) for (const {field, value} of entry.changes) {
    if (!sameLine(value.metadata, phoneId)) continue;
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
      rows.push({ message_id:m.id, contact, outgoing, body:body ? minimize(body) : null, media_id:media || null });
    }
  }
  return rows;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const { WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, WA_WEBHOOK_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const end = (code: number, value = '') => { res.statusCode = code; res.end(value); };
  // Precisa de um destes: segredo da app Meta (assinatura) ou token do provedor.
  if (!WA_PHONE_ID || !(META_APP_SECRET || WA_WEBHOOK_TOKEN) || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return end(503);
  if (req.method === 'GET') {
    const query = new URL(req.url || '/', 'https://localhost').searchParams;
    if (!WA_VERIFY_TOKEN || query.get('hub.mode') !== 'subscribe' || query.get('hub.verify_token') !== WA_VERIFY_TOKEN) return end(403);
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
    const url = new URL(req.url || '/', 'https://localhost');
    const viaMeta = !!META_APP_SECRET && signed(raw, req.headers['x-hub-signature-256'], META_APP_SECRET);
    const viaProvider = tokenOk(req.headers['x-webhook-token'] ?? url.searchParams.get('token'), WA_WEBHOOK_TOKEN);
    if (!viaMeta && !viaProvider) return end(403);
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
