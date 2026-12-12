import type { DataState } from './types';
import { emptyData } from './context/storage';
import { validateData } from './backup';

const env = (import.meta as ImportMeta & { env: Record<string,string> }).env;
const url = env.VITE_SUPABASE_URL?.replace(/\/$/, '');
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const enabled = Boolean(url || key || env.VITE_MOVER_CLOUD === 'true');

export type Message = { message_id: string; contact: string; outgoing: boolean; body: string; received_at: string };
export type Session = { token: string; revision: number; data: DataState; messages: Message[] };

async function request(path: string, token: string, body: object) {
  if (!url?.startsWith('https://') || !key?.startsWith('sb_publishable_'))
    throw Error('Configure a URL e a chave pública do Supabase.');
  const response = await fetch(url + path, {
    method:'POST', redirect:'error', cache:'no-store', signal: AbortSignal.timeout(15000),
    headers: { apikey:key, 'Content-Type':'application/json', ...(token ? { Authorization:'Bearer ' + token } : {}) },
    body:JSON.stringify(body)
  });
  if (!response.ok) {
    if (path.includes('token')) throw Error('Verifique seu e-mail e sua senha.');
    if ([401,403].includes(response.status)) throw Error('Acesso negado ou sessão expirada. Entre novamente.');
    if ((await response.text()).includes('_conflict')) throw Error('Outra gravação ocorreu. Exporte as alterações e recarregue para conferir.');
    throw Error('O servidor não confirmou a operação.');
  }
  return response.status === 204 ? null : response.json();
}

export async function loadSession(token: string): Promise<Session> {
  const result = await request('/rest/v1/rpc/mover_read', token, {});
  return { token, data: result.state?.data ?? emptyData(), revision: result.state?.revision ?? 0,
    messages:result.messages };
}

export async function login(email:string, password:string) {
  const auth = await request('/auth/v1/token?grant_type=password', '', {email,password});
  return loadSession(auth.access_token);
}

export async function save(session:Session, data:DataState, processed:string[]) {
  return await request('/rest/v1/rpc/mover_save', session.token, {
    expected:session.revision, snapshot:validateData(data), processed
  }) as number;
}

export async function logout(token:string) {
  await request('/auth/v1/logout?scope=local', token, {}).catch(() => undefined);
}
