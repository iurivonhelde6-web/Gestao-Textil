import { ResetData } from './ResetData';
import { useState } from 'react';
import { LayoutDashboard, Users, Calculator, Scissors, Truck, Menu, X, Layers3 } from 'lucide-react';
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
    <div className="flex h-dvh bg-mover-bg overflow-hidden">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-20 bg-mover-text/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-30 w-60 bg-[#142c25] text-white transform transition-transform duration-300 lg:translate-x-0 lg:static lg:inset-0 flex flex-col",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="px-5 py-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-300 text-[#142c25]"><Layers3 size={21} /></span>
            <div>
              <p className="text-xl font-semibold tracking-tight">MOVER</p>
              <p className="text-xs text-emerald-100/80">Gestão têxtil</p>
            </div>
            <button aria-label="Fechar menu" onClick={() => setSidebarOpen(false)} className="ml-auto p-2 lg:hidden">
              <X size={20} />
            </button>
          </div>
        </div>
        
        <nav aria-label="Navegação principal" className="px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            
            return (
              <button
                key={item.id}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-emerald-300/15 text-emerald-100" 
                    : "text-gray-200 hover:bg-white/10"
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
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <button aria-label="Abrir menu" aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-mover-text"
            >
              <Menu size={20} />
            </button>
            <span className="truncate text-sm font-semibold">{navItems.find(item => item.id === activeTab)?.label}</span>
          </div>
          <div className="shrink-0">
            <ResetData onReset={() => setActiveTab('dashboard')} />
          </div>
        </header>
        
        <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
