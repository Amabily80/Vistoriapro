'use client';
import { useState, useMemo } from 'react';
import Link from 'next/link';
import { CalendarPlus, Search, Filter, ChevronRight, UserCheck } from 'lucide-react';
import { useStore } from '@/lib/store';
import { useAuth } from '@/lib/auth-context';
import Header from '@/components/layout/Header';
import { INSPECTION_STATUS_COLORS, INSPECTION_STATUS_LABELS, INSPECTION_TYPE_LABELS, InspectionStatus } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';

const STATUS_OPTIONS: { value: InspectionStatus | 'todas'; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'solicitada', label: 'Solicitadas' },
  { value: 'agendada', label: 'Agendadas' },
  { value: 'em_andamento', label: 'Em Andamento' },
  { value: 'concluida', label: 'Concluídas' },
  { value: 'cancelada', label: 'Canceladas' },
];

export default function VistoriasPage() {
  const { state, dispatch } = useStore();
  const { user, profile } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<InspectionStatus | 'todas'>('todas');

  const isAdmin = !profile?.role || profile.role === 'admin';
  const isInspector = profile?.role === 'vistoriador';
  const isClient = profile?.role === 'cliente';
  const myInspector = isInspector
    ? (state.inspectors.find((i) => i.user_id === user?.id) ??
       state.inspectors.find((i) => i.email && user?.email && i.email.toLowerCase() === user.email.toLowerCase()) ??
       state.inspectors.find((i) => profile?.name && i.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const myClient = isClient
    ? (state.clients.find((c) => c.user_id === user?.id) ??
       state.clients.find((c) => c.email && user?.email && c.email.toLowerCase() === user.email.toLowerCase()) ??
       state.clients.find((c) => profile?.name && c.name.toLowerCase() === profile.name.toLowerCase()))
    : null;
  const baseInspections = isInspector && myInspector
    ? state.inspections.filter((i) => i.inspector_id === myInspector.id)
    : isClient && myClient
    ? state.inspections.filter((i) => i.client_id === myClient.id)
    : state.inspections;

  const getClient = (id: string) => state.clients.find((c) => c.id === id);
  const getInspector = (id: string) => state.inspectors.find((i) => i.id === id);

  const filtered = useMemo(() => {
    return baseInspections
      .filter((i) => {
        const matchStatus = statusFilter === 'todas' || i.status === statusFilter;
        const q = search.toLowerCase();
        const client = getClient(i.client_id);
        const matchSearch =
          !q ||
          i.code.toLowerCase().includes(q) ||
          i.address.toLowerCase().includes(q) ||
          i.neighborhood.toLowerCase().includes(q) ||
          INSPECTION_TYPE_LABELS[i.type].toLowerCase().includes(q) ||
          (client && client.name.toLowerCase().includes(q));
        return matchStatus && matchSearch;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [state.inspections, search, statusFilter, state.clients]);

  function assignInspector(inspectionId: string, inspectorId: string) {
    const ins = state.inspections.find((i) => i.id === inspectionId);
    if (!ins) return;
    dispatch({
      type: 'UPDATE_INSPECTION',
      payload: { ...ins, inspector_id: inspectorId, updated_at: new Date().toISOString() },
    });
  }

  return (
    <div className="flex flex-col flex-1">
      <Header title="Vistorias" />
      <main className="flex-1 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por código, endereço, cliente..."
                className="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-72"
              />
            </div>
            <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-1">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    statusFilter === opt.value
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <Link
            href="/vistorias/nova"
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <CalendarPlus className="w-4 h-4" />
            Nova Vistoria
          </Link>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
            <Filter className="w-12 h-12 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Nenhuma vistoria encontrada.</p>
            <Link href="/vistorias/nova" className="mt-3 inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
              Agendar nova vistoria
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Código</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Imóvel / Endereço</th>
                  {!isInspector && <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Cliente</th>}
                  {isAdmin && <th className="text-left px-4 py-3 font-medium text-gray-500 hidden lg:table-cell">Vistoriador</th>}
                  <th className="text-left px-4 py-3 font-medium text-gray-500 hidden lg:table-cell">Área</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500 hidden lg:table-cell">Data</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Valor</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((ins) => {
                  const client = getClient(ins.client_id);
                  const inspector = getInspector(ins.inspector_id);
                  const isSolicitada = ins.status === 'solicitada';
                  return (
                    <tr key={ins.id} className={`hover:bg-gray-50 transition-colors ${isSolicitada && isAdmin ? 'bg-orange-50/40' : ''}`}>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-gray-600">{ins.code}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{INSPECTION_TYPE_LABELS[ins.type]}</p>
                        <p className="text-xs text-gray-500 truncate max-w-xs">{ins.address}, {ins.neighborhood}</p>
                        {isSolicitada && isAdmin && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {ins.laudo_type && (
                              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${ins.laudo_type === 'entrada' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                {ins.laudo_type === 'entrada' ? 'Entrada' : 'Saída'}
                              </span>
                            )}
                            {ins.accompanied && (
                              <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-blue-100 text-blue-700">Acompanhada</span>
                            )}
                            {ins.with_entry_comparison && (
                              <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-purple-100 text-purple-700">+Comparativo</span>
                            )}
                          </div>
                        )}
                      </td>
                      {!isInspector && (
                        <td className="px-4 py-3 hidden md:table-cell text-gray-600">
                          {client?.name ?? <span className="text-gray-300">—</span>}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="px-4 py-3 hidden lg:table-cell" onClick={(e) => e.stopPropagation()}>
                          {isSolicitada ? (
                            <select
                              value={ins.inspector_id ?? ''}
                              onChange={(e) => assignInspector(ins.id, e.target.value)}
                              className={`text-xs border rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white w-36 ${
                                ins.inspector_id ? 'border-green-300 text-green-800' : 'border-orange-300 text-orange-700'
                              }`}
                            >
                              <option value="">Selecionar...</option>
                              {state.inspectors.map((insp) => (
                                <option key={insp.id} value={insp.id}>{insp.name}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="flex items-center gap-1.5 text-gray-600 text-xs">
                              {inspector ? (
                                <>
                                  <UserCheck className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                                  {inspector.name}
                                </>
                              ) : (
                                <span className="text-gray-300">—</span>
                              )}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 hidden lg:table-cell text-gray-600">{ins.area} m²</td>
                      <td className="px-4 py-3 hidden lg:table-cell text-gray-500 text-xs">
                        {formatDateTime(ins.available_datetime)}
                      </td>
                      <td className="px-4 py-3">
                        {isSolicitada && isAdmin && ins.price > 0 ? (
                          <div>
                            <p className="font-medium text-gray-800">{formatCurrency(ins.price)}</p>
                            <p className="text-xs text-orange-500 font-medium">sugerido</p>
                          </div>
                        ) : (
                          <p className="font-medium text-gray-800">
                            {formatCurrency(isInspector ? (ins.inspector_price ?? 0) : ins.price)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${INSPECTION_STATUS_COLORS[ins.status]}`}>
                          {INSPECTION_STATUS_LABELS[ins.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Link href={`/vistorias/${ins.id}`} className="text-gray-400 hover:text-blue-600">
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="px-4 py-3 bg-gray-50 border-t border-gray-100 text-xs text-gray-500">
              {filtered.length} vistoria{filtered.length !== 1 ? 's' : ''} encontrada{filtered.length !== 1 ? 's' : ''}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
