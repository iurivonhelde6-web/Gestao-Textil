// GERADO por scripts/bundle-api.mjs a partir de server/whatsapp.ts. Não edite.

// server/whatsapp.ts
import { createHmac, timingSafeEqual } from "node:crypto";

// src/whatsapp.ts
function cents(value) {
  const raw = value.trim().replace(/^R\$\s*/i, "");
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{2})?$/.test(raw)) return 0;
  const [whole, fraction = "00"] = raw.replaceAll(".", "").split(",");
  const amount = Number(whole + fraction);
  return Number.isSafeInteger(amount) ? amount : 0;
}
function parseSheet(text) {
  const lines = text.replace(/[\u200e\u200f*•]/g, "").split(/\r?\n/).map((s) => s.trim());
  function field(label) {
    const line = lines.find((s) => label.test(s));
    return line?.slice(line.indexOf(":") + 1).trim() || "";
  }
  const name = field(/^nome completo\s*:/i);
  const address = [/^endere[cç]o\s*:/i, /^bairro\s*:/i, /^cidade\s*:/i, /^uf[^:]*:/i, /^cep\s*:/i].map(field).filter(Boolean).join(", ");
  const model = field(/^modelo\s*:/i);
  const hasValue = (s) => s.slice(s.indexOf(":") + 1).trim() !== "";
  const details = lines.filter((s) => /^(?:vestido|saruel|cor|tamanhos|infantil|infanto|adulto)\s*[^:]*:|^(?:\d+\s*anos?|[PMGEXU]+)\s*[-–:]\s*\d+$/i.test(s) && hasValue(s));
  const deadline = lines.find((s) => /^confec[çc][ãa]o/i.test(s));
  const shipping = lines.find((s) => /^envio\s*:/i.test(s));
  const urgent = lines.some((s) => /^(?:mega\s+)?urgente\b/i.test(s)) ? "URGENTE" : "";
  const sizeToken = /^(?:\d{1,2}\s*anos?|[PMG]{1,2}|E?XG|EG|EXG|PLUS|U)$/i;
  const people = [];
  let inSizes = false;
  for (const s of lines) {
    if (/^(?:tamanhos?|medidas?)\s*:/i.test(s)) {
      inSizes = true;
      continue;
    }
    if (!s) {
      inSizes = false;
      continue;
    }
    const m = inSizes && s.match(/^([^:]{1,40}?)\s*:\s*(.+)$/);
    if (m && sizeToken.test(m[2].trim())) people.push(m[1].trim() + " " + m[2].trim());
  }
  const sizes = people.length ? "Tamanhos: " + people.join(", ") : "";
  const totals = lines.filter((s) => /^(?:valor\s+)?total\b/i.test(s) && !/\b(?:pe[çc]as?|itens?|qtd|quantidade|unidades?)\b/i.test(s.split(/\d/)[0]));
  const amounts = totals.map((s) => cents((s.replace(/^(?:valor\s+)?total\b[^\d]*/i, "").match(/^\d[\d.,]*/)?.[0] ?? "").replace(/[.,]+$/, "").replace(/^(\d+)\.(\d{2})$/, "$1,$2")));
  const distinct = [...new Set(amounts)];
  const total = amounts.length && amounts.every(Boolean) && distinct.length === 1 ? distinct[0] : 0;
  const description = [model, ...details, sizes, urgent, deadline, shipping].filter(Boolean).map((s) => s.replace(/\s+/g, " ")).join(" \xB7 ");
  return { name, address, model, description, total };
}

// src/waClassify.ts
var waPhone = (s) => s.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
function classify(body, outgoing) {
  const { name, address, model, description, total } = parseSheet(body);
  const parsed = { name, address, model, description, total };
  if (outgoing) return { kind: model && total > 0 ? "pedido" : "revisar", parsed };
  return { kind: name && address && !model && !total ? "ficha" : "revisar", parsed };
}

