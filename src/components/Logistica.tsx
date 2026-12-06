import { useState } from 'react';
import { useData } from '../context/DataContext';
import { Truck, MapPin, CheckCircle, Clock } from 'lucide-react';
import { DeliveryModality, Order } from '../types';
import { format } from 'date-fns';

export function Logistica() {
  const { orders, expenses, customers, setOrderDelivery, updateOrderStatus, addExpense, updateExpense, deleteExpense } = useData();
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Consideramo logística apenas os pedidos já produzidos ("pronto") e os já entregues ("entregue")
  const logisticsOrders = orders.filter(o => o.status === 'pronto' || o.status === 'entregue');

  const pendingDeliveries = logisticsOrders.filter(o => o.status === 'pronto');
  const finishedDeliveries = logisticsOrders.filter(o => o.status === 'entregue');

  const [deliveryForm, setDeliveryForm] = useState({
    modality: 'moto' as DeliveryModality,
    cost: '',
    destination: ''
  });

  const handleSelectOrder = (order: Order) => {
    setSelectedOrder(order);
    const savedModality = order.freightModality as string;
    const modality: DeliveryModality = savedModality === 'super_frete' || savedModality === 'superfrete'
      ? 'super_frete'
      : 'moto';
    setDeliveryForm({
      modality,
      cost: order.freightCost.toString(),
      destination: order.destination || customers.find(c => c.id === order.customerId)?.address || ''
    });
  };

  const handleSaveFreightInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    
    const costNum = parseFloat(deliveryForm.cost) || 0;
    const expenseMarker = ` - Pedido: ${selectedOrder.description}`;
    const linkedExpenses = expenses.filter(expense => expense.category === 'frete' && expense.orderId === selectedOrder.id);
    const legacyExpense = expenses.find(expense =>
      expense.category === 'frete' && !expense.orderId &&
      expense.description.startsWith('Frete (') && expense.description.endsWith(expenseMarker)
    );
    const existingExpense = linkedExpenses[0] ?? legacyExpense;

    setOrderDelivery(selectedOrder.id, deliveryForm.modality, costNum, deliveryForm.destination);
    
    // Keep one linked expense per order and update it when the freight details change.
    if (costNum > 0) {
      const expenseData = {
        description: `Frete (${deliveryForm.modality}) - Pedido: ${selectedOrder.description}`,
        category: 'frete',
        amount: costNum,
        date: format(new Date(), 'yyyy-MM-dd'),
        orderId: selectedOrder.id
      } as const;
      if (existingExpense) updateExpense(existingExpense.id, expenseData);
      else addExpense(expenseData);
      linkedExpenses.slice(1).forEach(expense => deleteExpense(expense.id));
    } else {
      linkedExpenses.forEach(expense => deleteExpense(expense.id));
    }

    // Trigger update object for ui immediately
    setSelectedOrder({...selectedOrder, freightModality: deliveryForm.modality, freightCost: costNum, destination: deliveryForm.destination });
  };

  const handleCompleteDelivery = (id: string) => {
    updateOrderStatus(id, 'entregue');
    setSelectedOrder(null);
  };

  return (
    <div className="space-y-6">
      <div className="panel flex justify-between items-center p-4">
        <div>
          <h2 className="text-xl font-semibold text-mover-text">Frete & Entrega</h2>
          <p className="text-sm text-mover-text-light mt-1">
            Gerencie os pedidos prontos para envio. Ao finalizar a entrega, o saldo pendente do pedido é computado no caixa.
          </p>
        </div>
        <div className="text-right">
          <span className="block text-2xl font-bold tracking-tight text-mover-text">{pendingDeliveries.length}</span>
          <span className="text-sm text-mover-text-light">Aguardando Envio</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Order List */}
        <div className="lg:col-span-1 space-y-4">
          <h3 className="font-medium text-mover-text flex items-center gap-2">
            <Clock size={18} /> Pendentes para Envio
          </h3>
          {pendingDeliveries.length === 0 ? (
            <div className="p-8 text-center text-sm text-mover-text-light border border-dashed rounded-lg">
              Nenhum pedido finalizado na produção ainda.
            </div>
          ) : (
            pendingDeliveries.map(order => (
              <button
                type="button"
                key={order.id} 
                onClick={() => handleSelectOrder(order)}
                className={`glass-card interactive-surface w-full text-left p-4 rounded-2xl cursor-pointer transition-shadow ${
                  selectedOrder?.id === order.id ? 'border-mover-primary ring-1 ring-mover-primary/20' : 'hover:shadow-md'
                }`}
              >
                <div className="flex justify-between items-start">
                  <h4 className="font-medium text-mover-text">{order.description}</h4>
                </div>
                <p className="text-sm text-mover-text-light mt-1 line-clamp-1">
                  <MapPin size={14} className="inline mr-1" />
                  {order.destination || customers.find(c => c.id === order.customerId)?.address || 'Sem destino'}
                </p>
              </button>
            ))
          )}

          {finishedDeliveries.length > 0 && (
            <div className="mt-8">
              <h3 className="font-medium text-mover-text flex items-center gap-2 mb-4">
                <CheckCircle size={18} className="text-green-600" /> Histórico (Entregues)
              </h3>
              <div className="space-y-3 opacity-60">
                {finishedDeliveries.map(order => (
                  <div key={order.id} className="p-3 bg-mover-bg border rounded-lg text-sm">
                    <strong>{order.description}</strong> - {order.freightModality}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action Panel */}
        <div className="lg:col-span-2">
          {selectedOrder ? (
            <div className="panel p-6">
              <div className="border-b border-mover-border pb-4 mb-4">
                <h3 className="text-lg font-semibold text-mover-text">Planejar Entrega</h3>
                <p className="text-mover-text-light text-sm">Pedido: {selectedOrder.description}</p>
              </div>

              <form onSubmit={handleSaveFreightInfo} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-mover-text mb-1">Destino</label>
                  <textarea 
                    required
                    value={deliveryForm.destination}
                    onChange={e => setDeliveryForm({...deliveryForm, destination: e.target.value})}
                    className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary resize-none h-20"
                  />
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-mover-text mb-1">Modalidade</label>
                    <select 
                      value={deliveryForm.modality}
                      onChange={e => setDeliveryForm({...deliveryForm, modality: e.target.value as DeliveryModality})}
                      className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary bg-white"
                    >
                      <option value="moto">Moto Entrega (99, Uber)</option>
                      <option value="super_frete">Loggi, Jadlog, Sedex, Pac</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-mover-text mb-1">Custo do Frete (R$)</label>
                    <input 
                      type="number" step="0.01" min="0" required 
                      value={deliveryForm.cost}
                      onChange={e => setDeliveryForm({...deliveryForm, cost: e.target.value})}
                      className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary" 
                    />
                  </div>
                </div>
                
                <div className="bg-amber-50 p-3 rounded-md text-sm text-amber-800 border border-amber-200">
                  <CheckCircle size={16} className="inline mr-2" />
                  Salvar os dados de frete acima registrará <strong>R$ {parseFloat(deliveryForm.cost || "0").toFixed(2)}</strong> como saída no fluxo de caixa (caso &gt; 0).
                </div>

                <div className="flex gap-4 pt-4">
                  <button type="submit" className="flex-1 bg-mover-surface border border-mover-border text-mover-text py-2 rounded-md font-medium hover:bg-mover-border transition-colors">
                    Salvar Dados de Frete
                  </button>
                  <button 
                    type="button" 
                    onClick={() => handleCompleteDelivery(selectedOrder.id)}
                    className="flex-1 flex items-center justify-center gap-2 bg-status-entregue text-white py-2 rounded-md font-medium hover:bg-green-800 transition-colors"
                  >
                    <Truck size={18} /> Finalizar entrega
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="glass-card border-dashed border-mover-border rounded-2xl h-full flex items-center justify-center text-mover-text-light flex-col p-12 text-center">
              <Truck size={48} className="mb-4 text-mover-border" />
              <p className="text-lg font-medium text-mover-text">Nenhum pedido selecionado</p>
              <p className="text-sm">Selecione um pedido pendente na lista ao lado para planejar e registrar sua entrega.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
