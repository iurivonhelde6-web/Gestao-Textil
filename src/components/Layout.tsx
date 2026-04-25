import { useState } from 'react';
import { LayoutDashboard, Users, Calculator, Scissors, Truck, Menu, X } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Layout({ children, activeTab, setActiveTab }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'clientes', label: 'Clientes', icon: Users },
    { id: 'caixa', label: 'Fluxo de Caixa', icon: Calculator },
    { id: 'producao', label: 'Produção', icon: Scissors },
    { id: 'logistica', label: 'Frete & Entrega', icon: Truck },
  ];

  return (
    <div className="flex h-screen bg-mover-bg overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-20 bg-mover-text/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-mover-border transform transition-transform duration-300 lg:translate-x-0 lg:static lg:inset-0 flex flex-col",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col justify-center px-8 py-6 pb-4">
          <div className="flex justify-between items-center mb-1">
            <h1 className="text-2xl font-semibold tracking-tighter text-mover-primary">MOVER</h1>
            <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-mover-text">
              <X size={20} />
            </button>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-mover-text-muted font-medium">Gestão Têxtil & Fluxo</p>
        </div>
        
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-mover-surface text-mover-primary" 
                    : "text-mover-secondary hover:bg-mover-bg"
                )}
              >
                <Icon size={18} />
                {item.label}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8 border-b border-mover-border bg-white sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-mover-text"
            >
              <Menu size={20} />
            </button>
            <div className="hidden sm:flex items-center gap-4 text-xs font-medium text-mover-secondary">
              <span className="capitalize">{navItems.find(i => i.id === activeTab)?.label}</span>
              <span className="text-mover-border">|</span>
              <span className="text-mover-text-muted">Status do Sistema: Operacional</span>
            </div>
          </div>
          <h1 className="sm:hidden text-lg font-semibold text-mover-text capitalize">
            {navItems.find(i => i.id === activeTab)?.label}
          </h1>
        </header>
        
        <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto h-full">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
