import { useEffect, useState, type ReactNode } from 'react';
import { loadSession, type Session } from '../cloud';
import { device, fingerprint } from '../device';
import { DataProvider } from '../context/DataContext';

export function Access({children}: {children:ReactNode}) {
  const [session,setSession] = useState<Session>();
  const [code,setCode] = useState('');
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true;
    async function open() {
      try {
        const pair = await device();
        if (!active) return;
        const id = await fingerprint(pair);
        if (!active) return;
        setCode(id);
        const next = await loadSession(pair);
        if (active) setSession(next);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Falha ao verificar o dispositivo.');
      }
    }
    void open();
    return () => { active = false; };
  },[]);
  if (session) return <DataProvider session={session}>{children}</DataProvider>;
  return <main className="min-h-dvh grid place-items-center bg-mover-bg p-5">
    <section className="panel w-full max-w-lg grid gap-4 p-7">
      <h1 className="text-2xl font-bold">MOVER · Acesso privado</h1>
      {!error ? <p>Verificando este navegador…</p> : <>
        <p role="alert">{error}</p>
        {code && <>
          <p>Na primeira configuração, autorize somente o código exibido no seu próprio navegador pelo SQL Editor do Supabase.</p>
          <code className="break-all rounded-lg bg-gray-100 p-3 select-all">{code}</code>
          <button className="underline" onClick={() => navigator.clipboard.writeText(code)}>Copiar código</button>
        </>}
        <button className="rounded-lg bg-mover-primary p-3 text-white" onClick={() => location.reload()}>Verificar novamente</button>
      </>}
    </section>
  </main>;
}
