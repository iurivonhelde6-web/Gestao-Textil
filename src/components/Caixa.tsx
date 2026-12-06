import { initialPayment, paymentLabels, type PaymentMode } from '../payment';
import { useState } from 'react';
import { useData } from '../context/DataContext';
import { Pencil, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ExpenseCategory } from '../types';

export function Caixa({ initialTab = 'saidas' }: { initialTab?: 'saidas' | 'entradas' }) {
  const { expenses, orders, addExpense, addOrder, updateExpense, updateOrder, customers } = useData();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [editingId, setEditingId] = useState<string | null>(null);
  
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

  const startEditingExpense = (expense: typeof expenses[number]) => {
    setActiveTab('saidas');
    setEditingId(expense.id);
    setExpenseForm({ description: expense.description, category: expense.category, amount: String(expense.amount), date: expense.date });
  };

  const startEditingOrder = (order: typeof orders[number]) => {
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
              Histórico de {activeTab === 'saidas' ? 'Saídas' : 'Entradas (Sinal e Quitações)'}
            </div>
            <div className="overflow-x-auto px-4">
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead className="border-b border-mover-bg text-mover-text-muted font-normal">
                  <tr>
                    <th className="py-3 font-normal">Data</th>
                    <th className="py-3 font-normal">Descrição</th>
                    {activeTab === 'entradas' && <th className="py-3 font-normal">Situação</th>}
                    <th className="py-3 font-normal text-right">Valor Gasto/Recebido</th>
                    <th className="py-3 font-normal text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mover-bg">
                  {activeTab === 'saidas' ? (
                    expenses.length === 0 ? (
                      <tr><td colSpan={4} className="px-6 py-8 text-center text-mover-text-light">Nenhuma saída registrada.</td></tr>
                    ) : (
                      expenses.map(e => (
                        <tr key={e.id} className="hover:bg-mover-bg/50">
                          <td className="py-3 text-mover-secondary">{format(parseISO(e.date), 'dd/MM/yyyy')}</td>
                          <td className="py-3">
                            <span className="block font-medium text-mover-text">{e.description}</span>
                            <span className="text-[10px] text-mover-text-muted uppercase tracking-wider">{e.category}</span>
                          </td>
                          <td className="py-3 text-right font-medium text-[#BC8F8F]">
                            - R$ {e.amount.toFixed(2)}
                          </td>
                          <td className="py-3 text-right"><button type="button" onClick={() => startEditingExpense(e)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-mover-primary hover:bg-mover-bg" aria-label={`Editar saída ${e.description}`}><Pencil size={13} /> Editar</button></td>
                        </tr>
                      ))
                    )
                  ) : (
                    orders.length === 0 ? (
                      <tr><td colSpan={5} className="px-6 py-8 text-center text-mover-text-light">Nenhuma entrada registrada.</td></tr>
                    ) : (
                      orders.map(o => (
                        <tr key={o.id} className="hover:bg-mover-bg/50">
                          <td className="py-3 text-mover-secondary">{format(parseISO(o.date), 'dd/MM/yyyy')}</td>
                          <td className="py-3">
                            <span className="block font-medium text-mover-text">{o.description}</span>
                            <span className="text-[10px] text-mover-text-muted uppercase tracking-wider">Total: R$ {o.totalAmount.toFixed(2)}</span>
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
                          <td className="py-3 text-right"><button type="button" onClick={() => startEditingOrder(o)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-mover-primary hover:bg-mover-bg" aria-label={`Editar entrada ${o.description}`}><Pencil size={13} /> Editar</button></td>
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
    </div>
  );
}
