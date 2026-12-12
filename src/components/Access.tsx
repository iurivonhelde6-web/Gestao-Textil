import { useState, type ReactNode } from 'react';
import { enabled, login, logout, type Session } from '../cloud';
import { DataProvider } from '../context/DataContext';

export function Access({children}: {children:ReactNode}) {
  const [session,setSession] = useState<Session>();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  if (!enabled) return <DataProvider>{children}</DataProvider>;
  if (session) return <DataProvider session={session} exit={() => {
    void logout(session.token);
    setSession(undefined);
  }}>{children}</DataProvider>;
  return <main className="min-h-dvh grid place-items-center bg-mover-bg p-5">
    <form className="panel w-full max-w-sm grid gap-4 p-7" onSubmit={async event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      setBusy(true);
      setError('');
      try { setSession(await login(String(fields.get('email')), String(fields.get('password')))); }
      catch (e) { setError(e instanceof Error ? e.message : 'Falha ao entrar.'); }
      finally { setBusy(false); }
    }}>
      <h1 className="text-2xl font-bold">MOVER · Acesso da equipe</h1>
      <label>E-mail<input className="w-full rounded-lg border p-2" name="email" type="email" autoComplete="username" required/></label>
      <label>Senha<input className="w-full rounded-lg border p-2" name="password" type="password" autoComplete="current-password" required/></label>
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="rounded-lg bg-mover-primary p-3 text-white">{busy ? 'Entrando…' : 'Entrar'}</button>
    </form>
  </main>;
}
