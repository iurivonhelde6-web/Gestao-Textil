import { useState } from 'react';
import { useData } from '../context/DataContext';
import { Plus, Edit2, Trash2 } from 'lucide-react';

export function Clientes() {
  const { customers, orders, addCustomer, updateCustomer, deleteCustomer } = useData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({ name: '', contact: '', address: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      updateCustomer(editingId, formData);
    } else {
      addCustomer(formData);
    }
    closeModal();
  };

  const openModal = (id?: string) => {
    if (id) {
      const c = customers.find(x => x.id === id);
      if (c) setFormData({ name: c.name, contact: c.contact, address: c.address });
      setEditingId(id);
    } else {
      setFormData({ name: '', contact: '', address: '' });
      setEditingId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold text-mover-text">Gestão de Clientes</h2>
        <button 
          onClick={() => openModal()}
          className="flex items-center gap-2 bg-mover-primary hover:bg-mover-primary-hover text-white px-4 py-1.5 rounded-full transition-colors text-xs font-medium"
        >
          <Plus size={16} />
          Novo Cliente
        </button>
      </div>

      <div className="panel p-5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="border-b border-mover-bg text-mover-text-muted font-normal">
              <tr>
                <th className="pb-2 font-normal">Nome</th>
                <th className="pb-2 font-normal">Contato</th>
                <th className="pb-2 font-normal">Endereço de Entrega</th>
                <th className="pb-2 font-normal text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-mover-bg">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-mover-text-light">
                    Nenhum cliente cadastrado.
                  </td>
                </tr>
              ) : (
                customers.map(customer => (
                  <tr key={customer.id} className="hover:bg-mover-bg/50">
                    <td className="py-3 font-medium text-mover-text">{customer.name}</td>
                    <td className="py-3 text-mover-secondary">{customer.contact}</td>
                    <td className="py-3 text-mover-secondary truncate max-w-xs">{customer.address}</td>
                    <td className="py-3 text-right">
                      <div className="flex justify-end gap-2 text-mover-text-light">
                        <button type="button" aria-label={`Editar cliente ${customer.name}`} onClick={() => openModal(customer.id)} className="p-1 hover:text-mover-primary transition-colors">
                          <Edit2 size={16} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Excluir cliente ${customer.name}`}
                          title={orders.some(order => order.customerId === customer.id) ? 'Não é possível excluir um cliente com pedidos registrados.' : 'Excluir cliente'}
                          disabled={orders.some(order => order.customerId === customer.id)}
                          onClick={() => deleteCustomer(customer.id)}
                          className="p-1 transition-colors hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="modal-backdrop fixed inset-0 bg-mover-text/30 flex items-center justify-center p-4 z-50">
          <div className="modal-panel glass-card rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-mover-border">
              <h3 className="text-lg font-medium text-mover-text">
                {editingId ? 'Editar Cliente' : 'Novo Cliente'}
              </h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-mover-text mb-1">Nome</label>
                <input 
                  required
                  type="text" 
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                  className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-mover-text mb-1">Contato</label>
                <input 
                  required
                  type="text" 
                  value={formData.contact}
                  onChange={e => setFormData({...formData, contact: e.target.value})}
                  className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-mover-text mb-1">Endereço de Entrega</label>
                <textarea 
                  required
                  value={formData.address}
                  onChange={e => setFormData({...formData, address: e.target.value})}
                  className="w-full border border-mover-border rounded-md px-3 py-2 outline-none focus:border-mover-primary resize-none h-24"
                />
              </div>
              <div className="pt-4 flex justify-end gap-3 border-t border-mover-border mt-6">
                <button 
                  type="button" 
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium text-mover-text-light hover:text-mover-text"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 text-sm font-medium bg-mover-primary text-white rounded-md hover:bg-mover-primary-hover"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
