import { readData } from '../context/storage';
import { useState } from 'react';
import { download, readBackup } from '../backup';
import { useData } from '../context/DataContext';

export function SyncBar() {
  const { cloud, dirty, failure, busy, revision, migrate, sync, customers, orders, expenses } = useData();
  const [error,setError] = useState('');
  return <div className="flex flex-wrap items-center gap-3 border-b bg-white px-5 py-2 text-sm">
    <span role="status">{!cloud ? 'Neste navegador' : busy ? 'Sincronizando…' : dirty ? 'Alterações sem confirmação' : 'Supabase · versão ' + revision}</span>
    <button className="underline" onClick={() => download({customers,orders,expenses})}>Baixar backup</button>
    {cloud && <>
      {!revision && <button className="underline" onClick={() => download(readData(window.localStorage))}>Exportar dados antigos deste navegador</button>}
      {!revision && !dirty && !busy && <label className="cursor-pointer underline">Importar backup
        <input type="file" className="sr-only" accept=".json" onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          try {
            const data = readBackup(await file.text());
            if (confirm('Importar ' + data.customers.length + ' clientes, ' + data.orders.length + ' pedidos e ' + data.expenses.length + ' despesas para a base compartilhada?')) migrate(data);
            setError('');
          } catch { setError('Backup incompatível ou inválido. Confira os registros antes de importar.'); }
        }}/>
      </label>}
      <button className="underline" disabled={busy} onClick={() => void sync()}>{dirty ? 'Salvar' : 'Atualizar dados e mensagens'}</button>
    </>}
    {(error || failure) && <p className="w-full text-red-700" role="alert">{failure || error}</p>}
  </div>;
}
