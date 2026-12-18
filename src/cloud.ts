import type { DataState } from './types';
import { emptyData } from './context/storage';
import { validateData } from './backup';

import { sign } from './device';

export type Message = { message_id: string; contact: string; outgoing: boolean; body: string; received_at: string };
export type Session = { pair: CryptoKeyPair; revision: number; data: DataState; messages: Message[] };

async function request(pair:CryptoKeyPair, operation:object) {
  const response = await fetch('/api/device', {
    method:'POST', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json'}, body:JSON.stringify(await sign(pair,operation))
  });
  if (response.status===403) throw Error('Dispositivo não autorizado ou relógio incorreto.');
  if (response.status===409) throw Error('Outra gravação ocorreu. Exporte as alterações e recarregue para conferir.');
  if (!response.ok) throw Error('Servidor indisponível. Confira a configuração da Vercel e do Supabase.');
  return response.json();
}

export async function loadSession(pair:CryptoKeyPair):Promise<Session> {
  const result = await request(pair,{action:'read'});
  return {pair,data:result.state?.data ?? emptyData(),revision:result.state?.revision ?? 0,messages:result.messages};
}

export async function save(session:Session,data:DataState,processed:string[]) {
  return await request(session.pair,{action:'save',expected:session.revision,
    snapshot:validateData(data),processed}) as number;
}