// server/whatsapp.ts
var config = { api: { bodyParser: false } };
function signed(body, header, secret) {
  if (typeof header !== "string" || !/^sha256=[a-f0-9]{64}$/.test(header)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(body).digest(), Buffer.from(header.slice(7), "hex"));
}
function extract(payload, phoneId) {
  const rows = [];
  for (const entry of payload.entry || []) for (const { field, value } of entry.changes) {
    if (value.metadata?.phone_number_id !== phoneId) continue;
    const outgoing = field === "smb_message_echoes";
    const list = outgoing ? value.message_echoes : field === "messages" ? value.messages : [];
    for (const m of list || []) {
      const contact = outgoing ? m.to : m.from;
      if (!contact || !m.id) continue;
      const body = m.type === "text" ? m.text?.body : void 0;
      const media = outgoing ? void 0 : m.type === "image" ? m.image?.id : m.document?.mime_type === "application/pdf" ? m.document.id : void 0;
      const relevant = outgoing ? /modelo\s*:/i : /nome completo\s*:/i;
      if (!media && (!body || !relevant.test(body))) continue;
      const read = body && !media ? classify(body, outgoing) : null;
      rows.push({
        message_id: m.id,
        contact,
        outgoing,
        body: body || null,
        media_id: media || null,
        phone: waPhone(contact),
        kind: read?.kind ?? null,
        parsed: read?.parsed ?? null
      });
    }
  }
  return rows;
}
var rest = (env, path, init = {}, f = fetch) => f(env.SUPABASE_URL + "/rest/v1/" + path, {
  redirect: "error",
  signal: AbortSignal.timeout(1e4),
  ...init,
  headers: {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
    "Content-Type": "application/json",
    ...init.headers
  }
});
async function matchOrders(phones, env, f = fetch) {
  const results = {};
  for (const phone of new Set(phones)) {
    const r = await rest(env, "rpc/mover_wa_match", { method: "POST", body: JSON.stringify({ p_phone: phone }) }, f);
    if (!r.ok) throw Error("match");
    results[phone] = (await r.json()).status;
  }
  return results;
}
async function sendConfirmations(env, f = fetch) {
  if (!env.WA_ACCESS_TOKEN) return 0;
  const list = await rest(env, "whatsapp_outbox?sent_at=is.null&select=order_id,contact,body&order=created_at&limit=20", {}, f);
  if (!list.ok) return 0;
  let sent = 0;
  for (const row of await list.json()) {
    const key = "whatsapp_outbox?sent_at=is.null&order_id=eq." + encodeURIComponent(row.order_id);
    const claim = await rest(env, key, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ sent_at: (/* @__PURE__ */ new Date()).toISOString() })
    }, f);
    if (!claim.ok || !(await claim.json()).length) continue;
    let ok = false;
    try {
      const r = await f("https://graph.facebook.com/v21.0/" + env.WA_PHONE_ID + "/messages", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(1e4),
        headers: { Authorization: "Bearer " + env.WA_ACCESS_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to: row.contact, type: "text", text: { body: row.body } })
      });
      ok = r.ok;
    } catch {
      ok = false;
    }
    if (ok) sent++;
    else await rest(env, "whatsapp_outbox?order_id=eq." + encodeURIComponent(row.order_id), {
      method: "PATCH",
      body: JSON.stringify({ sent_at: null })
    }, f).catch(() => {
    });
  }
  return sent;
}
async function handler(req, res) {
  const { WA_VERIFY_TOKEN, WA_PHONE_ID, META_APP_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const end = (code, value = "") => {
    res.statusCode = code;
    res.end(value);
  };
  if (!WA_VERIFY_TOKEN || !WA_PHONE_ID || !META_APP_SECRET || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return end(503);
  if (req.method === "GET") {
    const query = new URL(req.url || "/", "https://localhost").searchParams;
    if (query.get("hub.mode") !== "subscribe" || query.get("hub.verify_token") !== WA_VERIFY_TOKEN) return end(403);
    res.setHeader("Content-Type", "text/plain");
    return end(200, query.get("hub.challenge") || "");
  }
  if (req.method !== "POST") return end(405);
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 2e6) return end(413);
      chunks.push(Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks);
    if (!signed(raw, req.headers["x-hub-signature-256"], META_APP_SECRET)) return end(403);
    const rows = extract(JSON.parse(raw.toString()), WA_PHONE_ID);
    if (!rows.length) {
      if (process.env.WA_AUTO_ORDERS === "1") await sendConfirmations(process.env).catch(() => 0);
      return end(200);
    }
    const result = await fetch(SUPABASE_URL + "/rest/v1/whatsapp_inbox", {
      method: "POST",
      redirect: "error",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates,return=minimal"
      },
      body: JSON.stringify(rows)
    });
    if (!result.ok) return end(503);
    if (process.env.WA_AUTO_ORDERS === "1") {
      await matchOrders(rows.filter((r) => r.kind).map((r) => r.phone), process.env);
      await sendConfirmations(process.env).catch(() => 0);
    }
    return end(200);
  } catch {
    return end(503);
  }
}
export {
  config,
  handler as default,
  extract,
  matchOrders,
  sendConfirmations,
  signed
};
