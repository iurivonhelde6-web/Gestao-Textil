/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useState } from 'react';
import { DataProvider } from './context/DataContext';
import { Layout } from './components/Layout';

const Dashboard = lazy(() => import('./components/Dashboard').then(module => ({ default: module.Dashboard })));
const Clientes = lazy(() => import('./components/Clientes').then(module => ({ default: module.Clientes })));
const Caixa = lazy(() => import('./components/Caixa').then(module => ({ default: module.Caixa })));
const Producao = lazy(() => import('./components/Producao').then(module => ({ default: module.Producao })));
const Logistica = lazy(() => import('./components/Logistica').then(module => ({ default: module.Logistica })));

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [cashTab, setCashTab] = useState<'saidas' | 'entradas'>('saidas');

  const navigate = (tab: string) => {
    setCashTab('saidas');
    setActiveTab(tab);
  };

  return (
    <DataProvider>
      <Layout activeTab={activeTab} setActiveTab={navigate}>
        <Suspense fallback={<div className="panel animate-pulse p-8 text-center text-sm text-mover-secondary">Carregando seção…</div>}>
          {activeTab === 'dashboard' && <Dashboard openCustomers={() => navigate('clientes')} openIncome={() => {
            setCashTab('entradas');
            setActiveTab('caixa');
          }} />}
          {activeTab === 'clientes' && <Clientes />}
          {activeTab === 'caixa' && <Caixa initialTab={cashTab} />}
          {activeTab === 'producao' && <Producao />}
          {activeTab === 'logistica' && <Logistica />}
        </Suspense>
      </Layout>
    </DataProvider>
  );
}
