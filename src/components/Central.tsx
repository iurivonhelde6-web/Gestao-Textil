import { useState } from 'react';
import { format } from 'date-fns';
import { useData } from '../context/DataContext';
import { parseSheet, released } from '../whatsapp';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const input = 'w-full rounded-lg border p-2';
const button = 'rounded-lg bg-mover-primary px-4 py-2 text-white';

export function Central() {
  const { cloud, messages, review, busy, customers, orders, importMessage, registerPix } = useData();
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const preview = parseSheet(text);
  const today = format(new Date(), 'yyyy-MM-dd');
  const pending = orders.filter(o => o.sheetKey && o.paidAmount < o.totalAmount);
  const due = pending.filter(o => o.delivery && o.delivery <= today);
  function run(form: HTMLFormElement, action: (get: (key: string) => string) => void) {
    const fields = new FormData(form);
    try {
      action(key => String(fields.get(key) || ''));
      form.reset();
      setNotice(cloud ? 'Alteração preparada. Confira o estado da sincronização.' : 'Registro salvo neste navegador.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Falha ao salvar.');
    }
  }
  return <details className="rounded-xl border bg-white p-4 text-mover-text">
    <summary className="cursor-pointer font-semibold">Central WhatsApp {cloud && `· ${messages.length} para revisar`} · {pending.length} em aberto
      {due.length > 0 && <span className="text-red-700"> · {due.length} com entrega hoje ou atrasada</span>}
    </summary>
    <p className="my-3 text-sm">{cloud ? 'Homologação com dados fictícios.' : 'Teste local com dados fictícios.'} Cole a ficha completa para criar um pedido ou apenas o cadastro. Fichas pareadas com a mensagem da equipe viram pedido sozinhas; o que ficar aqui está sem par, repetido ou ambíguo.</p>
    {messages.map(m => <details key={m.message_id} className="mb-3 rounded-lg border p-3">
      <summary className="cursor-pointer">{m.outgoing ? 'Pedido da equipe' : 'Cadastro recebido'} · {m.contact} · {new Date(m.received_at).toLocaleString('pt-BR')}{Date.now() - new Date(m.received_at).getTime() > 864e5 && ' · sem par há mais de 24h'}</summary>
      <pre className="my-3 whitespace-pre-wrap break-words font-sans">{m.body}</pre>
      <div className="flex flex-wrap gap-3">
        <button disabled={busy} className={button} onClick={() => {
          try {
            review(m,true);
            setNotice('Ficha preparada sem lançamento financeiro.');
          } catch (e) { setNotice(e instanceof Error ? e.message : 'Confira a ficha.'); }
        }}>Importar ficha</button>
        <button disabled={busy} onClick={() => {
          if (confirm('Retirar esta mensagem da fila sem criar cadastro ou pedido?')) review(m,false);
        }}>Arquivar</button>
      </div>
    </details>)}
    <form className="grid gap-3" onSubmit={e => {
      e.preventDefault();
      run(e.currentTarget, get => {
        importMessage(text, get('phone'), format(new Date(), 'yyyy-MM-dd'), get('delivery'));
        setText('');
      });
    }}>
      <textarea required className={input} rows={5} aria-label="Ficha do WhatsApp" placeholder="Cole a ficha aqui" value={text} onChange={e => setText(e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label>WhatsApp com DDD<input className={input} required type="tel" name="phone" /></label>
        <label>Data de entrega, se definida<input className={input} type="date" name="delivery" /></label>
      </div>
      {text && <p>{preview.name} · {preview.address}<br/>{preview.description} · {money.format(preview.total / 100)}</p>}
      <button className={button}>Importar sem registrar pagamento</button>
    </form>
    <p role="status" className="my-3 font-medium">{notice}</p>
    {pending.map(o => <form key={o.id} className="grid gap-2 border-t py-4" onSubmit={e => {
      e.preventDefault();
      run(e.currentTarget, get => registerPix(o.id, get('amount'), get('reference'), get('date')));
    }}>
      <strong>{customers.find(c => c.id === o.customerId)?.name} · {o.description}</strong>
      <p>Saldo {money.format(o.totalAmount - o.paidAmount)} · {released(o) ? 'Produção liberada' : 'Aguardando 50%'} · Entrega {o.delivery || 'a definir'}</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <label>Valor recebido<input required className={input} name="amount" inputMode="decimal" placeholder="510,00"/></label>
        <label>ID do Pix<input required className={input} name="reference"/></label>
        <label>Data do crédito<input required className={input} name="date" type="date" max={today} defaultValue={today}/></label>
      </div>
      <label><input type="checkbox" required /> Conferi o crédito no extrato do Nubank PJ</label>
      <button className={button}>Confirmar recebimento</button>
    </form>)}
  </details>;
}
