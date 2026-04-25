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

  return (
    <DataProvider>
      <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'clientes' && <Clientes />}
        {activeTab === 'caixa' && <Caixa />}
        {activeTab === 'producao' && <Producao />}
        {activeTab === 'logistica' && <Logistica />}
      </Layout>
    </DataProvider>
  );
}
