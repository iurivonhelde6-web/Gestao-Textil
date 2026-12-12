import { Central } from "./Central";
import { initialPayment, paymentLabels, type PaymentMode } from '../payment';
import { useState } from 'react';
import { useData } from '../context/DataContext';
import { FileText, Pencil, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ExpenseCategory } from '../types';

type MovementSelection = { type: 'saida' | 'entrada'; id: string };

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const categoryLabels: Record<ExpenseCategory, string> = {
  tecido: 'Compra de tecidos',
  costura: 'Materiais de costura',
  frete: 'Frete e logística',
  outros: 'Despesas diversas'
};

export function Caixa({ initialTab = 'saidas' }: { initialTab?: 'saidas' | 'entradas' }) {
  const { expenses, orders, addExpense, addOrder, updateExpense, updateOrder, customers } = useData();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedMovement, setSelectedMovement] = useState<MovementSelection | null>(null);
  
  // Saída form
  const [expenseForm, setExpenseForm] = useState({
    description: '',
    category: 'tecido' as ExpenseCategory,
    amount: '',
    date: format(new Date(), 'yyyy-MM-dd')
  });

  // Entrada form
  const [orderForm, setOrderForm] = useState({
    customerId: '',
    description: '',
    totalAmount: '',
    paymentMode: 'sinal' as PaymentMode,
    date: format(new Date(), 'yyyy-MM-dd')
  });

  const [receivedAmount, setReceivedAmount] = useState('');
  const selectedExpense = selectedMovement?.type === 'saida'
    ? expenses.find(expense => expense.id === selectedMovement.id)
    : undefined;
  const selectedOrder = selectedMovement?.type === 'entrada'
    ? orders.find(order => order.id === selectedMovement.id)
    : undefined;

  const startEditingExpense = (expense: typeof expenses[number]) => {
    setSelectedMovement(null);
    setActiveTab('saidas');
    setEditingId(expense.id);
    setExpenseForm({ description: expense.description, category: expense.category, amount: String(expense.amount), date: expense.date });
  };

  const startEditingOrder = (order: typeof orders[number]) => {
    setSelectedMovement(null);
    setActiveTab('entradas');
    setEditingId(order.id);
    setOrderForm({ customerId: order.customerId, description: order.description, totalAmount: String(order.totalAmount), paymentMode: 'sinal', date: order.date });
    setReceivedAmount(String(order.paidAmount));
  };

  const cancelEditing = () => {
    setEditingId(null);
    setExpenseForm({ description: '', category: 'tecido', amount: '', date: format(new Date(), 'yyyy-MM-dd') });
    setOrderForm({ customerId: '', description: '', totalAmount: '', paymentMode: 'sinal', date: format(new Date(), 'yyyy-MM-dd') });
    setReceivedAmount('');
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...expenseForm,
      amount: parseFloat(expenseForm.amount)
    };
    if (editingId) updateExpense(editingId, data);
    else addExpense(data);
    cancelEditing();
  };

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalAmount = parseFloat(orderForm.totalAmount);
    if (editingId) {
      const currentOrder = orders.find(order => order.id === editingId);
      const customerChanged = currentOrder && currentOrder.customerId !== orderForm.customerId;
      updateOrder(editingId, {
        customerId: orderForm.customerId,
        description: orderForm.description,
        totalAmount,
        paidAmount: Number(receivedAmount),
        date: orderForm.date,
        ...(customerChanged ? { destination: customers.find(customer => customer.id === orderForm.customerId)?.address || '' } : {})
      });
    } else {
      addOrder({
        customerId: orderForm.customerId,
        description: orderForm.description,
        totalAmount,
        paidAmount: initialPayment(totalAmount, orderForm.paymentMode),
        status: 'corte',
        destination: customers.find(c => c.id === orderForm.customerId)?.address || '',
        freightCost: 0,
        freightModality: 'nao_definida',
        date: orderForm.date
      });
    }
    cancelEditing();
  };

  return (
    <div className="space-y-6">
      <Central />
      <div className="flex space-x-1 border-b border-mover-border pb-px">
        <button
          onClick={() => { if (activeTab !== 'saidas') cancelEditing(); setActiveTab('saidas'); }}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'saidas' 
              ? 'border-mover-primary text-mover-primary' 
              : 'border-transparent text-mover-text-light hover:text-mover-text hover:border-mover-border'
          }`}
        >
          Saídas (Despesas)
        </button>
        <button
          onClick={() => { if (activeTab !== 'entradas') cancelEditing(); setActiveTab('entradas'); }}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'entradas' 
              ? 'border-mover-primary text-mover-primary' 
              : 'border-transparent text-mover-text-light hover:text-mover-text hover:border-mover-border'
          }`}
        >
          Entradas (Pedidos)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Formulário */}
        <div className="lg:col-span-1">
          <div className="glass-card p-6 rounded-2xl">
            <h3 className="text-lg font-medium text-mover-text mb-4">
              {editingId ? 'Editar' : 'Registrar Nova'} {activeTab === 'saidas' ? 'Despesa' : 'Entrada'}
            </h3>
            {editingId && <button type="button" onClick={cancelEditing} className="mb-4 inline-flex items-center gap-1 text-xs text-mover-text-light hover:text-mover-text"><X size={14} /> Cancelar edição</button>}
            
            {activeTab === 'saidas' ? (
              <form onSubmit={handleExpenseSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Data</label>
                  <input type="date" required value={expenseForm.date} onChange={e => setExpenseForm({...expenseForm, date: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Categoria</label>
                  <select required value={expenseForm.category} onChange={e => setExpenseForm({...expenseForm, category: e.target.value as ExpenseCategory})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary bg-white">
                    <option value="tecido">Compra de Tecidos</option>
                    <option value="costura">Materiais de Costura</option>
                    <option value="frete">Frete/Logística</option>
                    <option value="outros">Despesas Adversas</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Descrição</label>
                  <input type="text" required value={expenseForm.description} onChange={e => setExpenseForm({...expenseForm, description: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Valor (R$)</label>
                  <input type="number" step="0.01" min="0" required value={expenseForm.amount} onChange={e => setExpenseForm({...expenseForm, amount: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>
                <button type="submit" className="w-full bg-mover-primary text-white py-2 rounded-md font-medium hover:bg-mover-primary-hover transition-colors">
                  {editingId ? 'Salvar alterações' : 'Salvar Despesa'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleOrderSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Data do Pedido</label>
                  <input type="date" required value={orderForm.date} onChange={e => setOrderForm({...orderForm, date: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Cliente</label>
                  <select required value={orderForm.customerId} onChange={e => setOrderForm({...orderForm, customerId: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary bg-white">
                    <option value="" disabled>Selecione um cliente...</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Descrição / Itens</label>
                  <input type="text" required value={orderForm.description} onChange={e => setOrderForm({...orderForm, description: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Valor Total (R$)</label>
                  <input type="number" step="0.01" min="0" required value={orderForm.totalAmount} onChange={e => setOrderForm({...orderForm, totalAmount: e.target.value})} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary text-lg font-bold" />
                </div>
                {editingId && <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Valor recebido (R$)</label>
                  <input type="number" step="0.01" min="0" max={orderForm.totalAmount || undefined} required value={receivedAmount} onChange={e => setReceivedAmount(e.target.value)} className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" />
                </div>}
                {!editingId && <div>
                  <label htmlFor="payment-mode" className="block text-sm font-medium text-mover-text mb-1">Recebimento</label>
                  <select id="payment-mode" value={orderForm.paymentMode} onChange={e => setOrderForm({...orderForm, paymentMode: e.target.value as PaymentMode})} className="w-full border border-mover-border rounded-md px-3 py-2 bg-white">
                    <option value="sinal">{paymentLabels.sinal}</option>
                    <option value="integral">{paymentLabels.integral}</option>
                  </select>
                  {orderForm.totalAmount && (
                    <p className="mt-1 text-xs text-mover-text-light">
                      Valor recebido agora: {initialPayment(Number(orderForm.totalAmount), orderForm.paymentMode).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </p>
                  )}
                </div>}
                <button type="submit" disabled={customers.length === 0} className="w-full bg-mover-primary text-white py-2 rounded-md font-medium hover:bg-mover-primary-hover transition-colors disabled:opacity-50">
                  {editingId ? 'Salvar alterações' : 'Registrar pedido'}
                </button>
                {customers.length === 0 && (
                  <p className="text-xs text-red-500 text-center">Cadastre um cliente primeiro.</p>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Histórico */}
        <div className="lg:col-span-2">
           <div className="panel overflow-hidden h-full">
            <div className="p-4 border-b border-mover-border bg-mover-surface font-medium text-mover-text">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>Histórico de {activeTab === 'saidas' ? 'Saídas' : 'Entradas (Sinal e Quitações)'}</span>
                <span className="text-xs font-normal text-mover-text-light">Selecione um lançamento para abrir o comprovante</span>
              </div>
            </div>
            <div className="overflow-x-auto px-4">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="border-b border-mover-bg text-mover-text-muted font-normal">
                  <tr>
                    <th className="py-3 font-normal">Data</th>
                    <th className="py-3 font-normal">Descrição</th>
                    {activeTab === 'entradas' && <th className="py-3 font-normal">Situação</th>}
                    <th className="py-3 font-normal text-right">Valor Gasto/Recebido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mover-bg">
                  {activeTab === 'saidas' ? (
                    expenses.length === 0 ? (
                      <tr><td colSpan={3} className="px-6 py-8 text-center text-mover-text-light">Nenhuma saída registrada.</td></tr>
                    ) : (
                      expenses.map(e => (
                        <tr key={e.id} className="hover:bg-mover-bg/50">
                          <td className="py-3 text-mover-secondary">{format(parseISO(e.date), 'dd/MM/yyyy')}</td>
                          <td className="py-3">
                            <button type="button" onClick={() => setSelectedMovement({ type: 'saida', id: e.id })} className="cash-entry-trigger" aria-label={`Ver comprovante da saída ${e.description}`}>
                            <span className="block font-medium text-mover-text">{e.description}</span>
                            <span className="text-[10px] text-mover-text-muted uppercase tracking-wider">{categoryLabels[e.category]}</span>
                            </button>
                          </td>
                          <td className="py-3 text-right font-medium text-[#BC8F8F]">
                            - R$ {e.amount.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )
                  ) : (
                    orders.length === 0 ? (
                      <tr><td colSpan={4} className="px-6 py-8 text-center text-mover-text-light">Nenhuma entrada registrada.</td></tr>
                    ) : (
                      orders.map(o => (
                        <tr key={o.id} className="hover:bg-mover-bg/50">
                          <td className="py-3 text-mover-secondary">{format(parseISO(o.date), 'dd/MM/yyyy')}</td>
                          <td className="py-3">
                            <button type="button" onClick={() => setSelectedMovement({ type: 'entrada', id: o.id })} className="cash-entry-trigger" aria-label={`Ver comprovante da entrada ${o.description}`}>
                            <span className="block font-medium text-mover-text">{o.description}</span>
                            <span className="text-[10px] text-mover-text-muted uppercase tracking-wider">Total: R$ {o.totalAmount.toFixed(2)}</span>
                            </button>
                          </td>
                          <td className="py-3">
                            {o.paidAmount >= o.totalAmount ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-medium bg-[#EFEBE9] text-[#8D6E63]">
                                Quitado 100%
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[9px] uppercase tracking-wider font-medium bg-[#F5F1EE] text-[#5D4037]">
                                {o.paidAmount > 0 ? 'Parcial' : 'Pendente'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right font-medium text-[#8D6E63]">
                            + R$ {o.paidAmount.toFixed(2)}
                          </td>
                        </tr>
                      ))
                    )
                  )}
                </tbody>
              </table>
            </div>
           </div>
        </div>
      </div>

      {(selectedExpense || selectedOrder) && (
        <div
          className="cash-receipt-backdrop fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4"
          role="presentation"
          onClick={() => setSelectedMovement(null)}
          onKeyDown={event => { if (event.key === 'Escape') setSelectedMovement(null); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cash-receipt-title"
            className="cash-receipt w-full max-w-xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-mover-surface text-mover-primary">
                  <FileText size={19} />
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-[.18em] text-mover-text-muted">
                  Comprovante de {selectedExpense ? 'saída' : 'entrada'}
                </p>
                <h2 id="cash-receipt-title" className="mt-1 text-2xl font-semibold text-mover-text">
                  {selectedExpense?.description || selectedOrder?.description}
                </h2>
              </div>
              <button type="button" autoFocus onClick={() => setSelectedMovement(null)} aria-label="Fechar comprovante" className="rounded-full p-2 text-mover-text-light hover:bg-mover-surface hover:text-mover-text">
                <X size={18} />
              </button>
            </div>

            <div className="cash-receipt-divider my-6" />

            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-mover-text-light">Data</dt>
                <dd className="font-medium text-mover-text">
                  {format(parseISO((selectedExpense || selectedOrder)!.date), 'dd/MM/yyyy')}
                </dd>
              </div>
              {selectedExpense ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Categoria</dt>
                    <dd className="text-right font-medium text-mover-text">{categoryLabels[selectedExpense.category]}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Descrição</dt>
                    <dd className="max-w-[65%] text-right font-medium text-mover-text">{selectedExpense.description}</dd>
                  </div>
                </>
              ) : selectedOrder ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Cliente</dt>
                    <dd className="text-right font-medium text-mover-text">
                      {customers.find(customer => customer.id === selectedOrder.customerId)?.name || 'Cliente não encontrado'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Situação</dt>
                    <dd className="text-right font-medium text-mover-text">
                      {selectedOrder.paidAmount >= selectedOrder.totalAmount
                        ? 'Quitado'
                        : selectedOrder.paidAmount > 0 ? 'Parcialmente pago' : 'Pendente'}
                    </dd>
                  </div>
                  <div className="cash-receipt-divider border-dashed" />
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Valor total</dt>
                    <dd className="font-medium text-mover-text">{currency.format(selectedOrder.totalAmount)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Valor recebido</dt>
                    <dd className="font-medium text-mover-primary">{currency.format(selectedOrder.paidAmount)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-mover-text-light">Saldo pendente</dt>
                    <dd className="font-medium text-mover-text">{currency.format(Math.max(0, selectedOrder.totalAmount - selectedOrder.paidAmount))}</dd>
                  </div>
                </>
              ) : null}
            </dl>

            <div className="cash-receipt-total mt-6 flex items-end justify-between gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-mover-secondary">
                {selectedExpense ? 'Total da saída' : 'Recebido até agora'}
              </span>
              <strong className={`text-3xl tabular-nums ${selectedExpense ? 'text-[#BC8F8F]' : 'text-mover-primary'}`}>
                {currency.format(selectedExpense?.amount ?? selectedOrder?.paidAmount ?? 0)}
              </strong>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              {selectedExpense && <button type="button" onClick={() => startEditingExpense(selectedExpense)} className="inline-flex items-center gap-2 rounded-lg bg-mover-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mover-primary-hover"><Pencil size={15} /> Editar saída</button>}
              {selectedOrder && !selectedOrder.sheetKey && <button type="button" onClick={() => startEditingOrder(selectedOrder)} className="inline-flex items-center gap-2 rounded-lg bg-mover-primary px-4 py-2 text-sm font-semibold text-white hover:bg-mover-primary-hover"><Pencil size={15} /> Editar entrada</button>}
            </div>
            <p className="mt-5 text-center text-[10px] uppercase tracking-[.16em] text-mover-text-muted">
              Registro · {selectedMovement?.id.slice(-6).toUpperCase()}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

