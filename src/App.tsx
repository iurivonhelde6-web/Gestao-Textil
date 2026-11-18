/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { DataProvider } from './context/DataContext';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { Clientes } from './components/Clientes';
import { Caixa } from './components/Caixa';
import { Producao } from './components/Producao';
import { Logistica } from './components/Logistica';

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
        {activeTab === 'dashboard' && <Dashboard openCustomers={() => navigate('clientes')} openIncome={() => {
          setCashTab('entradas');
          setActiveTab('caixa');
        }} />}
        {activeTab === 'clientes' && <Clientes />}
        {activeTab === 'caixa' && <Caixa initialTab={cashTab} />}
        {activeTab === 'producao' && <Producao />}
        {activeTab === 'logistica' && <Logistica />}
      </Layout>
    </DataProvider>
  );
}
