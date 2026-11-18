import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';

export function ResetData({ onReset }: { onReset: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const { resetData } = useData();
  const confirmed = confirmation.trim().toUpperCase() === 'ZERAR';

  return (
    <>
      <button type="button" onClick={() => {
        setConfirmation('');
        setError('');
        dialog.current?.showModal();
      }} className="flex items-center gap-2 rounded-lg border border-mover-border px-3 py-2 text-sm font-medium text-mover-secondary hover:bg-mover-surface">
        <Trash2 size={16} /> Zerar dados
      </button>
      <dialog ref={dialog} aria-labelledby="reset-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-mover-text shadow-xl backdrop:bg-mover-text/55">
        <form onSubmit={event => {
          event.preventDefault();
          if (!confirmed) return;
          try {
            resetData();
          } catch {
            setError('Não foi possível apagar os dados. Verifique se o navegador permite salvar dados neste site.');
            return;
          }
          dialog.current?.close();
          onReset();
        }}>
          <h2 id="reset-title" className="text-lg font-semibold">Zerar todos os dados?</h2>
          <p className="mt-2 text-sm text-mover-secondary">
            Clientes, pedidos, pagamentos, despesas e entregas deste navegador serão apagados permanentemente.
          </p>
          <label className="mt-4 block text-sm font-medium" htmlFor="reset-confirmation">Digite ZERAR para confirmar</label>
          <input id="reset-confirmation" autoFocus autoComplete="off" value={confirmation} onChange={event => setConfirmation(event.target.value)} className="mt-2 w-full rounded-lg border border-mover-border px-3 py-2" />
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg border border-mover-border px-4 py-2 text-sm font-medium">Cancelar</button>
            <button type="submit" disabled={!confirmed} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-red-800 disabled:opacity-40">Apagar dados</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
