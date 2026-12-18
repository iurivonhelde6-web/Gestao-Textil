import { released } from "../whatsapp";
import { useState } from 'react';
import { useData } from '../context/DataContext';
import { CheckCircle2, Scissors, ArrowRight, Package } from 'lucide-react';
import { OrderStatus } from '../types';

export function Producao() {
  const { orders, updateOrderStatus, customers } = useData();
  const [finishedAlert, setFinishedAlert] = useState<string | null>(null);

  const prodOrders = orders.filter(released).filter(o => o.status === 'corte' || o.status === 'costura');

  const moveOrder = (id: string, currentStatus: OrderStatus) => {
    let nextStatus: OrderStatus = 'costura';
    if (currentStatus === 'costura') {
      nextStatus = 'pronto';
    }
    updateOrderStatus(id, nextStatus);

    if (nextStatus === 'pronto') {
      const order = orders.find(o => o.id === id);
      setFinishedAlert(`Pedido Finalizado: ${order?.description}`);
      setTimeout(() => setFinishedAlert(null), 4000);
    }
  };

  const corteOrders = prodOrders.filter(o => o.status === 'corte');
  const costuraOrders = prodOrders.filter(o => o.status === 'costura');

  return (
    <div className="space-y-6 relative">
      {finishedAlert && (
        <div className="absolute top-0 right-0 z-50 bg-green-500 text-white px-4 py-3 rounded shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 size={20} />
          <span className="font-medium">{finishedAlert}</span>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold text-mover-text">Controle de Produção</h2>
        <p className="text-sm text-mover-text-light">
          {prodOrders.length} pedido(s) em andamento
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-[calc(100vh-12rem)] min-h-[500px]">
        {/* Coluna Corte */}
        <KanbanColumn 
          title="Fase 1: Corte" 
          icon={<Scissors size={18} className="text-status-corte" />}
          count={corteOrders.length}
          colorClass="bg-mover-surface border-mover-border"
          titleColor="text-status-corte"
        >
          {corteOrders.map(order => (
            <OrderCard 
              key={order.id}
              order={order} 
              customerName={customers.find(c => c.id === order.customerId)?.name}
              actionLabel="Enviar para Costura"
              onAction={() => moveOrder(order.id, 'corte')}
            />
          ))}
        </KanbanColumn>

        {/* Coluna Costura */}
        <KanbanColumn 
          title="Fase 2: Costura" 
          icon={<Package size={18} className="text-status-costura" />}
          count={costuraOrders.length}
          colorClass="bg-mover-surface border-mover-border"
          titleColor="text-status-costura"
        >
          {costuraOrders.map(order => (
            <OrderCard 
              key={order.id}
              order={order} 
              customerName={customers.find(c => c.id === order.customerId)?.name}
              actionLabel="Finalizar Produção"
              onAction={() => moveOrder(order.id, 'costura')}
              buttonPrimary
            />
          ))}
        </KanbanColumn>
      </div>
    </div>
  );
}

function KanbanColumn({ title, icon, count, children, colorClass, titleColor }: any) {
  return (
    <div className={`flex flex-col border rounded-xl ${colorClass} overflow-hidden`}>
      <div className="px-4 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <h3 className={`text-[10px] uppercase font-bold tracking-wider ${titleColor}`}>{title}</h3>
        </div>
        <span className="bg-mover-primary text-mover-bg text-[10px] font-bold px-2 py-0.5 rounded-full border border-inherit">
          {count}
        </span>
      </div>
      <div className="flex-1 p-4 overflow-y-auto space-y-3">
        {children}
      </div>
    </div>
  );
}

function OrderCard({ order, customerName, actionLabel, onAction, buttonPrimary = false }: any) {
  return (
    <div className="panel interactive-surface p-4 rounded-2xl flex flex-col group">
      <div className="flex justify-between items-start mb-2">
        <span className="text-xs font-medium text-mover-text-light bg-mover-surface px-2 py-1 rounded">
          {order.date.split("-").reverse().join("/")}
        </span>
      </div>
      <h4 className="font-medium text-mover-text mb-1">{order.description}</h4>
      <p className="text-sm text-mover-text-light truncate">Cliente: {customerName}</p>
      
      <div className="mt-4 pt-3 border-t border-mover-border/50 flex justify-end">
        <button 
          onClick={onAction}
          className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded transition-colors ${
            buttonPrimary 
              ? 'bg-status-pronto text-white hover:bg-green-700'
              : 'bg-mover-surface text-mover-text hover:bg-mover-border'
          }`}
        >
          {actionLabel} <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

