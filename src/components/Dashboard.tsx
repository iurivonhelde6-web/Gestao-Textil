import { useData } from '../context/DataContext';
import { format, subDays, isAfter, startOfWeek, endOfWeek } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export function Dashboard() {
  const { expenses, orders } = useData();

  // Basic stats
  const totalRevenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
  const totalPaid = orders.reduce((sum, order) => sum + order.paidAmount, 0); // Money actually received
  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const profit = totalPaid - totalExpenses; // Lucro (Entradas Efetivadas - Saidas)
  
  // Weekly data prep
  const now = new Date();
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = endOfWeek(now, { weekStartsOn: 1 });
  
  const weeklyExpenses = expenses.filter(e => isAfter(new Date(e.date), start) && !isAfter(new Date(e.date), end));
  const weeklyOrders = orders.filter(o => isAfter(new Date(o.date), start) && !isAfter(new Date(o.date), end));
  
  const weeklyExpensesAmount = weeklyExpenses.reduce((sum, e) => sum + e.amount, 0);
  // Revenue effectively received this week (we consider the paid amounts this week. For simplicity, just using the fact they were created/updated recently, but paidAmount is the safe bet)
  const weeklyPaidAmount = weeklyOrders.reduce((sum, o) => sum + o.paidAmount, 0);

  const chartData = [
    {
      name: 'Semana Atual',
      Saídas: weeklyExpensesAmount,
      Lucro: weeklyPaidAmount - weeklyExpensesAmount, 
      Entradas: weeklyPaidAmount
    }
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Receita Bruta (Pedidos)" value={totalRevenue} />
        <StatCard title="Entradas Efetuadas" value={totalPaid} />
        <StatCard title="Total de Saídas" value={totalExpenses} />
        <StatCard 
          title="Lucro Real" 
          value={profit} 
          highlight={true}
          isAlert={profit < 0}
        />
      </div>

      <div className="bg-white p-6 rounded-2xl border border-mover-border">
        <h3 className="text-xs font-bold text-mover-secondary uppercase mb-4">Rendimento Semanal</h3>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e6d8cf" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `R$${val}`} />
              <Tooltip 
                formatter={(value: number) => `R$ ${value.toFixed(2)}`}
                cursor={{ fill: 'rgba(139, 90, 43, 0.05)' }}
                contentStyle={{ borderRadius: '8px', border: '1px solid #e6d8cf' }}
              />
              <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }} />
              <Bar dataKey="Entradas" fill="#c19a6b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Saídas" fill="#8b5a2b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Lucro" fill="#d2b48c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, highlight = false, isAlert = false }: { title: string, value: number, highlight?: boolean, isAlert?: boolean }) {
  return (
    <div className={`p-6 rounded-2xl border transition-shadow ${
      highlight ? 'bg-mover-primary text-mover-bg border-mover-primary' : 'bg-white border-mover-border'
    }`}>
      <p className={`text-xs uppercase tracking-widest font-medium mb-1 ${highlight ? 'text-mover-bg opacity-70' : 'text-mover-text-muted'}`}>
        {title}
      </p>
      <p className={`text-3xl ${
        highlight 
          ? 'font-light text-mover-bg'
          : 'font-bold text-mover-text'
      }`}>
        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)}
      </p>
    </div>
  )
}
