import { format, parseISO, isWithinInterval, startOfWeek, endOfWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ArrowDownLeft, ArrowUpRight, ChartNoAxesColumn, ClipboardList, Plus, Wallet, Users } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useData } from '../context/DataContext';

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function Dashboard({ openCustomers, openIncome }: { openCustomers: () => void; openIncome: () => void }) {
  const { customers, expenses, orders } = useData();
  const revenue = orders.reduce((sum, order) => sum + order.totalAmount, 0);
  const paid = orders.reduce((sum, order) => sum + order.paidAmount, 0);
  const spent = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const now = new Date();
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = endOfWeek(now, { weekStartsOn: 1 });
  const inWeek = (date: string) => isWithinInterval(parseISO(date), { start, end });
  const weeklyExpenses = expenses.filter(expense => inWeek(expense.date));
  const weeklyOrders = orders.filter(order => inWeek(order.date));
  const weeklyPaid = orders.reduce((sum, o) => sum + (o.receipts
    ? o.receipts.filter(r => inWeek(r.date)).reduce((total, r) => total + r.amount, 0) / 100
    : inWeek(o.date) ? o.paidAmount : 0), 0);
  const weeklySpent = weeklyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const hasWeeklyActivity = weeklyPaid > 0 || weeklyOrders.length > 0 || weeklyExpenses.length > 0;
  const empty = customers.length + orders.length + expenses.length === 0;
  const stats = [
    { label: 'Total em pedidos', value: revenue, icon: ClipboardList },
    { label: 'Entradas recebidas', value: paid, icon: ArrowDownLeft },
    { label: 'Despesas', value: spent, icon: ArrowUpRight },
    { label: 'Saldo de caixa', value: paid - spent, icon: Wallet },
  ];

  return (
    <div className="space-y-5">
      <section className="dashboard-hero">
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-[.16em] uppercase text-emerald-100 first-letter:uppercase">
            {format(now, "EEEE, d 'de' MMMM", { locale: ptBR })}
          </p>
          <h1 className="dashboard-title text-4xl sm:text-5xl">Visão geral</h1>
          <p className="mt-2 text-sm text-emerald-50">
            {empty ? 'Seu painel está zerado. Cadastre um cliente para começar.' : 'Acompanhe seus pedidos e movimentações de caixa.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openCustomers} className="flex items-center gap-2 rounded-xl border border-white/35 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
            <Users size={17} /> Clientes
          </button>
          <button onClick={empty ? openCustomers : openIncome} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-mover-primary hover:bg-emerald-50">
            <Plus size={17} /> {empty ? 'Cadastrar cliente' : 'Registrar entrada'}
          </button>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <article key={label} className="panel interactive-surface min-w-0 p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="stat-icon grid size-9 shrink-0 place-items-center rounded-xl text-mover-primary"><Icon size={18} /></span>
              <h2 className="text-sm font-medium text-mover-secondary">{label}</h2>
            </div>
            <p className={`break-words text-2xl font-semibold tracking-tight tabular-nums ${value < 0 ? 'text-red-700' : ''}`}>{currency.format(value)}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(230px,1fr)]">
        <section className="panel min-w-0 p-5">
          <h2 className="font-semibold">Movimentação da semana</h2>
          <p className="mt-1 text-sm text-mover-secondary">{format(start, 'dd/MM')} a {format(end, 'dd/MM')} · Por data do pedido ou da despesa</p>
          {hasWeeklyActivity ? (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[{ name: 'Semana atual', Entradas: weeklyPaid, Saídas: weeklySpent, Saldo: weeklyPaid - weeklySpent }]} maxBarSize={42}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#dce5df" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} width={70} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={value => currency.format(Number(value))} />
                  <Legend iconType="circle" />
                  <Bar dataKey="Entradas" fill="#237556" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Saídas" fill="#cd8357" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="Saldo" fill="#55779b" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4 grid min-h-52 place-items-center rounded-xl border border-dashed border-mover-border bg-mover-bg p-5 text-center">
              <div>
                <ChartNoAxesColumn className="mx-auto mb-3 text-mover-primary" size={25} />
                <p className="text-sm font-semibold">Nenhuma movimentação nesta semana</p>
              </div>
            </div>
          )}
        </section>

        <section className="panel p-5">
          <h2 className="font-semibold">Registros do MOVER</h2>
          <dl className="mt-3 divide-y divide-mover-border">
            {[['Clientes', customers.length], ['Pedidos', orders.length], ['Despesas', expenses.length]].map(([label, count]) => (
              <div key={label} className="flex justify-between gap-4 py-3 text-sm">
                <dt className="text-mover-secondary">{label}</dt>
                <dd className="font-semibold tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

