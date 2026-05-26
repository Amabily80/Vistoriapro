'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import {
  ClipboardCheck,
  CalendarClock,
  TrendingUp,
  Users,
  CalendarPlus,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import Header from '@/components/layout/Header';
import { INSPECTION_STATUS_COLORS, INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, parseISO, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export default function Dashboard() {
  const { state } = useStore();
  const { user, profile } = useAuth();
  const { clients, inspectors } = state;

  const isInspector = profile?.role === 'vistoriador';
  const isClient = profile?.role === 'cliente';
  const myInspector = isInspector
    ? (inspectors.find((i) => i.user_id === user?.id) ??
       inspectors.find((i) => i.email && user?.email && i.email.toLowerCase() === user.email.toLowerCase()) ??
       inspectors.find((i) => profile?.name && i.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()) ??
       state.clients.find((c) => profile?.name && c.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const inspections = isInspector && myInspector
    ? state.inspections.filter((i) => i.inspector_id === myInspector.id)
    : isClient && myClient
    ? state.inspections.filter((i) => i.client_id === myClient.id)
    : state.inspections;

  const stats = useMemo(() => {
    const done = inspections.filter((i) => i.status === 'concluida');
    const scheduled = inspections.filter((i) => i.status === 'agendada');
    const ongoing = inspections.filter((i) => i.status === 'em_andamento');
    const revenue = isInspector
      ? inspections.filter((i) => i.inspector_payment_status === 'pago').reduce((sum, i) => sum + (i.inspector_price ?? 0), 0)
      : isClient
      ? inspections.filter((i) => i.client_payment_status === 'recebido').reduce((sum, i) => sum + i.price, 0)
      : done.reduce((sum, i) => sum + i.price, 0);
    return { done, scheduled, ongoing, revenue };
  }, [inspections, isInspector, isClient]);

  const weekDays = useMemo(() => {
    const today = new Date();
    const start = startOfWeek(today, { weekStartsOn: 1 });
    const end = endOfWeek(today, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end }).map((day) => {
      const dayInspections = inspections.filter((i) => {
        try { return isSameDay(parseISO(i.available_datetime), day); }
        catch { return false; }
      });
      return { day, inspections: dayInspections };
    });
  }, [inspections]);

  const recent = useMemo(
    () => [...inspections]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 5),
    [inspections]
  );

  const getClient = (id: string) => clients.find((c) => c.id === id);

  return (
    <div className="flex flex-col flex-1">
      <Header title="Dashboard" />
      <main className="flex-1 p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={<ClipboardCheck className="w-6 h-6 text-green-600" />}
            label="Concluídas" value={stats.done.length} bg="bg-green-50" />
          <StatCard icon={<CalendarClock className="w-6 h-6 text-blue-600" />}
            label="Agendadas" value={stats.scheduled.length} bg="bg-blue-50" />
          <StatCard icon={<TrendingUp className="w-6 h-6 text-purple-600" />}
            label={isInspector ? 'Meus Ganhos' : isClient ? 'Gasto Total' : 'Receita Total'}
            value={formatCurrency(stats.revenue)} bg="bg-purple-50" small />
          <StatCard icon={<Users className="w-6 h-6 text-orange-600" />}
            label={isInspector || isClient ? 'Minhas Vistorias' : 'Clientes'}
            value={isInspector || isClient ? inspections.length : clients.length} bg="bg-orange-50" />
        </div>

        {/* Weekly View */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Visão da Semana</h2>
            <span className="text-sm text-gray-500">
              {format(startOfWeek(new Date(), { weekStartsOn: 1 }), "dd 'de' MMM", { locale: ptBR })} —{' '}
              {format(endOfWeek(new Date(), { weekStartsOn: 1 }), "dd 'de' MMM", { locale: ptBR })}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map(({ day, inspections: items }) => {
              const isToday = isSameDay(day, new Date());
              return (
                <div key={day.toISOString()}
                  className={`rounded-lg p-2 min-h-24 border ${isToday ? 'border-blue-400 bg-blue-50' : 'border-gray-100 bg-gray-50'}`}>
                  <p className={`text-xs font-semibold mb-0.5 ${isToday ? 'text-blue-600' : 'text-gray-400'}`}>
                    {format(day, 'EEE', { locale: ptBR }).toUpperCase()}
                  </p>
                  <p className={`text-xl font-bold ${isToday ? 'text-blue-700' : 'text-gray-700'}`}>
                    {format(day, 'dd')}
                  </p>
                  <div className="mt-1 space-y-1">
                    {items.slice(0, 3).map((ins) => (
                      <Link key={ins.id} href={`/vistorias/${ins.id}`}
                        className="block text-xs bg-blue-600 text-white rounded px-1 py-0.5 truncate hover:bg-blue-700"
                        title={`${INSPECTION_TYPE_LABELS[ins.type]} — ${ins.address}`}>
                        {INSPECTION_TYPE_LABELS[ins.type]}
                      </Link>
                    ))}
                    {items.length > 3 && <p className="text-xs text-gray-500">+{items.length - 3}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Recent */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-800">Vistorias Recentes</h2>
              <Link href="/vistorias" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
                Ver todas <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {recent.length === 0 ? (
              <div className="text-center py-10">
                <ClipboardCheck className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">Nenhuma vistoria cadastrada ainda.</p>
                <Link href="/vistorias/nova" className="mt-3 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
                  Agendar primeira vistoria <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recent.map((ins) => {
                  const client = getClient(ins.client_id);
                  return (
                    <Link key={ins.id} href={`/vistorias/${ins.id}`}
                      className="flex items-center justify-between py-3 hover:bg-gray-50 -mx-2 px-2 rounded-lg transition-colors">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-800 text-sm">{ins.code} — {INSPECTION_TYPE_LABELS[ins.type]}</p>
                        <p className="text-xs text-gray-500 truncate">{ins.address}, {ins.neighborhood}</p>
                        {client && <p className="text-xs text-gray-400">{client.name}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0 ml-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${INSPECTION_STATUS_COLORS[ins.status]}`}>
                          {INSPECTION_STATUS_LABELS[ins.status]}
                        </span>
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" />{formatDateTime(ins.available_datetime)}
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="font-semibold text-gray-800 mb-4">Ações Rápidas</h2>
            <div className="space-y-3">
              {isClient ? (
                <>
                  <QuickAction href="/vistorias/nova" icon={<CalendarPlus className="w-5 h-5 text-blue-600" />}
                    label="Solicitar Vistoria" desc="Enviar solicitação de vistoria" border="border-blue-100 hover:bg-blue-50" />
                  <QuickAction href="/vistorias" icon={<ClipboardCheck className="w-5 h-5 text-green-600" />}
                    label="Minhas Vistorias" desc="Ver suas vistorias" border="border-green-100 hover:bg-green-50" />
                  <QuickAction href="/financeiro" icon={<TrendingUp className="w-5 h-5 text-purple-600" />}
                    label="Financeiro" desc="Ver pagamentos" border="border-purple-100 hover:bg-purple-50" />
                </>
              ) : isInspector ? (
                <>
                  <QuickAction href="/vistorias" icon={<ClipboardCheck className="w-5 h-5 text-blue-600" />}
                    label="Minhas Vistorias" desc="Ver vistorias atribuídas" border="border-blue-100 hover:bg-blue-50" />
                  <QuickAction href="/financeiro" icon={<TrendingUp className="w-5 h-5 text-green-600" />}
                    label="Financeiro" desc="Ver seus recebimentos" border="border-green-100 hover:bg-green-50" />
                </>
              ) : (
                <>
                  <QuickAction href="/vistorias/nova" icon={<CalendarPlus className="w-5 h-5 text-blue-600" />}
                    label="Nova Vistoria" desc="Agendar uma vistoria" border="border-blue-100 hover:bg-blue-50" />
                  <QuickAction href="/clientes" icon={<Users className="w-5 h-5 text-green-600" />}
                    label="Clientes" desc="Gerenciar clientes" border="border-green-100 hover:bg-green-50" />
                  <QuickAction href="/vistoriadores" icon={<Users className="w-5 h-5 text-purple-600" />}
                    label="Vistoriadores" desc="Gerenciar equipe" border="border-purple-100 hover:bg-purple-50" />
                </>
              )}
            </div>

            {stats.ongoing.length > 0 && (
              <div className="mt-5 pt-4 border-t border-gray-100">
                <p className="text-xs font-medium text-gray-500 mb-3">Em andamento</p>
                {stats.ongoing.map((ins) => (
                  <Link key={ins.id} href={`/vistorias/${ins.id}`}
                    className="flex items-center gap-2 py-1.5 hover:text-blue-600">
                    <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                    <span className="text-xs text-gray-700">{ins.code} — {INSPECTION_TYPE_LABELS[ins.type]}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, bg, small }: {
  icon: React.ReactNode; label: string; value: string | number; bg: string; small?: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className={`inline-flex p-2.5 rounded-lg ${bg} mb-3`}>{icon}</div>
      <p className="text-xs text-gray-500 font-medium">{label}</p>
      <p className={`font-bold text-gray-800 mt-0.5 ${small ? 'text-xl' : 'text-3xl'}`}>{value}</p>
    </div>
  );
}

function QuickAction({ href, icon, label, desc, border }: {
  href: string; icon: React.ReactNode; label: string; desc: string; border: string;
}) {
  return (
    <Link href={href} className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${border}`}>
      {icon}
      <div>
        <p className="text-sm font-medium text-gray-800">{label}</p>
        <p className="text-xs text-gray-500">{desc}</p>
      </div>
    </Link>
  );
}
